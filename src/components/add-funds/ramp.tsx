import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { getPixKeyType, staticPixSchema, toStaticPix } from "@pix.js/qrcode";
import { setHttpStatus, startNewTrace } from "@sentry/browser";
import { startInactiveSpan, type Span } from "@sentry/react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { parseISO } from "date-fns";

import { WAD } from "@exactly/lib";

import QR from "./qr";
import RampWebView from "./ramp-web-view";
import { CircleAlert } from "../../generated/icons/circle-alert";
import runtimeKey from "../../i18n/runtime-key";
import { currencies, isValidCurrency, type Currency } from "../../utils/currencies";
import { newMessage } from "../../utils/intercom";
import { fiatPrefix } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import queryClient, { APIError } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { getBridgeLink, getRampProviders, getRampQuote, origin } from "../../utils/server";
import { toast } from "../../utils/toast";
import usd from "../../utils/usd";
import useBack from "../../utils/use-back";
import useInsets from "../../utils/use-insets";
import useIsBusiness from "../../utils/use-is-business";
import useOpenRamp from "../../utils/use-open-ramp";
import CopyRow from "../shared/copy-row";
import Header from "../shared/header";
import InfoAlert from "../shared/info-alert";
import Prompt from "../shared/prompt";
import SafeView from "../shared/safe-view";
import Segments from "../shared/segments";
import ShareButton from "../shared/share-button";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Ramp() {
  const business = useIsBusiness();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const insets = useInsets();
  const openRamp = useOpenRamp("onramp");
  const [detailed, setDetailed] = useState(false);
  const [requirementURI, setRequirementURI] = useState<string>();
  const { currency, provider } = useLocalSearchParams();

  const typedCurrency = isValidCurrency(currency) ? currency : undefined;
  const typedProvider = provider === "bridge" || provider === "manteca" ? provider : undefined;
  const traceRef = useRef<Span>(undefined);
  useEffect(() => {
    const key = ["ramp", "trace", typedProvider, "onramp"];
    const link = queryClient.getQueryData<Span>(key);
    queryClient.removeQueries({ queryKey: key, exact: true });
    const attributes = { "ramp.provider": typedProvider, "ramp.direction": "onramp", "ramp.currency": typedCurrency };
    const root = link
      ? startInactiveSpan({
          name: "ramp.details",
          op: "ramp.details",
          attributes,
          parentSpan: link,
          forceTransaction: true,
        })
      : startNewTrace(() => startInactiveSpan({ name: "ramp.details", op: "ramp.details", attributes }));
    traceRef.current = root;
    return () => {
      if (root.isRecording()) root.setStatus({ code: 2, message: "cancelled" }).end();
    };
  }, []); // eslint-disable-line @eslint-react/exhaustive-deps -- one trace per visit

  const { data: countryCode } = useQuery<string>({ queryKey: ["user", "country"] });

  const {
    data,
    isPending,
    isError,
    error: quoteError,
    isFetching,
    refetch,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the quote
  } = useQuery({
    queryKey: ["ramp", "quote", typedProvider, typedCurrency],
    queryFn: () =>
      getRampQuote(
        typedProvider === "bridge"
          ? ({ provider: "bridge", currency: typedCurrency, direction: "on" } as Parameters<typeof getRampQuote>[0])
          : ({ provider: "manteca", currency: typedCurrency, direction: "on" } as Parameters<typeof getRampQuote>[0]),
        traceRef.current?.isRecording() ? traceRef.current : undefined,
      ),
    enabled: !!typedCurrency && !!typedProvider,
    refetchInterval: (query) => (blocked(query.state.error) ? false : refresh),
    staleTime: 10_000,
    meta: { dropError: (error) => blocked(error) || opening(error) },
  });

  const redirectURL = `${origin}/add-funds`;
  const providersOptions = {
    queryKey: ["ramp", "providers", countryCode, redirectURL],
    queryFn: () => getRampProviders(countryCode, redirectURL),
  };
  const { data: providers } = useQuery({
    ...providersOptions,
    enabled: business || !!countryCode,
    staleTime: 60_000,
  });
  const bridge = providers?.bridge;
  const unavailable = typedProvider === "bridge" && (blocked(quoteError) || bridge?.status === "CONTACT_SUPPORT");
  const requirement = bridge && "futureRequirement" in bridge ? bridge.futureRequirement : undefined;
  const date = useMemo(
    () => requirement && parseISO(requirement.date).toLocaleDateString(language, { day: "numeric", month: "long" }),
    [requirement, language],
  );

  const deposits = unavailable ? [] : (data?.depositInfo ?? []);
  useEffect(() => {
    const root = traceRef.current;
    if (!root?.isRecording()) return;
    if (data && !unavailable) {
      root.setAttribute("ramp.methods", data.depositInfo.length).setStatus({ code: 1 }).end();
    } else if (isError || unavailable) {
      const api = quoteError instanceof APIError ? quoteError : undefined;
      root.setAttribute("ramp.answer", api ? api.text : unavailable ? "unavailable" : "error");
      if (api) setHttpStatus(root, api.code);
      else root.setStatus({ code: 2, message: unavailable ? "permission_denied" : "internal_error" });
      root.end();
    }
  }, [data, isError, quoteError, unavailable]);
  const quote = data?.quote;
  const deposit = deposits.at(0);
  const pixDeposit = deposits.find((d) => d.network === "PIX" || d.network === "PIX-BR");
  const qrCode = useMemo(() => {
    if (!pixDeposit) return;
    if (pixDeposit.network === "PIX-BR") return pixDeposit.brCode;
    try {
      getPixKeyType(pixDeposit.pixKey);
      return toStaticPix(
        staticPixSchema.parse({
          merchantAccountInfo: { gui: "br.gov.bcb.pix", key: pixDeposit.pixKey },
          merchantCategoryCode: "0000",
          transactionCurrency: "986",
          countryCode: "BR",
          merchantName: pixDeposit.beneficiaryName,
          merchantCity: pixDeposit.merchantCity,
          additionalData: { txId: "***" },
          postalCode: pixDeposit.postalCode,
          unreservedTemplate: {},
        }),
      );
    } catch (error) {
      reportError(error);
    }
  }, [pixDeposit]);

  const { mutate: openRequirement, isPending: openingRequirement } = useMutation({
    mutationFn: () =>
      getBridgeLink(providersOptions, (item) =>
        "futureRequirement" in item ? item.futureRequirement?.url : undefined,
      ),
    onSuccess: setRequirementURI,
    onError: () => {
      toast.error(t("We couldn't open the verification. Please try again."));
    },
  });

  useEffect(() => {
    if (!requirementURI) return;
    return () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "providers"] }).catch(reportError);
    };
  }, [requirementURI]);

  const rate = Number(quote?.buy);
  const minimum =
    data && "min" in data && data.min && quote
      ? (parseAmount(data.min, 18) * parseAmount(quote.buy, 18) + WAD * WAD - 1n) / (WAD * WAD)
      : undefined;

  if (!typedCurrency || !typedProvider) return <Redirect href="/add-funds" />;

  if (requirementURI) {
    return (
      <SafeView className="size-full bg-background">
        <Header
          title=""
          onBack={() => {
            setRequirementURI(undefined);
          }}
        />
        <RampWebView
          uri={requirementURI}
          redirectURL={redirectURL}
          onRedirect={() => setRequirementURI(undefined)}
          onError={() => {
            setRequirementURI(undefined);
            toast.error(t("We couldn't open the verification. Please try again."));
          }}
        />
      </SafeView>
    );
  }

  const mantecaOnramp = providers?.manteca.on;
  const limits = mantecaOnramp && "limits" in mantecaOnramp ? mantecaOnramp.limits : undefined;
  const fiat = (value: number, maximumFractionDigits = 2) =>
    `${fiatPrefix(typedCurrency, language)}${value.toLocaleString(language, {
      minimumFractionDigits: Number.isInteger(value) ? 0 : maximumFractionDigits,
      maximumFractionDigits,
    })}`;
  const times = deposits
    .map(({ displayName, estimatedProcessingTime }) => {
      const minutes = Math.round(Number(estimatedProcessingTime) / 60);
      const time = Number.isFinite(minutes)
        ? t("In minutes, once it's verified")
        : t(runtimeKey(estimatedProcessingTime));
      return deposits.length > 1 ? `${displayName}: ${time}` : time;
    })
    .join("\n");
  const rows = deposit ? depositRows(deposit) : undefined;
  const regions = (["bridge", "manteca"] as const).flatMap((key) => {
    const available = providers?.[key];
    if (!available || available.status === "NOT_AVAILABLE" || available.status === "CONTACT_SUPPORT") return [];
    if (available.on.currencies.every((item) => item !== typedCurrency)) return [];
    return [{ key, label: key === "bridge" ? t("United States") : t("Argentina"), status: available.status }];
  });

  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t(currencies[typedCurrency].shortName)}
        onBack={() => {
          back(() => {
            router.replace("/add-funds");
          });
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {regions.length > 1 && (
          <Segments
            className="mx-5 mb-3"
            items={regions}
            value={typedProvider}
            onChange={(next) => {
              const region = regions.find(({ key }) => key === next);
              if (region?.status === "ACTIVE") router.setParams({ provider: next });
              else if (region) openRamp({ currency: typedCurrency, provider: next, status: region.status });
            }}
          />
        )}
        {unavailable ? (
          <Prompt
            icon={CircleAlert}
            title={t("Bank deposits aren’t available for your account.")}
            description={t("Support can tell you what happened.")}
          >
            <Button
              onPress={() => {
                newMessage(t("Bank deposits aren’t available for my account.")).catch(reportError);
              }}
            >
              <Button.Label>{t("Contact support")}</Button.Label>
            </Button>
          </Prompt>
        ) : isError && !data ? (
          opening(quoteError) ? (
            <Prompt
              title={t("We're opening your account")}
              description={t("It takes a moment. You can close this screen and come back later.")}
            />
          ) : (
            <Prompt icon={CircleAlert} title={t("We couldn't load the account details")}>
              <Button
                variant="secondary"
                loading={isFetching}
                onPress={() => {
                  refetch().catch(reportError);
                }}
              >
                <Button.Label>{t("Retry")}</Button.Label>
              </Button>
            </Prompt>
          )
        ) : (
          <>
            {typedProvider === "bridge" && requirement && (
              <View className="px-5 pb-3">
                <InfoAlert
                  title={t("We need more information to keep your account active after {{date}}.", { date })}
                  actionText={t("Get started")}
                  loading={openingRequirement}
                  onPress={() => {
                    openRequirement();
                  }}
                />
              </View>
            )}
            {qrCode && (
              <View className="items-center py-2.5">
                <QR data={qrCode} size={228} />
              </View>
            )}
            {(rows?.slice(0, detailed ? undefined : main) ?? placeholders[typedCurrency] ?? []).map(
              ({ label, value }) => (
                <CopyRow key={label} label={t(runtimeKey(label))} value={value} />
              ),
            )}
            {!!rows && rows.length > main && !detailed && (
              <TextButton
                footnote
                className="leading-11"
                onPress={() => {
                  setDetailed(true);
                }}
              >
                {t("See the bank's details")}
              </TextButton>
            )}
            <View className="px-5 pt-3">
              {(typedCurrency !== "USD" || (Number.isFinite(rate) && rate !== 1)) && (
                <Term
                  label={t("Exchange rate")}
                  loading={isPending}
                  value={
                    Number.isFinite(rate) && rate > 0
                      ? typedCurrency === "USD"
                        ? `${usd(1, language, 0)} = ${(1 / rate).toLocaleString(language, { maximumFractionDigits: 4 })} USDC`
                        : `${usd(1, language, 0)} = ${fiat(rate)}`
                      : "—"
                  }
                />
              )}
              {!!minimum && <Term label={t("Minimum")} value={fiat(Number(minimum), 0)} />}
              {typedProvider === "manteca" &&
                limits?.monthly.symbol === typedCurrency &&
                !!limits.monthly.available && (
                  <Term
                    label={t("You can still deposit this month")}
                    value={fiat(Number(limits.monthly.available), 0)}
                  />
                )}
              <Term
                label={t("Cost")}
                loading={isPending}
                value={typedProvider === "manteca" ? t("Included in the rate") : t("Free")}
              />
              <Term label={t("Arrives")} loading={isPending} value={times} />
              <Text footnote className="pt-3 text-muted">
                {typedProvider === "manteca"
                  ? t("Transfer from an account in your name. If it comes from someone else, it's returned.")
                  : business
                    ? typedCurrency === "USD"
                      ? t(
                          "You can receive from your company's account or from another company. From individuals, up to {{amount}} at a time.",
                          { amount: usd(4000, language, 0) },
                        )
                      : t(
                          "You can receive from your company's account or from another company. Money from individuals is returned.",
                        )
                    : typedCurrency === "USD"
                      ? t(
                          "You can receive from your own account, a relative with your last name or a company. From other people, up to {{amount}} at a time.",
                          { amount: usd(4000, language, 0) },
                        )
                      : typedCurrency === "EUR"
                        ? t(
                            "You can receive from your own account, a relative with your last name or a company. Money from other people is returned.",
                          )
                        : t("You can receive from your own account or a company.")}
              </Text>
              {deposits.some(({ estimatedProcessingTime }) => !Number.isFinite(Number(estimatedProcessingTime))) && (
                <Text footnote className="pt-3 text-muted">
                  {t("Banks don't process transfers on weekends or holidays.")}
                </Text>
              )}
              <View className="pt-5">
                <ShareButton
                  disabled={!rows}
                  label={t("Share details")}
                  message={(rows ?? []).map(({ label, value }) => `${t(runtimeKey(label))}: ${value}`).join("\n")}
                />
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeView>
  );
}

const placeholders: Partial<Record<Currency, { label: string; value?: string }[]>> = {
  ARS: [{ label: "Alias" }, { label: "CVU" }, { label: "Account holder" }],
  BRL: [{ label: "PIX key" }, { label: "Account holder" }],
  EUR: [{ label: "IBAN" }, { label: "Account holder" }],
  GBP: [{ label: "Sort code" }, { label: "Account number" }, { label: "Account holder" }],
  MXN: [{ label: "CLABE" }, { label: "Account holder" }],
  USD: [{ label: "Routing number" }, { label: "Account number" }, { label: "Account holder" }],
};

function depositRows(
  deposit: NonNullable<Awaited<ReturnType<typeof getRampQuote>>["depositInfo"][number]>,
): { label: string; value: string }[] {
  switch (deposit.network) {
    case "ARG_FIAT_TRANSFER":
      return [
        ...("depositAlias" in deposit && deposit.depositAlias ? [{ label: "Alias", value: deposit.depositAlias }] : []),
        { label: deposit.displayName, value: deposit.cbu },
        ...("beneficiaryName" in deposit ? [{ label: "Account holder", value: deposit.beneficiaryName }] : []),
      ];
    case "PIX":
      return [
        { label: "PIX key", value: deposit.pixKey },
        { label: "Account holder", value: deposit.beneficiaryName },
      ];
    case "PIX-BR":
      return [
        { label: "BR Code", value: deposit.brCode },
        { label: "Account holder", value: deposit.beneficiaryName },
      ];
    case "ACH":
    case "WIRE":
      return [
        { label: "Routing number", value: deposit.routingNumber },
        { label: "Account number", value: deposit.accountNumber },
        { label: "Account holder", value: deposit.beneficiaryName },
        { label: "Beneficiary address", value: deposit.beneficiaryAddress },
        { label: "Bank name", value: deposit.bankName },
        { label: "Bank address", value: deposit.bankAddress },
      ];
    case "SEPA": // cspell:ignore sepa
      return [
        { label: "IBAN", value: deposit.iban },
        { label: "Account holder", value: deposit.beneficiaryName },
      ];
    case "SPEI": // cspell:ignore spei
      return [
        { label: "CLABE", value: deposit.clabe },
        { label: "Account holder", value: deposit.beneficiaryName },
      ];
    case "FASTER_PAYMENTS":
      return [
        { label: "Sort code", value: deposit.sortCode },
        { label: "Account number", value: deposit.accountNumber },
        { label: "Account holder", value: deposit.accountHolderName },
        { label: "Bank name", value: deposit.bankName },
        { label: "Bank address", value: deposit.bankAddress },
      ];
    default:
      return [];
  }
}

function blocked(error: unknown) {
  return error instanceof APIError && error.text === "not available";
}

function opening(error: unknown) {
  if (!(error instanceof APIError)) return false;
  const code: string | undefined = error.text;
  return code === "account pending";
}

const refresh = 30_000;
const main = 3;

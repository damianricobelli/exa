import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { LinearTransition } from "react-native-reanimated";

import { setStringAsync } from "expo-clipboard";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { getPixKeyType, staticPixSchema, toStaticPix } from "@pix.js/qrcode";
import { setHttpStatus, startNewTrace } from "@sentry/browser";
import { startInactiveSpan, type Span } from "@sentry/react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { parseISO } from "date-fns";

import { WAD } from "@exactly/lib";

import BridgeDisclaimer from "./BridgeDisclaimer";
import MantecaDisclaimer from "./MantecaDisclaimer";
import QR from "./QR";
import RampWebView from "./RampWebView";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { Banknote } from "../../generated/icons/Banknote";
import { Clock } from "../../generated/icons/Clock";
import { Copy } from "../../generated/icons/Copy";
import { RefreshCw } from "../../generated/icons/RefreshCw";
import runtimeKey from "../../i18n/runtimeKey";
import cn from "../../utils/cn";
import { currencies, isValidCurrency } from "../../utils/currencies";
import { newMessage } from "../../utils/intercom";
import openShare from "../../utils/openShare";
import parseAmount from "../../utils/parseAmount";
import queryClient, { APIError } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { getBridgeLink, getRampProviders, getRampQuote, origin } from "../../utils/server";
import { toast } from "../../utils/toast";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import AnimatedView from "../shared/AnimatedView";
import Countdown from "../shared/Countdown";
import IconButton from "../shared/IconButton";
import InfoAlert from "../shared/InfoAlert";
import SafeView from "../shared/SafeView";
import Separator from "../shared/Separator";
import ShareButton, { supported as shareSupported } from "../shared/ShareButton";
import Skeleton from "../shared/Skeleton";
import Spinner from "../shared/Spinner";
import Text from "../shared/Text";

export default function Ramp() {
  const business = useIsBusiness();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const [requirementURI, setRequirementURI] = useState<string>();
  const [mounted] = useState(Date.now);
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
    dataUpdatedAt,
    errorUpdatedAt,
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
      toast.error(t("Something went wrong. Please try again."), { duration: 1000 });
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
      <SafeView className="size-full">
        <View className="px-5 py-4 self-start">
          <IconButton icon={ArrowLeft} aria-label={t("Back")} onClose={() => setRequirementURI(undefined)} />
        </View>
        <RampWebView
          uri={requirementURI}
          redirectURL={redirectURL}
          onRedirect={() => setRequirementURI(undefined)}
          onError={() => {
            setRequirementURI(undefined);
            toast.error(t("Something went wrong. Please try again."), { duration: 1000 });
          }}
        />
      </SafeView>
    );
  }

  const mantecaOnramp = providers?.manteca.on;
  const limits = mantecaOnramp && "limits" in mantecaOnramp ? mantecaOnramp.limits : undefined;
  const limitCurrency = limits?.monthly.symbol;
  const maxAmount = limits?.monthly.available ? Number(limits.monthly.available) : undefined;
  const shown = Math.round((typedCurrency === "USD" ? 1 / rate : rate) * 100) / 100;
  const amount = shown.toLocaleString(language, {
    minimumFractionDigits: Number.isInteger(shown) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const names = deposits.map((d) => d.displayName).join(` ${t("or")} `);
  const times = deposits.filter((d) => d.estimatedProcessingTime);
  const banks = times.some((d) => !Number.isFinite(Number(d.estimatedProcessingTime)));

  function formatAmount(value: number) {
    return value.toLocaleString(language, { style: "decimal", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function message(account: NonNullable<typeof deposit>) {
    return [
      ...(typedProvider === "manteca"
        ? []
        : [t("Here are my {{currency}} account details 👇", { currency: typedCurrency }), ""]),
      t("{{currency}} via {{methods}}", { currency: typedCurrency, methods: names }),
      depositRows(account)
        .map(({ label, value }) => `${t(runtimeKey(label))}: ${value}`)
        .join("\n"),
      "",
      t("Powered by Exa (https://www.exactly.app)"),
    ].join("\n");
  }

  function copyToClipboard(text: string) {
    setStringAsync(text)
      .then(() => {
        toast.success(t("Copied!"), { duration: 1000 });
      })
      .catch(reportError);
  }

  return (
    <SafeView className="size-full pb-0">
      <View className="px-5 py-4 flex-row gap-3 justify-between items-center">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(main)/add-funds");
            }
          }}
        />
        <Text emphasized subHeadline>
          <Text emphasized subHeadline className="text-muted">{`${t("Deposit")} / `}</Text>
          {typedCurrency}
        </Text>
        <View className="w-6" />
      </View>
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="grow"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
      >
        <View className="flex-1 px-5 py-6 gap-6">
          {typedProvider === "bridge" && requirement && (
            <InfoAlert
              title={t("We need more information to keep your account active after {{date}}.", { date })}
              actionText={t("Get started")}
              loading={openingRequirement}
              onPress={() => {
                openRequirement();
              }}
            />
          )}
          <AnimatedView layout={LinearTransition} className="gap-6">
            <View className="gap-3 px-2">
              <Text emphasized title3>
                {`${currencies[typedCurrency].emoji} ${t("{{currency}} account details", { currency: typedCurrency })}`}
              </Text>
              <Text className="text-muted" subHeadline>
                {typedProvider === "manteca"
                  ? t(
                      "Receive {{currency}} from a bank account or wallet in your name and get USDC in your Exa account.",
                      { currency: typedCurrency },
                    )
                  : t("Receive {{currency}} from any bank account or wallet and get USDC in your Exa account.", {
                      currency: typedCurrency,
                    })}
              </Text>
            </View>
            {deposit && (
              <View className="gap-3">
                <View className="gap-6 bg-surface p-5 rounded-xl">
                  {typedProvider === "bridge" && (
                    <Text emphasized callout>
                      {t("{{methods}} details", { methods: names })}
                    </Text>
                  )}
                  {qrCode && <QR data={qrCode} size={160} />}
                  {depositRows(deposit).map(({ label, value }) => (
                    <View key={label} className="flex-row gap-3 items-center">
                      <View className="flex-1 min-w-0 gap-1">
                        <Text className="text-muted" footnote>
                          {t(runtimeKey(label))}
                        </Text>
                        <Text headline>{value || <Skeleton width={100} height={16} />}</Text>
                      </View>
                      <IconButton
                        icon={Copy}
                        className={cn("shrink-0", value ? "text-link" : "text-subtle")}
                        disabled={!value}
                        aria-label={t("Copy")}
                        onPress={() => {
                          if (value) copyToClipboard(value);
                        }}
                      />
                    </View>
                  ))}
                  <View className="flex-row items-center">
                    <ShareButton
                      link
                      onPress={() => openShare({ message: message(deposit), title: t("Share account details") })}
                    />
                    {(typedProvider === "bridge" || !shareSupported) && (
                      <>
                        {shareSupported && <Separator vertical className="self-stretch border-border" />}
                        <Pressable
                          role="button"
                          hitSlop={12}
                          style={{ flex: 1 }}
                          onPress={() => {
                            copyToClipboard(message(deposit));
                          }}
                        >
                          <Text emphasized footnote className="text-link text-center">
                            {t("Copy all")}
                          </Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                </View>
                {Number.isFinite(rate) && rate > 0 ? (
                  <View className="flex-row flex-wrap items-center justify-between gap-y-3 gap-x-3 bg-surface px-5 py-4 rounded-xl">
                    <Text emphasized subHeadline>
                      {typedCurrency === "USD" ? `USD 1 = USDC ${amount}` : `${typedCurrency} ${amount} = USDC 1`}
                    </Text>
                    {!blocked(quoteError) && (
                      <View className="flex-row gap-1 items-center">
                        <Clock size={12} className="text-muted" />
                        <Countdown until={Math.max(dataUpdatedAt, errorUpdatedAt, mounted) + refresh} />
                      </View>
                    )}
                  </View>
                ) : (
                  <View className="flex-row gap-3 items-center bg-surface px-5 py-4 rounded-xl">
                    <View className="flex-row flex-1 flex-wrap items-center gap-y-3 gap-x-3">
                      <Text className="grow shrink basis-0 min-w-30" emphasized subHeadline aria-live="polite">
                        {t("Exchange rate unavailable")}
                      </Text>
                      <View className="flex-row gap-1 items-center">
                        <Clock size={12} className="text-muted" />
                        <Countdown until={Math.max(dataUpdatedAt, errorUpdatedAt, mounted) + refresh} />
                      </View>
                    </View>
                    {isFetching ? (
                      <Spinner className="text-link" />
                    ) : (
                      <IconButton
                        icon={RefreshCw}
                        className="text-link shrink-0"
                        aria-label={t("Refresh exchange rate")}
                        onPress={() => {
                          refetch().catch(reportError);
                        }}
                      />
                    )}
                  </View>
                )}
              </View>
            )}
            {isPending && !deposit && !unavailable && (
              <View className="gap-4 bg-surface p-5 rounded-xl">
                <Skeleton width="100%" height={40} />
                <Skeleton width="100%" height={40} />
              </View>
            )}
            {unavailable && (
              <InfoAlert
                exiting={null}
                title={t("Bank deposits aren’t available for your account.")}
                actionText={t("Contact support")}
                onPress={() => {
                  newMessage(t("Bank deposits aren’t available for my account.")).catch(reportError);
                }}
              />
            )}
            {!unavailable && isError && !data && (
              <InfoAlert
                exiting={null}
                title={
                  opening(quoteError)
                    ? t("We’re opening your account in your name. Your deposit details will show here soon.")
                    : t("Error loading account details. Please try again later.")
                }
              />
            )}
          </AnimatedView>
        </View>
        <View className="gap-5 px-5 pb-4">
          <Separator className="h-px border-border" />
          <View className="gap-3">
            {typedProvider === "manteca" && deposit && (
              <View className="flex-row gap-4 items-center">
                <Banknote size={16} className="text-foreground" />
                <View className="flex-row flex-1 flex-wrap items-center">
                  <Text caption2 className="text-subtle">{`${t("Amounts")} `}</Text>
                  {typedCurrency === limitCurrency && !!minimum && (
                    <Text className="text-muted" caption2>
                      {`${t("Min")} ${limitCurrency} ${formatAmount(Number(minimum))} - `}
                    </Text>
                  )}
                  {maxAmount !== undefined && limitCurrency ? (
                    <Text className="text-muted" caption2>
                      {`${t("Max")} ${limitCurrency} ${formatAmount(maxAmount)}`}
                    </Text>
                  ) : (
                    <Skeleton width={80} height={16} />
                  )}
                </View>
              </View>
            )}
            {times.length > 0 && (
              <View className="flex-row gap-4 items-center">
                <Clock size={16} className="text-foreground" />
                <Text caption2 className="text-subtle flex-1">
                  {`${t("Delivery time")} `}
                  <Text className="text-muted" caption2>
                    {[
                      ...times.map((d) => {
                        const min = Math.round(Number(d.estimatedProcessingTime) / 60);
                        const time = Number.isFinite(min)
                          ? t("{{min}}-{{max}} minutes", { min, max: min + 5 })
                          : t(runtimeKey(d.estimatedProcessingTime));
                        return times.length > 1 || banks ? `${d.displayName} ${time}` : time;
                      }),
                      ...(banks ? [t("Banks don’t process transfers on weekends or holidays.")] : []),
                    ].join(". ")}
                  </Text>
                </Text>
              </View>
            )}
            {typedProvider === "bridge" ? <BridgeDisclaimer brief /> : <MantecaDisclaimer brief />}
          </View>
        </View>
      </ScrollView>
    </SafeView>
  );
}

function depositRows(
  deposit: NonNullable<Awaited<ReturnType<typeof getRampQuote>>["depositInfo"][number]>,
): { label: string; value: string }[] {
  switch (deposit.network) {
    case "ARG_FIAT_TRANSFER":
      return [
        ...("depositAlias" in deposit && deposit.depositAlias ? [{ label: "Alias", value: deposit.depositAlias }] : []),
        { label: deposit.displayName, value: deposit.cbu },
        ...("beneficiaryName" in deposit ? [{ label: "Beneficiary name", value: deposit.beneficiaryName }] : []),
      ];
    case "PIX":
      return [
        { label: "PIX key", value: deposit.pixKey },
        { label: "Beneficiary name", value: deposit.beneficiaryName },
      ];
    case "PIX-BR":
      return [
        { label: "BR Code", value: deposit.brCode },
        { label: "Beneficiary name", value: deposit.beneficiaryName },
      ];
    case "ACH":
    case "WIRE":
      return [
        { label: "Beneficiary name", value: deposit.beneficiaryName },
        { label: "Account number", value: deposit.accountNumber },
        { label: "Routing number", value: deposit.routingNumber },
        { label: "Beneficiary address", value: deposit.beneficiaryAddress },
        { label: "Bank name", value: deposit.bankName },
        { label: "Bank address", value: deposit.bankAddress },
      ];
    case "SEPA": // cspell:ignore sepa
      return [
        { label: "Beneficiary name", value: deposit.beneficiaryName },
        { label: "IBAN", value: deposit.iban },
      ];
    case "SPEI": // cspell:ignore spei
      return [
        { label: "Beneficiary name", value: deposit.beneficiaryName },
        { label: "CLABE", value: deposit.clabe },
      ];
    case "FASTER_PAYMENTS":
      return [
        { label: "Account holder", value: deposit.accountHolderName },
        { label: "Account number", value: deposit.accountNumber },
        { label: "Sort code", value: deposit.sortCode },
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

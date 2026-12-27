import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";
import { safeParse } from "valibot";
import { encodeFunctionData, formatUnits, isAddressEqual } from "viem";

import chain, { marketUSDCAddress, proposalManagerAddress } from "@exactly/common/generated/chain";
import ProposalType, { decodeWithdraw } from "@exactly/common/ProposalType";
import { Address } from "@exactly/common/validation";

import Retry from "./Retry";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { X } from "../../generated/icons/X";
import decodeProposal from "../../utils/decodeProposal";
import {
  destinationLabel,
  fiatFor,
  format,
  formatFiat,
  hasWithdraw,
  isDestination,
  offrampCurrency,
  openOfframpKey,
  sentOfframpsKey,
  usdcFor,
  useOfframpDestination,
  useOfframpHolder,
  useOfframpQuote,
  useOpenOfframp,
  useReach,
  useRetainedOrder,
  type OfframpAttempt,
  type OpenOfframp,
  type Payee,
  type SentOfframp,
} from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import queryClient, { type ActivityItem } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { APIError, startOfframp } from "../../utils/server";
import { isStuck } from "../../utils/settled";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useCover from "../../utils/useCover";
import useDraft from "../../utils/useDraft";
import useNow from "../../utils/useNow";
import useSend from "../../utils/useSend";
import useSimulateProposal from "../../utils/useSimulateProposal";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import MantecaDisclaimer from "../add-funds/MantecaDisclaimer";
import AmountDisplay from "../shared/AmountDisplay";
import Header from "../shared/Header";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Steps from "../shared/Steps";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TransferSteps from "../shared/TransferSteps";

export default function OfframpReview() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { currency: currencyParameter, amount: amountParameter } = useLocalSearchParams();
  const currency = offrampCurrency(currencyParameter);
  const amountString = typeof amountParameter === "string" ? amountParameter : "0";
  const restored = useDraft("send-funds/offramp-review", (): ReviewDraft => ({
    currency: currency ?? "",
    destination: destinationString,
    amount: amountString,
    attempt: queryClient.getQueryData<OfframpAttempt>(attemptKey),
  }));
  const destinationString = useOfframpDestination(restored?.destination);
  const {
    name: holderName,
    legalId: legalIdString,
    refused,
    failed: holderFailed,
    retry: retryHolder,
  } = useOfframpHolder(destinationString, currency);
  const nameString = holderName ?? "";
  const fiat = parseAmount(amountString);

  const { rate, minimum, error: quoteError, retry: retryQuote } = useOfframpQuote(currency);
  const usdc = usdcFor(fiat, rate);

  const { address: userAddress } = useAccount({ config: exa });
  const openKey = openOfframpKey(userAddress);
  const open = useOpenOfframp();
  const attemptKey = ["offramp", "attempt", currency, destinationString, String(fiat)];
  const { data: attempt } = useQuery<OfframpAttempt>({
    queryKey: attemptKey,
    initialData: () =>
      (restored?.destination === destinationString &&
      restored.currency === currency &&
      parseAmount(restored.amount) === fiat
        ? restored.attempt
        : undefined) ??
      (open?.destination === destinationString && open.currency === currency && parseAmount(open.amount) === fiat
        ? { id: open.id, order: open.order }
        : { id: crypto.randomUUID() }),
  });
  const { id } = attempt;
  const waiting = open && open.id !== id ? open : undefined;
  const stored = attempt.order && { ...attempt.order, amount: BigInt(attempt.order.amount) };
  const retained = useRetainedOrder(attempt.order);
  const reach = useReach();
  const [live, setLive] = useState(false);
  const [changed, setChanged] = useState(false);
  const [stalled, setStalled] = useState(false);
  const order = live ? stored : undefined;
  const held = live || !retained ? undefined : { ...retained, amount: BigInt(retained.amount) };
  const sentRef = useRef(false);
  const start = useMutation({
    mutationFn: ({ id: attemptId, amount }: { amount: bigint; id: string }) =>
      startOfframp({
        id: attemptId,
        currency: currency ?? "ARS",
        amount: formatUnits(amount, 6),
        to: destinationString,
        ...(legalIdString && { recipient: { name: nameString, legalId: legalIdString } }),
      }),
    onMutate: ({ id: attemptId }) => {
      sentRef.current = false;
      setLive(false);
      setChanged(false);
      setStalled(false);
      transfer.reset();
      if (currency) {
        queryClient.setQueryData<OpenOfframp>(openKey, (current) =>
          current?.id === attemptId || (current && open?.id === current.id)
            ? current
            : { id: attemptId, amount: amountString, currency, destination: destinationString, name: nameString },
        );
      }
    },
    onSuccess: (offramp, { id: attemptId, amount }) => {
      const address = safeParse(Address, offramp.address);
      if (!address.success) throw new Error("bad offramp address");
      const ordered = parseAmount(offramp.amount, 6);
      const started = {
        id: attemptId,
        order: {
          address: address.output,
          amount: String(ordered),
          expireAt: new Date(offramp.expireAt).getTime(),
          price: offramp.price,
        },
      };
      queryClient.setQueryData<OfframpAttempt>(attemptKey, started);
      queryClient.setQueryData<null | OpenOfframp>(openKey, (current) => current && { ...current, ...started });
      setLive(ordered === amount);
      setChanged(ordered !== amount);
    },
    onError: (error) => {
      if (error instanceof APIError && error.text === "offramp expired") {
        queryClient.setQueryData<OfframpAttempt>(attemptKey, { id: crypto.randomUUID() });
      }
      if (error instanceof APIError && error.code < 500 && error.text !== "offramp open" && !open) {
        queryClient.setQueryData<null | OpenOfframp>(openKey, null);
      }
      if (!(error instanceof APIError) || error.code >= 500) reportError(error);
    },
  });

  const {
    request: proposeSimulation,
    error: simulationError,
    delay,
  } = useSimulateProposal({
    account: userAddress,
    chainId: chain.id,
    amount: order?.amount,
    market: marketUSDCAddress,
    proposalType: ProposalType.Withdraw,
    receiver: order?.address,
    enabled: !!userAddress && !!order,
  });

  const { sendCalls, submitted, status, queryKey } = useSend(chain.id, { key: ["offramp", userAddress, id] });
  const transfer = useSingleMutation({
    mutationFn: async () => {
      if (!submitted && !proposeSimulation) throw new Error("propose not ready");
      if (!submitted && order && order.expireAt - Date.now() < (Number(delay ?? 0n) + 100) * 1000) {
        throw new Error("order expired");
      }
      if (!submitted && order && userAddress && (await hasWithdraw(userAddress, order.address))) {
        throw new Error("already sent");
      }
      const receipt = await sendCalls(
        submitted || !proposeSimulation
          ? []
          : [{ to: proposeSimulation.address, data: encodeFunctionData(proposeSimulation) }],
      );
      return receipt && userAddress ? decodeProposal(receipt, userAddress, proposalManagerAddress) : undefined;
    },
    onSuccess: () => {
      if (currency && holderName) {
        queryClient.setQueryData<Payee[] | undefined>(["contacts", "payees", userAddress], (payees) =>
          [
            { currency, destination: destinationString, legalId: legalIdString ?? "", name: holderName },
            ...(payees ?? []).filter((payee) => payee.destination !== destinationString || payee.currency !== currency),
          ].slice(0, 10),
        );
      }
      queryClient.setQueryData<OfframpAttempt>(attemptKey, { id: crypto.randomUUID() });
      if (order && currency && holderName) {
        queryClient.setQueryData<SentOfframp[]>(sentOfframpsKey(userAddress), (sent) =>
          [{ address: order.address, amount: amountString, currency, name: holderName }, ...(sent ?? [])].slice(0, 20),
        );
      }
      queryClient.setQueryData<null | OpenOfframp>(openKey, null);
      queryClient.invalidateQueries({ queryKey: ["activity"] }).catch(reportError);
    },
    onError: (error) => {
      if (error.message === "order expired") return;
      if (error.message === "already sent") {
        queryClient.setQueryData<null | OpenOfframp>(openKey, null);
        return;
      }
      reportError(error);
      if (queryClient.getQueryData(queryKey) || isStuck(error)) return;
      toast.error(t("Transfer failed"), { duration: 3000 });
    },
  });

  const alreadySent = transfer.error?.message === "already sent";
  const expiredOrder = transfer.error?.message === "order expired";
  const lapsed = expiredOrder || (!alreadySent && (transfer.isError || !!simulationError) && !submitted && !retained);
  const kept = lapsed ? undefined : (order ?? held);
  const dryAmount = kept?.amount ?? usdc;
  const { available, markets } = useAsset(marketUSDCAddress);
  const insufficient = !!markets && dryAmount > available;
  const {
    request: dryRun,
    error: dryRunError,
    refetch: refetchDryRun,
  } = useSimulateProposal({
    account: userAddress,
    chainId: chain.id,
    amount: dryAmount,
    market: marketUSDCAddress,
    proposalType: ProposalType.Withdraw,
    receiver: userAddress,
    enabled: !!userAddress && dryAmount > 0n && !insufficient,
  });

  useEffect(() => {
    if (!order || !proposeSimulation || delay === undefined || stalled || sentRef.current) return;
    sentRef.current = true;
    transfer.mutate();
  }, [order, proposeSimulation, delay, stalled, transfer]);

  const preparing = !!order && !proposeSimulation && !simulationError;
  useEffect(() => {
    if (!preparing) return;
    const timer = setTimeout(() => {
      setStalled(true);
    }, 20_000);
    return () => clearTimeout(timer);
  }, [preparing]);

  useEffect(() => {
    if (simulationError && order && !submitted) reportError(simulationError);
  }, [simulationError, order, submitted]);

  const shownRate = kept ? parseAmount(kept.price, 18) : rate;
  const meetsMinimum = !!kept || minimum === undefined || usdc >= minimum;
  const blocked = !holderName || !shownRate || !meetsMinimum || insufficient || !userAddress || (!kept && !!quoteError);
  const retryRef = useRef(false);
  function confirm() {
    const expired = expiredOrder || (!!attempt.order && !retained);
    const attemptId = expired ? crypto.randomUUID() : id;
    if (attemptId !== id) queryClient.setQueryData<OfframpAttempt>(attemptKey, { id: attemptId });
    start.mutate({ id: attemptId, amount: (expired ? undefined : (order ?? held))?.amount ?? usdc });
  }
  useEffect(() => {
    if (!retryRef.current || !dryRun) return;
    retryRef.current = false;
    if (!blocked) confirm();
  });

  const failed = !!order && !submitted && (transfer.isError || !!simulationError || stalled);
  const sending =
    start.isPending || (!!order && !failed && !transfer.isError) || transfer.isPending || status.isFetching;
  const accepted = transfer.isSuccess || status.data?.status === "success";
  const requested = transfer.data;
  const target = requested && decodeWithdraw(requested.data);
  const { data: activity } = useQuery<ActivityItem[]>({ queryKey: ["activity"], enabled: accepted });
  const payout =
    requested && target
      ? activity?.find(
          (item) =>
            item.type === "sent" &&
            isAddressEqual(item.receiver, target) &&
            Date.parse(item.timestamp) >= Number(requested.unlock) * 1000,
        )
      : undefined;
  const payoutStatus = payout?.type === "sent" ? payout.offramp?.status : undefined;
  const paid = payoutStatus === "COMPLETED";
  const returned = payoutStatus === "CANCELLED";
  const focused = useIsFocused();
  useCover(focused && (sending || accepted || !!submitted));
  useEffect(() => {
    if (!focused || dryRunError || blocked) retryRef.current = false;
  }, [focused, dryRunError, blocked]);

  const code: string | undefined = start.error instanceof APIError ? start.error.text : undefined;
  const openUntil =
    code === "offramp open" && start.error && "expireAt" in start.error && typeof start.error.expireAt === "number"
      ? start.error.expireAt - reach
      : undefined;
  const now = useNow(openUntil !== undefined, 1000, openUntil);
  const locked = openUntil !== undefined && now < openUntil;

  if (
    !currency ||
    !isDestination(destinationString, currency) ||
    fiat <= 0n ||
    (refused && !order && !held && !submitted)
  )
    return <Redirect href="/send-funds" />;

  function changeAmount() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: "/send-funds/offramp-amount", params: { currency, amount: amountString } });
  }

  const startError =
    start.isError && (openUntil === undefined || locked)
      ? code === "offramp open"
        ? openUntil === undefined
          ? t("A transfer you started before is still open. You can start another one in up to 30 minutes.")
          : t("A transfer you started before is still open. You can start another one at {{time}}.", {
              time: timeOf(openUntil, language),
            })
        : code === "offramp pending"
          ? t("A previous withdrawal is still being processed.")
          : code === "offramp expired"
            ? t("The quote expired. Confirm again to get a new one.")
            : code === "balance pending"
              ? t("Funds from a previous withdrawal are being returned to your account.")
              : code === "not owner"
                ? t("You can only send to an account in your name.")
                : code === "third party refused"
                  ? t("Sending to other people isn't available yet. Use an account in your name.")
                  : code === "over remittance limit"
                    ? t("You reached your limit for sending to other people. Try a smaller amount.")
                    : code === "invalid destination"
                      ? t("This account can't receive the transfer. Check the details or use another one.")
                      : code === "invalid order size"
                        ? t("This amount is outside the allowed limits.")
                        : code === "offramp held"
                          ? t("This transfer needs a review. Please contact support.")
                          : t("Couldn't start the transfer. Please try again.")
      : failed
        ? alreadySent
          ? t("This transfer was already sent. You can follow it in your activity.")
          : expiredOrder
            ? t("The quote expired. Confirm again to get a new one.")
            : isStuck(transfer.error)
              ? t("Your passkey didn't respond. Try again, and if it happens again, restart your iPhone.")
              : t("Transfer failed")
        : dryRunError
          ? t("Couldn't start the transfer. Please try again.")
          : changed
            ? t("The quote changed. Review the amount and confirm again.")
            : undefined;

  const summary = (
    <>
      <View className="items-center gap-1 py-8">
        <AmountDisplay prefix={`${paid ? "" : "≈ "}${currency} `} value={amountString} />
        <Text subHeadline className="text-center text-muted">
          {t("to {{name}}", { name: nameString })}
        </Text>
      </View>
      <View className="rounded-3xl bg-surface px-5 py-2">
        <Detail label={destinationLabel(destinationString, currency)} value={destinationString} />
        {!!legalIdString && <Detail label={t("Tax ID")} value={legalIdString} />}
        <Detail label={t("You pay")} value={shownRate ? `${format(kept?.amount ?? usdc, language)} USDC` : "—"} />
        <Detail
          label={t("Exchange rate")}
          value={shownRate ? `1 USDC = ${currency} ${formatFiat(shownRate, language, 18)}` : "—"}
        />
      </View>
    </>
  );

  if (start.isPending || (order && !failed) || submitted || accepted) {
    return (
      <SafeView className="size-full bg-background">
        <View className="flex-row items-center justify-between gap-3 px-4 py-2">
          <IconButton
            icon={X}
            aria-label={t("Close")}
            onClose={() => {
              router.dismissTo("/(main)/(home)");
            }}
          />
          <Text emphasized subHeadline role="heading" aria-live="polite">
            {paid
              ? t("Sent")
              : returned
                ? t("Returned")
                : accepted
                  ? t("On its way")
                  : sending
                    ? t("Sending")
                    : t("Send")}
          </Text>
          <View className="size-11" />
        </View>
        <ScrollView className="flex-1" contentContainerClassName="gap-4 px-4 pb-4">
          {summary}
          {accepted ? (
            <TransferSteps
              hold={payout ? "done" : "active"}
              unlock={requested?.unlock}
              delivery={{
                title: t("Paid in {{currency}} to the bank", { currency }),
                detail: returned ? t("It couldn't be paid. Your money is being returned to your account.") : undefined,
                state: paid ? "done" : returned ? "failed" : payout ? "active" : "todo",
              }}
            />
          ) : sending ? (
            <Steps
              steps={[
                { title: t("Get your quote"), state: order || submitted ? "done" : "active" },
                {
                  title: t("Confirm with your passkey"),
                  state: submitted ? "done" : order ? "active" : "todo",
                },
                {
                  title: t("Send the request"),
                  detail: submitted ? t("You can close this screen. The transfer continues.") : undefined,
                  state: submitted ? "active" : "todo",
                },
              ]}
            />
          ) : (
            <Retry
              message={t("Couldn't confirm this transfer yet.")}
              action={t("Check status")}
              onRetry={() => {
                transfer.mutate();
              }}
            />
          )}
        </ScrollView>
        {accepted && (
          <View className="p-4">
            <Button
              onPress={() => {
                router.dismissTo("/activity");
              }}
            >
              <Button.Label>{t("View activity")}</Button.Label>
            </Button>
          </View>
        )}
      </SafeView>
    );
  }

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Review transfer")}
        article="8950801"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: "/send-funds/destination", params: { currency } });
        }}
      />
      <View className="flex-1 gap-4 px-4 pb-4">
        <ScrollView className="flex-1" contentContainerClassName="gap-4">
          {summary}
          <Text footnote className="text-muted">
            {t(
              "Exa holds it for about 1 minute, then the bank is paid. The final amount in {{currency}} depends on the market price at that moment.",
              { currency },
            )}
          </Text>
          <MantecaDisclaimer brief />
        </ScrollView>

        {holderFailed && <Retry message={t("Couldn't load the account holder.")} onRetry={retryHolder} />}
        {!kept && !!quoteError && <Retry message={t("Couldn't load the exchange rate.")} onRetry={retryQuote} />}
        {!!shownRate && !meetsMinimum && (
          <Retry
            message={t("Minimum amount is {{minimum}}.", {
              minimum: `${currency} ${formatFiat(fiatFor(minimum, rate) ?? 0n, language)}`,
            })}
            action={t("Change amount")}
            onRetry={changeAmount}
          />
        )}
        {!!shownRate && meetsMinimum && insufficient && held && (
          <View className="flex-row gap-2 items-start">
            <TriangleAlert size={16} className="text-danger" />
            <Text className="text-muted flex-1" caption>
              {t("You don't have enough USDC for this quote. You can change the amount after {{time}}.", {
                time: timeOf(held.expireAt - reach, language),
              })}
            </Text>
          </View>
        )}
        {!!shownRate && meetsMinimum && insufficient && !held && (
          <Retry
            message={t("You don't have enough USDC for this amount.")}
            action={t("Change amount")}
            onRetry={changeAmount}
          />
        )}
        {startError && (
          <View className="flex-row gap-2 items-start">
            <TriangleAlert size={16} className="text-danger" />
            <Text className="text-muted flex-1" caption>
              {startError}
            </Text>
          </View>
        )}

        {alreadySent ? (
          <Button
            onPress={() => {
              router.dismissTo("/activity");
            }}
          >
            <Button.Label>{t("View activity")}</Button.Label>
          </Button>
        ) : waiting?.order ? (
          <>
            <Text footnote className="text-muted">
              {t(
                "Your transfer of {{amount}} to {{name}} is waiting for your passkey. Finish it now, or start another one at {{time}}.",
                {
                  amount: `${waiting.currency} ${formatFiat(parseAmount(waiting.amount), language)}`,
                  name: waiting.name,
                  time: timeOf(waiting.order.expireAt - reach, language),
                },
              )}
            </Text>
            <Button
              onPress={() => {
                queryClient.setQueryData(["offramp", "destination"], waiting.destination);
                router.replace({
                  pathname: "/send-funds/offramp-review",
                  params: { currency: waiting.currency, amount: waiting.amount },
                });
              }}
            >
              <Button.Label>{t("Finish that transfer")}</Button.Label>
            </Button>
          </>
        ) : (
          <Button
            disabled={blocked || locked || (!dryRun && !dryRunError)}
            onPress={() => {
              if (dryRun) {
                confirm();
                return;
              }
              retryRef.current = true;
              refetchDryRun().then(
                (results) => {
                  if (errored(results)) retryRef.current = false;
                },
                (error: unknown) => {
                  retryRef.current = false;
                  reportError(error);
                },
              );
            }}
          >
            <Button.Label>{t("Send {{symbol}}", { symbol: currency })}</Button.Label>
          </Button>
        )}
      </View>
    </SafeView>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-4">
      <Text footnote className="text-muted">
        {label}
      </Text>
      <Text subHeadline className="shrink text-right tabular-nums">
        {value}
      </Text>
    </View>
  );
}

function timeOf(at: number, language: string) {
  return new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" }).format(at);
}

function errored(result: unknown): boolean {
  return Array.isArray(result)
    ? result.some((item) => errored(item))
    : typeof result === "object" && result !== null && "isError" in result && result.isError === true;
}

type ReviewDraft = { amount: string; attempt?: OfframpAttempt; currency: string; destination: string };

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

import BankDetails from "./BankDetails";
import Retry from "./Retry";
import WhenTerm from "./WhenTerm";
import { payeeDetails } from "../../utils/bankDetails";
import decodeProposal from "../../utils/decodeProposal";
import {
  attemptKey,
  fiatFor,
  fiatPrefix,
  format,
  formatFiat,
  hasWithdraw,
  isDestination,
  offrampCurrency,
  openOfframpKey,
  sentOfframpsKey,
  usdcFor,
  useOfframpAttempt,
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
import useSchedule from "../../utils/useSchedule";
import useSend from "../../utils/useSend";
import useSimulateProposal from "../../utils/useSimulateProposal";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import MantecaDisclaimer from "../add-funds/MantecaDisclaimer";
import SendPage from "../desktop/SendPage";
import AmountDisplay from "../shared/AmountDisplay";
import Avatar from "../shared/Avatar";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import PendingNotice from "../shared/PendingNotice";
import SafeView from "../shared/SafeView";
import StatusActions from "../shared/StatusActions";
import StatusView from "../shared/StatusView";
import Steps from "../shared/Steps";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import Text from "../shared/Text";
import TransferSteps from "../shared/TransferSteps";
import Warning from "../shared/Warning";

export default function OfframpReview({
  amount: typedAmount,
  blocked: refusedAmount = false,
  form,
  settling = false,
}: {
  amount?: string;
  blocked?: boolean;
  form?: React.ReactNode;
  settling?: boolean;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { currency: currencyParameter, amount: amountParameter } = useLocalSearchParams();
  const currency = offrampCurrency(currencyParameter);
  const amountString = typedAmount ?? (typeof amountParameter === "string" ? amountParameter : "0");
  const restored = useDraft("send-funds/offramp-review", (): ReviewDraft => ({
    currency: currency ?? "",
    destination: destinationString,
    amount: amountString,
    attempt: queryClient.getQueryData<OfframpAttempt>(key),
  }));
  const { complete, destination: scheduledDestination, editing, save, saving, setWhen, when } = useSchedule();
  const typedDestination = useOfframpDestination(restored?.destination);
  const destinationString = scheduledDestination ?? typedDestination;
  const {
    name: holderName,
    legalId: legalIdString,
    account: holderAccount,
    refused,
    failed: holderFailed,
    retry: retryHolder,
  } = useOfframpHolder(destinationString, currency);
  const nameString = holderName ?? "";
  const fiat = parseAmount(amountString);

  const {
    rate,
    minimum,
    error: quoteError,
    isRefetching: isRefetchingQuote,
    retry: retryQuote,
  } = useOfframpQuote(currency);
  const usdc = usdcFor(fiat, rate);

  const { address: userAddress } = useAccount({ config: exa });
  const openKey = openOfframpKey(userAddress);
  const open = useOpenOfframp();
  const key = attemptKey(currency, destinationString, fiat);
  const attempt = useOfframpAttempt({ currency, destination: destinationString, fiat, restored });
  const { id } = attempt;
  const waiting = open && open.id !== id ? open : undefined;
  const stored = attempt.order && { ...attempt.order, amount: BigInt(attempt.order.amount) };
  const retained = useRetainedOrder(attempt.order);
  const reach = useReach();
  const [live, setLive] = useState(false);
  const [changed, setChanged] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [reviewed, setReviewed] = useState(amountString);
  if (reviewed !== amountString) {
    setReviewed(amountString);
    setLive(false);
    setChanged(false);
    setStalled(false);
  }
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
      queryClient.setQueryData<OfframpAttempt>(key, started);
      queryClient.setQueryData<null | OpenOfframp>(openKey, (current) => current && { ...current, ...started });
      setLive(ordered === amount);
      setChanged(ordered !== amount);
    },
    onError: (error) => {
      if (error instanceof APIError && error.text === "offramp expired") {
        queryClient.setQueryData<OfframpAttempt>(key, { id: crypto.randomUUID() });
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
      complete();
      if (currency && holderName) {
        queryClient.setQueryData<Payee[] | undefined>(["contacts", "payees", userAddress], (payees) =>
          [
            {
              ...(holderAccount && { account: holderAccount }),
              currency,
              destination: destinationString,
              legalId: legalIdString ?? "",
              name: holderName,
            },
            ...(payees ?? []).filter((payee) => payee.destination !== destinationString || payee.currency !== currency),
          ].slice(0, 50),
        );
      }
      queryClient.setQueryData<OfframpAttempt>(key, { id: crypto.randomUUID() });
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
      toast.error(t("Transfer failed"));
    },
  });

  const { reset: resetStart } = start;
  const { reset: resetTransfer } = transfer;
  useEffect(() => {
    if (typedAmount === undefined) return;
    resetStart();
    resetTransfer();
  }, [typedAmount, resetStart, resetTransfer]);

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
    queued,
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
    if (attemptId !== id) queryClient.setQueryData<OfframpAttempt>(key, { id: attemptId });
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
  const { data: activity } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const repeated = activity?.some(
    (item) =>
      item.type === "sent" &&
      item.offramp?.destination === destinationString &&
      parseAmount(String(item.offramp.amount)) === fiat &&
      new Date(item.timestamp).toDateString() === new Date().toDateString(),
  );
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
    (fiat <= 0n && !form) ||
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
          : t("A transfer you started before is still open. After {{time}} you can start another one.", {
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
        : dryRunError && !queued
          ? t("Couldn't start the transfer. Please try again.")
          : changed
            ? t("The quote changed. Review the amount and confirm again.")
            : undefined;

  const sum = formatFiat(fiat, language, currency);
  const payee = { account: holderAccount, currency, destination: destinationString, legalId: legalIdString ?? "" };
  const details = payeeDetails(payee, t);
  const terms = (
    <View>
      <Term label={t("You pay")} value={shownRate ? `${format(kept?.amount ?? usdc, language)} USDC` : "—"} />
      <Term
        label={t("Exchange rate")}
        value={shownRate ? `1 USDC = ${formatFiat(shownRate, language, currency, 18)}` : "—"}
      />
    </View>
  );

  if (start.isPending || (order && !failed) || submitted || accepted) {
    return (
      <StatusView
        state={paid ? "done" : returned ? "failed" : "active"}
        title={paid ? t("Sent") : returned ? t("Returned") : t("Sending")}
        note={
          paid
            ? t("{{name}} received {{amount}}", { name: nameString, amount: sum })
            : returned
              ? t("The bank couldn't be paid. Your money is coming back to your account.")
              : t("{{name}} receives {{amount}}", { name: nameString, amount: sum })
        }
        onClose={() => {
          router.dismissTo("/(main)/(tabs)");
        }}
        footer={
          accepted && (
            <StatusActions
              onClose={() => {
                router.dismissTo("/(main)/(tabs)");
              }}
              receipt={
                paid
                  ? [
                      t("{{name}} received {{amount}}", { name: nameString, amount: sum }),
                      ...details.map(({ label, value }) => `${label}: ${value}`),
                    ].join("\n")
                  : undefined
              }
            />
          )
        }
      >
        {accepted ? (
          <TransferSteps
            hold={payout ? "done" : "active"}
            unlock={requested?.unlock}
            delivery={{
              title: t("Paid in {{currency}} to the bank", { currency }),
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
        {accepted && (
          <View>
            <BankDetails details={details} />
            {terms}
          </View>
        )}
      </StatusView>
    );
  }

  const footer = (
    <>
      {!!dryRunError && queued && !startError && !when && (
        <View className="gap-2">
          <Text footnote role="status" className="text-muted">
            {t("You can send this as soon as your previous operation finishes.")}
          </Text>
          <PendingNotice />
        </View>
      )}
      {when ? (
        <Button
          disabled={!holderName || !meetsMinimum}
          loading={saving}
          onPress={() => {
            const total = formatUnits(fiat, 6);
            save({
              amount: total,
              currency,
              kind: "bank",
              params: { amount: total, currency, destination: destinationString },
              recipient: nameString,
            });
          }}
        >
          <Button.Label>{editing ? t("Save changes") : t("Schedule transfer")}</Button.Label>
        </Button>
      ) : alreadySent ? (
        <Button
          onPress={() => {
            router.dismissTo("/activity");
          }}
        >
          <Button.Label>{t("View activity")}</Button.Label>
        </Button>
      ) : !kept && !!quoteError ? (
        <Button loading={isRefetchingQuote} onPress={retryQuote}>
          <Button.Label>{t("Get a new quote")}</Button.Label>
        </Button>
      ) : waiting?.order ? (
        <>
          <Text footnote className="text-muted">
            {t(
              "Your transfer of {{amount}} to {{name}} is waiting for your passkey. Finish it now. After {{time}} you can start another one.",
              {
                amount: formatFiat(parseAmount(waiting.amount), language, waiting.currency),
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
          disabled={blocked || locked || (!dryRun && (!dryRunError || queued))}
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
          <Button.Label>{t("Send {{amount}}", { amount: sum })}</Button.Label>
        </Button>
      )}
    </>
  );
  const empty = fiat <= 0n || refusedAmount;
  if (form) {
    return (
      <SendPage
        form={form}
        options={
          <>
            <WhenTerm when={when} onChange={setWhen} />
            <BankDetails details={details} />
          </>
        }
        footer={
          empty || settling ? (
            <Button disabled>
              <Button.Label>{empty ? t("Send", { context: "home" }) : t("Getting your quote")}</Button.Label>
            </Button>
          ) : (
            footer
          )
        }
      >
        <View>
          <Term
            label={t("You pay")}
            dimmed={empty}
            loading={settling || (!empty && !shownRate && !quoteError)}
            value={`${format(empty ? 0n : (kept?.amount ?? usdc), language)} USDC`}
          />
          <Term label={t("Conversion")} value={t("Not needed")} />
          <Term
            label={t("Exchange rate")}
            loading={!shownRate && !quoteError}
            value={shownRate ? `1 USDC = ${formatFiat(shownRate, language, currency, 18)}` : "—"}
          />
          <Term label={t("Cost")} value={t("Included in the rate")} />
          <Term label={t("Arrives")} value={when ? t("The same day") : t("In about 1 minute")} />
          <Term
            emphasized
            dimmed={empty}
            loading={settling}
            label={t("{{name}} receives", { name: nameString.split(" ")[0] })}
            value={formatFiat(empty ? 0n : fiat, language, currency)}
          />
        </View>
        {!kept && !!quoteError && <Warning danger>{t("We can't get a quote right now. Nothing was sent.")}</Warning>}
        {startError && !when ? (
          <Warning danger>{startError}</Warning>
        ) : repeated && !empty && !when && !settling ? (
          <Warning>{t("You already sent this amount today. Check that it isn't a duplicate.")}</Warning>
        ) : (
          <Text footnote className="text-muted">
            {t(
              "Exa holds it for about 1 minute, then the bank is paid. The final amount in {{currency}} depends on the market price at that moment.",
              { currency },
            )}
          </Text>
        )}
        <MantecaDisclaimer brief />
      </SendPage>
    );
  }

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Review your transfer")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: "/send-funds/destination", params: { currency } });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pt-7 pb-4">
        <View className="items-center gap-2 pb-4">
          <Avatar name={nameString} currency={currency} size={56} />
          <Text subHeadline className="pt-2 text-center">
            {t("{{name}} receives", { name: nameString })}
          </Text>
          <AmountDisplay size={40} prefix={`≈ ${fiatPrefix(currency, language)}`} value={amountString} />
        </View>
        <BankDetails details={details} />
        <View>
          {terms}
          <Term label={t("Cost")} value={t("Included in the rate")} />
          <Term label={t("Arrives")} value={when ? t("The same day") : t("In about 1 minute")} />
          <WhenTerm when={when} onChange={setWhen} />
        </View>
        <Text footnote className="text-muted">
          {t(
            "Exa holds it for about 1 minute, then the bank is paid. The final amount in {{currency}} depends on the market price at that moment.",
            { currency },
          )}
        </Text>
        <MantecaDisclaimer brief />

        {holderFailed && <Retry message={t("Couldn't load the account holder.")} onRetry={retryHolder} />}
        {!kept && !!quoteError && <Warning danger>{t("We can't get a quote right now. Nothing was sent.")}</Warning>}
        {!!shownRate && !meetsMinimum && (
          <Retry
            message={t("Minimum amount is {{minimum}}.", {
              minimum: formatFiat(fiatFor(minimum, rate) ?? 0n, language, currency),
            })}
            action={t("Change amount")}
            onRetry={changeAmount}
          />
        )}
        {!when && !!shownRate && meetsMinimum && insufficient && held && (
          <Warning danger>
            {t("You don't have enough USDC for this quote. After {{time}} you can change the amount.", {
              time: timeOf(held.expireAt - reach, language),
            })}
          </Warning>
        )}
        {!when && !!shownRate && meetsMinimum && insufficient && !held && (
          <Retry
            message={t("You don't have enough USDC for this amount.")}
            action={t("Change amount")}
            onRetry={changeAmount}
          />
        )}
        {repeated && !startError && !when && (
          <Warning>{t("You already sent this amount today. Check that it isn't a duplicate.")}</Warning>
        )}
        {startError && !when && <Warning danger>{startError}</Warning>}
      </ScrollView>
      <Footer>{footer}</Footer>
    </SafeView>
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

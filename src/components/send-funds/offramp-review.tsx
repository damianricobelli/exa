import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";
import { encodeFunctionData, formatUnits } from "viem";

import chain, { marketAbi, marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import BankDetails from "./bank-details";
import Retry from "./retry";
import WhenTerm from "./when-term";
import { isSponsored, isUsable } from "../../utils/account-client";
import { payeeDetails } from "../../utils/bank-details";
import {
  attemptKey,
  fiatFor,
  fiatPrefix,
  format,
  formatFiat,
  isDestination,
  offrampCurrency,
  reach,
  usdcFor,
  useOfframpAttempt,
  useOfframpDestination,
  useOfframpHolder,
  useOfframpQuote,
  useRetainedOrder,
  type OfframpAttempt,
  type Payee,
} from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import payoutNote from "../../utils/payout-note";
import queryClient, { type ActivityItem } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { APIError, startOfframp } from "../../utils/server";
import { isStuck } from "../../utils/settled";
import useAccount from "../../utils/use-account";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useConfirmTitle from "../../utils/use-confirm-title";
import useCover from "../../utils/use-cover";
import useDraft from "../../utils/use-draft";
import useNow from "../../utils/use-now";
import useSchedule from "../../utils/use-schedule";
import useSend from "../../utils/use-send";
import useSingleMutation from "../../utils/use-single-mutation";
import exa from "../../utils/wagmi/exa";
import MantecaDisclaimer from "../add-funds/manteca-disclaimer";
import SendPage from "../desktop/send-page";
import AmountDisplay from "../shared/amount-display";
import Avatar from "../shared/avatar";
import Footer from "../shared/footer";
import Header from "../shared/header";
import ReviewHero from "../shared/review-hero";
import SafeView from "../shared/safe-view";
import StatusActions from "../shared/status-actions";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import Warning from "../shared/warning";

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
  const confirmTitle = useConfirmTitle();
  const router = useRouter();
  const back = useBack();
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
  const key = attemptKey(currency, destinationString, fiat);
  const attempt = useOfframpAttempt({ currency, destination: destinationString, fiat, restored });
  const { id } = attempt;
  const stored = attempt.order && { ...attempt.order, amount: BigInt(attempt.order.amount) };
  const retained = useRetainedOrder(attempt.order);
  const [live, setLive] = useState(false);
  const [changed, setChanged] = useState(false);
  const [reviewed, setReviewed] = useState(amountString);
  if (reviewed !== amountString) {
    setReviewed(amountString);
    setLive(false);
    setChanged(false);
  }
  const order = live ? stored : undefined;
  const held = live || !retained ? undefined : { ...retained, amount: BigInt(retained.amount) };
  const sentRef = useRef(false);
  const start = useMutation({
    mutationFn: ({ id: attemptId, amount }: { agreed: bigint; amount: bigint; id: string }) =>
      startOfframp({
        id: attemptId,
        currency: currency ?? "ARS",
        amount: formatUnits(amount, 6),
        to: destinationString,
        userOp: true,
        ...(legalIdString && { recipient: { name: nameString, legalId: legalIdString } }),
      }),
    onMutate: () => {
      sentRef.current = false;
      setLive(false);
      setChanged(false);
      transfer.reset();
    },
    onSuccess: (offramp, { agreed, id: attemptId, amount }) => {
      const ordered = parseAmount(offramp.amount, 6);
      const [planned, ...rest] = offramp.operations ?? [];
      operations.set(
        attemptId,
        planned &&
          rest.length === 0 &&
          planned.chainId === chain.id &&
          planned.amount === offramp.amount &&
          isSponsored(planned.userOp, chain.id) &&
          isUsable(planned.userOp, null)
          ? planned.userOp
          : undefined,
      );
      queryClient.setQueryData<OfframpAttempt>(key, {
        id: attemptId,
        order: {
          amount: String(ordered),
          expireAt: new Date(offramp.expireAt).getTime(),
          nonceKey: offramp.nonceKey,
          price: offramp.price,
          receiver: offramp.receiver,
        },
      });
      const agreedUpon = ordered === amount && parseAmount(offramp.price, 18) * 1000n >= agreed * 995n;
      setLive(agreedUpon);
      setChanged(!agreedUpon);
    },
    onError: (error) => {
      if (error instanceof APIError && error.text === "offramp expired") {
        queryClient.setQueryData<OfframpAttempt>(key, { id: crypto.randomUUID() });
      }
      if (!(error instanceof APIError) || error.code >= 500) reportError(error);
    },
  });

  const { sendCalls, submitted, status } = useSend(chain.id, { key: ["offramp", userAddress, id] });
  const transfer = useSingleMutation({
    mutationFn: async () => {
      if (!submitted && (!order || !userAddress)) throw new Error("offramp not ready");
      if (!submitted && order && order.expireAt - Date.now() < reach) throw new Error("order expired");
      const receipt = await sendCalls(
        submitted || !order || !userAddress
          ? []
          : [
              {
                to: marketUSDCAddress,
                data: encodeFunctionData({
                  abi: marketAbi,
                  functionName: "withdraw",
                  args: [order.amount, order.receiver, userAddress],
                }),
              },
            ],
        order && {
          capabilities: { nonceKey: order.nonceKey, deadline: order.expireAt, operation: operations.get(id) },
        },
      );
      return {
        at: Date.now(),
        hash: receipt?.transactionHash,
        order,
      };
    },
    onSuccess: () => {
      complete();
      operations.delete(id);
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
      queryClient.invalidateQueries({ queryKey: ["activity"] }).catch(reportError);
    },
    onError: (error) => {
      operations.delete(id);
      if (error.message === "order expired") return;
      reportError(error);
    },
  });

  const { reset: resetStart } = start;
  const { reset: resetTransfer } = transfer;
  useEffect(() => {
    if (typedAmount === undefined) return;
    resetStart();
    resetTransfer();
  }, [typedAmount, resetStart, resetTransfer]);

  const expiredOrder = transfer.error?.message === "order expired";
  const lapsed = expiredOrder || (transfer.isError && !submitted && !retained);
  const kept = lapsed ? undefined : (order ?? held);
  const dryAmount = kept?.amount ?? usdc;
  const { available, markets } = useAsset(marketUSDCAddress);
  const insufficient = !!markets && dryAmount > available;
  useEffect(() => {
    if (!order || sentRef.current) return;
    sentRef.current = true;
    transfer.mutate();
  }, [order, transfer]);

  const agreed = kept ?? transfer.data?.order;
  const shownRate = agreed ? parseAmount(agreed.price, 18) : rate;
  const meetsMinimum = !!kept || minimum === undefined || usdc >= minimum;
  const blocked = !holderName || !shownRate || !meetsMinimum || insufficient || !userAddress || (!kept && !!quoteError);
  function confirm() {
    const expired = expiredOrder || (!!attempt.order && !retained);
    const attemptId = expired ? crypto.randomUUID() : id;
    if (attemptId !== id) queryClient.setQueryData<OfframpAttempt>(key, { id: attemptId });
    const agreement = expired ? undefined : (order ?? held);
    start.mutate({
      agreed: (agreement ? parseAmount(agreement.price, 18) : rate) ?? 0n,
      amount: agreement?.amount ?? usdc,
      id: attemptId,
    });
  }
  const failed = !!order && !submitted && transfer.isError;
  const sending =
    start.isPending || (!!order && !failed && !transfer.isError) || transfer.isPending || status.isFetching;
  const accepted = transfer.isSuccess || status.data?.status === "success";
  const { data: activity } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const repeated = activity?.some(
    (item) =>
      item.type === "sent" &&
      item.offramp?.destination === destinationString &&
      item.offramp.amount !== undefined &&
      parseAmount(String(item.offramp.amount)) === fiat &&
      new Date(item.timestamp).toDateString() === new Date().toDateString(),
  );
  const hash = transfer.data?.hash ?? status.data?.receipts?.[0]?.transactionHash;
  const payout = hash && activity?.find((item) => item.type === "sent" && item.transactionHash === hash);
  const payoutStatus = payout?.type === "sent" ? payout.offramp?.status : undefined;
  const paid = payoutStatus === "COMPLETED";
  const returned = payout?.type === "sent" && payoutStatus === "CANCELLED";
  const focused = useIsFocused();
  useCover(focused && (sending || accepted || !!submitted));
  const now = useNow(accepted && !paid && !returned, 5000);
  const late = !!transfer.data && now - transfer.data.at > 120_000;

  const code: string | undefined = start.error instanceof APIError ? start.error.text : undefined;
  if (
    !currency ||
    !isDestination(destinationString, currency) ||
    (fiat <= 0n && !form) ||
    (refused && !order && !held && !submitted)
  )
    return <Redirect href="/send-funds" />;

  function changeAmount() {
    back(() => {
      router.replace({ pathname: "/send-funds/offramp-amount", params: { currency, amount: amountString } });
    });
  }

  const startError = start.isError
    ? code === "offramp pending"
      ? t("This transfer was already sent. You can follow it in your activity.")
      : code === "offramp expired"
        ? t("The quote expired. Confirm again to get a new one.")
        : code === "not owner"
          ? currency === "ARS"
            ? t("The account holder changed. Go back and check who you're sending to.")
            : t("You can only send to an account in your name.")
          : code === "invalid destination"
            ? t("This account can't receive the transfer. Check the details or use another one.")
            : code === "invalid order size"
              ? t("This amount is outside the allowed limits.")
              : code === "no quote"
                ? t("We can't get a quote right now. Nothing was sent.")
                : t("Couldn't start the transfer. Please try again.")
    : failed
      ? expiredOrder
        ? t("The quote expired. Confirm again to get a new one.")
        : isStuck(transfer.error)
          ? t("Your passkey didn't respond. Try again, and if it happens again, restart your iPhone.")
          : t("The transfer wasn't confirmed. Nothing was sent.")
      : changed
        ? t("The quote changed. Review the amount and confirm again.")
        : undefined;

  const settled = payout?.type === "sent" && payout.offramp?.amount !== undefined ? payout.offramp.amount : undefined;
  const locked = agreed && (agreed.amount * parseAmount(agreed.price, 18)) / WAD;
  const receives =
    settled === undefined
      ? locked === undefined || (locked < fiat && fiat - locked < 10_000n)
        ? fiat
        : locked
      : parseAmount(settled.toFixed(2));
  const sum = formatFiat(receives, language, currency);
  const payee = { account: holderAccount, currency, destination: destinationString, legalId: legalIdString ?? "" };
  const details = payeeDetails(payee, t);
  const terms = (
    <View>
      <Term
        label={paid ? t("You paid") : t("You pay")}
        value={shownRate ? `${format(agreed?.amount ?? usdc, language)} USDC` : "—"}
      />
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
              ? payoutNote(t, payout, activity)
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
          <Steps
            steps={[
              { title: t("Confirmed"), state: "done" },
              {
                title: returned ? t("Couldn't pay the bank") : t("Paid to the bank"),
                detail:
                  paid || returned
                    ? undefined
                    : late
                      ? t("It's taking longer than usual. You don't need to do anything.")
                      : t("This can take a few seconds. You can close the app."),
                state: paid ? "done" : returned ? "failed" : "active",
              },
            ]}
          />
        ) : sending ? (
          <Steps
            steps={[
              { title: t("Get your quote"), state: order || submitted ? "done" : "active" },
              {
                title: confirmTitle,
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
      ) : code === "offramp pending" ? (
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
      ) : (
        <Button disabled={blocked} onPress={confirm}>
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
          <Term label={t("Arrives")} value={when ? t("The same day") : t("In seconds")} />
          <Term
            emphasized
            dimmed={empty}
            loading={settling}
            label={t("{{name}} receives", { name: nameString.split(" ")[0] })}
            value={formatFiat(empty ? 0n : receives, language, currency)}
          />
        </View>
        {!kept && !!quoteError && <Warning danger>{t("We can't get a quote right now. Nothing was sent.")}</Warning>}
        {startError && !when ? (
          <Warning danger>{startError}</Warning>
        ) : repeated && !empty && !when && !settling ? (
          <Warning>{t("You already sent this amount today. Check that it isn't a duplicate.")}</Warning>
        ) : (
          <Text footnote className="text-muted">
            {when
              ? t("We'll remind you that day to confirm it with your passkey. It uses the rate at that moment.")
              : t(
                  "The rate is locked when you confirm. If the bank can't be paid, the money goes back to your account.",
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
          back(() => {
            router.replace({ pathname: "/send-funds/destination", params: { currency } });
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pt-7 pb-8">
        <ReviewHero icon={<Avatar name={nameString} currency={currency} size={56} />}>
          <Text subHeadline className="text-center">
            {t("{{name}} receives", { name: nameString })}
          </Text>
          <AmountDisplay
            size={40}
            prefix={`≈ ${fiatPrefix(currency, language)}`}
            value={receives === fiat ? amountString : Number(formatUnits(receives, 6)).toFixed(2)}
          />
        </ReviewHero>
        <BankDetails details={details} />
        <View>
          {terms}
          <Term label={t("Cost")} value={t("Included in the rate")} />
          <Term label={t("Arrives")} value={when ? t("The same day") : t("In seconds")} />
          <WhenTerm when={when} onChange={setWhen} />
        </View>
        <Text footnote className="text-muted">
          {when
            ? t("We'll remind you that day to confirm it with your passkey. It uses the rate at that moment.")
            : t("The rate is locked when you confirm. If the bank can't be paid, the money goes back to your account.")}
        </Text>
        <MantecaDisclaimer brief />
      </ScrollView>
      <Footer fade>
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
        {!when && !!shownRate && meetsMinimum && insufficient && (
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
        {footer}
      </Footer>
    </SafeView>
  );
}

const operations = new Map<string, unknown>();

type ReviewDraft = { amount: string; attempt?: OfframpAttempt; currency: string; destination: string };

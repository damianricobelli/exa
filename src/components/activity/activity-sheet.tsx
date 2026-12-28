import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { titleCase } from "title-case";

import chain, { chains } from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shorten-hex";

import Note from "./note";
import payState from "./pay-state";
import { CircleAlert } from "../../generated/icons/circle-alert";
import runtimeKey from "../../i18n/runtime-key";
import { externalDetails, payeeDetails } from "../../utils/bank-details";
import cn from "../../utils/cn";
import countryName from "../../utils/countries";
import formatDate from "../../utils/format-date";
import formatMoment from "../../utils/format-moment";
import { present } from "../../utils/intercom";
import { useProcessing } from "../../utils/is-processing";
import openBrowser from "../../utils/open-browser";
import overcharge from "../../utils/overcharge";
import payoutDue from "../../utils/payout-due";
import payoutNote from "../../utils/payout-note";
import queryClient, { type ActivityItem } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { listExternalAccounts } from "../../utils/server";
import usd from "../../utils/usd";
import useActivity from "../../utils/use-activity";
import { useChainName } from "../../utils/use-bridges";
import useNow from "../../utils/use-now";
import useRecipients from "../../utils/use-recipients";
import useSender from "../../utils/use-sender";
import LocalCurrencySheet from "../home/local-currency-sheet";
import BankDetails from "../send-funds/bank-details";
import InfoSheet from "../shared/info-sheet";
import Spinner from "../shared/spinner";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

import type { Activity } from "../../utils/server";
import type { CreditActivity, DebitActivity, InstallmentsActivity } from "@exactly/server/api/activity";

export default function ActivitySheet({ fallback }: { fallback?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { activity: id = fallback } = useLocalSearchParams();
  const recipients = useRecipients();
  const [shown, setShown] = useState(id);
  if (id && id !== shown) setShown(id);
  const {
    data: activity,
    isError,
    isFetching,
    refetch,
  } = useActivity({
    enabled: !!id,
    placeholderData: () => queryClient.getQueryData<Activity>(["activity", "card"]),
  });
  const item = activity?.find((entry) => entry.id === shown);
  return (
    <InfoSheet
      open={!!id}
      title={item ? activityTitle(item, t, recipients(item)?.name) : t("Activity")}
      onClose={() => {
        router.setParams({ activity: undefined });
      }}
    >
      {item ? (
        <>
          {(item.type === "card" || item.type === "panda") && <Purchase item={item} />}
          {item.type === "convert" && <Converted item={item} />}
          {item.type === "deposit" && <Arriving item={item} />}
          {item.type === "pay" && <QRPayment item={item} />}
          {item.type === "received" && <Received activity={activity} item={item} />}
          {(item.type === "sent" || item.type === "repay") && <Transfer activity={activity} item={item} />}
          <Note key={item.id} id={item.id} />
          {item.type === "panda" && item.status === "declined" && item.reason === "insufficient funds" && (
            <Button
              className="mt-2"
              onPress={() => {
                router.setParams({ activity: undefined });
                router.navigate("/add-funds");
              }}
            >
              <Button.Label>{t("Add money to your account")}</Button.Label>
            </Button>
          )}
          <Button
            variant="secondary"
            onPress={() => {
              present().catch(reportError);
            }}
          >
            <Button.Label>{t("Get help")}</Button.Label>
          </Button>
        </>
      ) : isFetching ? (
        <View className="h-60 items-center justify-center">
          <Spinner />
        </View>
      ) : (
        <View className="gap-4 pb-2">
          <Text subHeadline className="text-muted">
            {isError ? t("Couldn't load this activity. Please try again.") : t("This activity is no longer available.")}
          </Text>
          <Button
            variant="secondary"
            onPress={() => {
              refetch().catch(reportError);
            }}
          >
            <Button.Label>{t("Try again")}</Button.Label>
          </Button>
        </View>
      )}
    </InfoSheet>
  );
}

function Purchase({ item }: { item: Extract<ActivityItem, { type: "card" | "panda" }> }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [learn, setLearn] = useState(false);
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const declined = item.type === "panda" && item.status === "declined";
  const refund = item.usdAmount < 0;
  const processing = useProcessing(!declined && country === "US" ? item.timestamp : undefined);
  const [operation] = item.type === "panda" ? item.operations : [item];
  const { currency } = item;
  const local = !!currency && !["USD", "USDC"].includes(currency);
  const extra =
    item.usdAmount > 0 && !declined && "markup" in item && item.markup
      ? overcharge(item.usdAmount, item.markup, language)
      : undefined;
  const place = titleCase(
    [item.merchant.city, item.merchant.state, item.merchant.country && countryName(item.merchant.country, language)]
      .filter((field) => field && field !== "null")
      .join(", ")
      .toLowerCase(),
  );
  return (
    <>
      <Hero
        amount={local ? money(Math.abs(item.amount), currency, language) : usd(Math.abs(item.usdAmount), language)}
        tone={declined ? "failed" : undefined}
        note={declined ? t("Declined") : refund ? t("Refund") : processing ? t("Processing...") : undefined}
      />
      {declined && (
        <View className="flex-row gap-2">
          <CircleAlert size={16} className="mt-0.5 text-danger" />
          <Text footnote className="flex-1 text-danger">
            {`${
              item.reason === "insufficient funds"
                ? t("The balance available for the card wasn't enough.")
                : sentence(t(runtimeKey(item.reason ?? "transaction declined")))
            } ${t("Nothing was charged.")}`}
          </Text>
        </View>
      )}
      {extra && (
        <View className="gap-3 rounded-2xl bg-surface p-4">
          <Text subHeadline>
            {extra.exact
              ? t("It was charged in dollars and you paid about {{extra}} extra.", { extra: extra.low })
              : t("It was charged in dollars and you paid {{low}} to {{high}} extra.", {
                  low: extra.low,
                  high: extra.high,
                })}
          </Text>
          <Button
            variant="secondary"
            className="min-h-11 bg-surface-secondary"
            onPress={() => {
              setLearn(true);
            }}
          >
            <Button.Label>{t("How to avoid it")}</Button.Label>
          </Button>
        </View>
      )}
      <View>
        {local && !declined && (
          <Term
            label={refund ? t("You received") : t("You paid")}
            sensitive
            value={usd(Math.abs(item.usdAmount), language)}
          />
        )}
        {local && !refund && item.usdAmount > 0 && (
          <Rate amount={item.amount} currency={currency} usdAmount={item.usdAmount} />
        )}
        <Moment timestamp={item.timestamp} />
        {!!place && <Term label={t("Place")} value={place} />}
        {!declined && !refund && <PaidWith operation={operation} />}
        {!declined && <Term label={t("Card")} value={t("Ends in {{lastFour}}", { lastFour: item.lastFour })} />}
        <Term label={t("Operation number")} copy={item.id} value={shortenHex(item.id)} />
        {!declined && <Receipt chainId={chain.id} hash={operation.transactionHash} />}
      </View>
      <LocalCurrencySheet
        open={learn}
        onClose={() => {
          setLearn(false);
        }}
      />
    </>
  );
}

function sentence(text: string) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1).replace(/\.$/, "")}.`;
}

function PaidWith({ operation }: { operation: CreditActivity | DebitActivity | InstallmentsActivity }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  if (!("borrow" in operation)) return <Term label={t("Payment")} value={t("In full")} />;
  const { borrow } = operation;
  const count = "installments" in borrow ? borrow.installments.length : 1;
  return (
    <>
      <Term
        label={t("Payment")}
        value={t("{{count}} installments of {{amount}}", {
          count,
          amount: usd((operation.usdAmount + borrow.fee) / count, language),
        })}
      />
      <Term
        label={t("Fixed annual rate")}
        value={borrow.rate.toLocaleString(language, {
          style: "percent",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      />
    </>
  );
}

function QRPayment({ item }: { item: Extract<ActivityItem, { type: "pay" }> }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const state = payState(item);
  const [operation] = item.operations;
  const local = item.amount !== undefined && !!item.currency;
  return (
    <>
      <Hero
        amount={
          local && item.amount !== undefined && item.currency
            ? money(item.amount, item.currency, language)
            : usd(item.usdAmount, language)
        }
        tone={state === "failed" || state === "refundFailed" ? "failed" : undefined}
        note={
          {
            completed: undefined,
            failed: t("Payment failed"),
            processing: t("Processing..."),
            refundFailed: t("Refund failed"),
            refunded: t("Refunded to your account"),
            refunding: t("Refunding..."),
          }[state]
        }
      />
      <View>
        {local && <Term label={t("You paid")} sensitive value={usd(item.usdAmount, language)} />}
        {item.rate !== undefined && item.currency && (
          <Term
            label={t("Exchange rate")}
            value={`${usd(1, language, 0)} = ${money(item.rate, item.currency, language)}`}
          />
        )}
        <Moment timestamp={item.timestamp} />
        <Term label={t("Payment")} value={t("QR code")} />
        <Term label={t("Operation number")} copy={item.id} value={shortenHex(item.id)} />
        <Receipt chainId={operation ? Number(operation.id.split(":")[0]) : chain.id} hash={item.transactionHash} />
      </View>
    </>
  );
}

function Received({
  activity,
  item,
}: {
  activity?: ActivityItem[];
  item: Extract<ActivityItem, { type: "received" }>;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { loading, name, sender } = useSender(item, activity);
  return (
    <>
      <Hero amount={usd(item.usdAmount, language)} />
      <View>
        <Token amount={item.amount} currency={item.currency} label={t("You received")} />
        {(loading || sender) && (
          <Term
            label={t("From")}
            loading={loading}
            copy={sender ?? undefined}
            value={name ?? shortenHex(sender ?? "")}
          />
        )}
        <Moment timestamp={item.timestamp} />
        <Term label={t("Network")} value={chain.name} />
        <Receipt chainId={chain.id} hash={item.transactionHash} />
      </View>
    </>
  );
}

function Arriving({ item }: { item: Extract<ActivityItem, { type: "deposit" }> }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { amount, arrivesOn, currency, reason, sender, status, timestamp } = item;
  const back = status === "failed" || status === "returned" || status === "returning";
  return (
    <>
      <Hero
        amount={money(amount, currency, language)}
        note={depositNote(status, t)}
        tone={status === "failed" ? "failed" : undefined}
      />
      {back ? (
        <Text subHeadline className="text-muted">
          {[
            reason === "transfer limit"
              ? t("It's over the limit for a single transfer.")
              : reason === "sender limit"
                ? t("It's over the limit for transfers from this account.")
                : reason === "unmatched"
                  ? t("The details used for the transfer don't match your account.")
                  : t("The deposit couldn't be credited."),
            status === "returned"
              ? t("The money went back to the account it came from.")
              : status === "returning"
                ? t("The money is going back to the account it came from.")
                : t("The money couldn't go back to the account it came from. Contact support to sort it out."),
          ].join(" ")}
        </Text>
      ) : (
        <Steps
          steps={[
            { title: t("Sent from the bank"), state: "done" },
            {
              title: t("We receive the transfer"),
              state: status === "scheduled" ? "active" : "done",
              value:
                status === "scheduled" && arrivesOn
                  ? formatDate(arrivesOn, language, { day: "numeric", month: "long", timeZone: "UTC" })
                  : undefined,
            },
            {
              title: t("It's credited to your account"),
              state: status === "scheduled" ? "todo" : "active",
              detail:
                status === "review"
                  ? t("It's being reviewed first. You may be asked for more information.")
                  : undefined,
            },
          ]}
        />
      )}
      <View>
        {!back && <Term label={t("You'll receive")} value={t("Digital dollars (USDC)")} />}
        {!!sender && <Term label={t("From")} value={sender} />}
        <Moment timestamp={timestamp} />
      </View>
    </>
  );
}

function Transfer({
  activity,
  item,
}: {
  activity?: ActivityItem[];
  item: Extract<ActivityItem, { type: "repay" | "sent" }>;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const payout = item.type === "sent" ? item.offramp : undefined;
  const recipient = useRecipients()(item);
  const returned = payout?.status === "CANCELLED";
  const due =
    payout?.provider === "bridge" && !returned && payout.status !== "COMPLETED"
      ? payoutDue(item.timestamp, payout.rail)
      : undefined;
  const late = useNow(!!due, 60_000) > (due?.limit ?? Infinity);
  const { data: account } = useQuery({
    queryKey: ["ramp", "external-accounts"],
    queryFn: listExternalAccounts,
    enabled: !!recipient?.contact,
    select: (accounts) => accounts.find(({ id }) => id === recipient?.contact),
  });
  return (
    <>
      <Hero
        amount={usd(item.usdAmount, language)}
        note={
          item.type === "sent" && returned
            ? payoutNote(t, item, activity)
            : payout?.status && payout.status !== "COMPLETED"
              ? late
                ? t("It's taking longer than usual")
                : t("On its way to the bank")
              : undefined
        }
      />
      {due && (
        <Steps
          steps={[
            {
              title: t("It left your account"),
              state: "done",
              value: formatDate(item.timestamp, language, { hour: "2-digit", minute: "2-digit", hour12: false }),
            },
            {
              title: t("The bank is processing it"),
              state: "active",
              detail: late
                ? t("The bank still has to confirm it. Don't send it again, we'll let you know when it arrives.")
                : undefined,
            },
            {
              title: recipient ? t("{{name}} receives it", { name: recipient.name }) : t("It arrives at the bank"),
              state: "todo",
              value: late
                ? undefined
                : payout?.rail === "pix"
                  ? t("Instant")
                  : formatDate(due.arrival.getTime(), language, { day: "numeric", month: "long" }),
            },
          ]}
        />
      )}
      <View>
        <Token
          amount={item.amount}
          currency={item.currency}
          label={item.type === "repay" ? t("You paid") : t("You sent")}
        />
        {payout?.amount !== undefined && payout.currency && !returned && (
          <Term
            label={payout.status === "COMPLETED" ? t("They received") : t("They receive")}
            value={money(payout.amount, payout.currency, language)}
          />
        )}
        {recipient?.payee || account ? (
          <>
            <Term label={t("To")} value={recipient?.name ?? ""} />
            <BankDetails
              details={recipient?.payee ? payeeDetails(recipient.payee, t) : account ? externalDetails(account, t) : []}
            />
          </>
        ) : (
          item.type === "sent" && (
            <Term
              label={t("To")}
              copy={payout?.destination ?? item.receiver}
              value={recipient?.name ?? payout?.destination ?? shortenHex(item.receiver)}
            />
          )
        )}
        <Moment timestamp={item.timestamp} />
        <Term label={t("Network")} value={chain.name} />
        <Receipt chainId={chain.id} hash={item.transactionHash} />
      </View>
    </>
  );
}

function Converted({ item }: { item: Extract<ActivityItem, { type: "convert" }> }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const name = useChainName();
  const { chainId, from, timestamp, to, transactionHash, usdAmount } = item;
  return (
    <>
      <Hero amount={usd(usdAmount, language)} />
      <View>
        <Token amount={from.amount} currency={from.symbol} label={t("You paid")} />
        <Token amount={to.amount} currency={to.symbol} label={t("You received")} />
        <Moment timestamp={timestamp} />
        <Term label={t("Network")} value={name(chainId)} />
        <Receipt chainId={chainId} hash={transactionHash} />
      </View>
    </>
  );
}

function Hero({ amount, note, tone }: { amount: string; note?: string; tone?: "failed" }) {
  return (
    <View className="items-center gap-1 pt-2 pb-3">
      <Text
        sensitive
        emphasized
        adjustsFontSizeToFit
        numberOfLines={1}
        className="text-[42px] leading-[48px] web:desktop:text-[2.5rem] web:desktop:leading-[1.1] tracking-[-0.02em] tabular-nums"
      >
        {amount}
      </Text>
      {!!note && (
        <Text subHeadline className={cn("text-center", tone === "failed" ? "text-danger" : "text-muted")}>
          {note}
        </Text>
      )}
    </View>
  );
}

function Moment({ timestamp }: { timestamp: string }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return <Term label={t("Date")} value={formatMoment(timestamp, language)} />;
}

function Rate({ amount, currency, usdAmount }: { amount: number; currency: string; usdAmount: number }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <Term
      label={t("Exchange rate")}
      value={`${usd(1, language, 0)} = ${money(Math.abs(amount / usdAmount), currency, language)}`}
    />
  );
}

function Token({ amount, currency, label }: { amount: number; currency: string; label: string }) {
  const {
    i18n: { language },
  } = useTranslation();
  return (
    <Term
      label={label}
      sensitive
      value={`${amount.toLocaleString(language, { maximumFractionDigits: 8 })} ${currency}`}
    />
  );
}

function Receipt({ chainId, hash }: { chainId: number; hash: string }) {
  const { t } = useTranslation();
  const explorer = (chains.get(chainId) ?? chain).blockExplorers?.default.url;
  return (
    <Term
      label={t("Receipt")}
      value={shortenHex(hash)}
      onPress={
        explorer
          ? () => {
              openBrowser(`${explorer}/tx/${hash}`).catch(reportError);
            }
          : undefined
      }
    />
  );
}

export function activityTitle(item: ActivityItem, t: ReturnType<typeof useTranslation>["t"], recipient?: string) {
  switch (item.type) {
    case "card":
    case "panda":
      return item.merchant.name;
    case "convert":
      return t("{{from}} to {{to}}", { from: item.from.symbol, to: item.to.symbol });
    case "deposit":
      return item.sender ?? t("Deposit", { context: "kind" });
    case "pay":
      return item.merchant?.name ?? t("Payment");
    case "received":
      return t("Received");
    case "repay":
      return t("Debt payment");
    case "sent":
      return recipient ?? t("Sent");
    default:
      return t("Unknown");
  }
}

export function depositNote(
  status: Extract<ActivityItem, { type: "deposit" }>["status"],
  t: ReturnType<typeof useTranslation>["t"],
) {
  switch (status) {
    case "failed":
      return t("Couldn't be returned");
    case "returned":
      return t("Returned", { context: "deposit" });
    case "returning":
      return t("Being returned");
    case "review":
      return t("In review");
    default:
      return t("On its way");
  }
}

export function localAmount(item: ActivityItem, language: string) {
  return (item.type === "card" || item.type === "panda" || item.type === "pay") &&
    item.amount !== undefined &&
    item.currency &&
    !["USD", "USDC"].includes(item.currency)
    ? money(Math.abs(item.amount), item.currency, language)
    : undefined;
}

export function money(value: number, currency: string, language: string) {
  return value.toLocaleString(language, {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

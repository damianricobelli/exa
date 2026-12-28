import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";
import { safeParse } from "valibot";
import { encodeFunctionData, formatUnits, isAddressEqual } from "viem";

import chain, { marketUSDCAddress, proposalManagerAddress } from "@exactly/common/generated/chain";
import ProposalType, { decodeWithdraw } from "@exactly/common/proposal-type";
import { Address } from "@exactly/common/validation";
import { WAD } from "@exactly/lib";

import BankDetails from "./bank-details";
import ReferenceSheet, { referenceError } from "./reference-sheet";
import Retry from "./retry";
import WhenTerm from "./when-term";
import { externalDetails } from "../../utils/bank-details";
import { bridgeRails, bridgeTime } from "../../utils/currencies";
import decodeProposal from "../../utils/decode-proposal";
import { fiatPrefix, format, formatFiat, sentOfframpsKey, type SentOfframp } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import payoutDue from "../../utils/payout-due";
import { payoutMoney } from "../../utils/payout-note";
import queryClient, { type ActivityItem } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import sameName from "../../utils/same-name";
import { APIError, listExternalAccounts, prepareTransfer } from "../../utils/server";
import { isStuck } from "../../utils/settled";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/use-account";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useConfirmTitle from "../../utils/use-confirm-title";
import useCover from "../../utils/use-cover";
import useNow from "../../utils/use-now";
import useSchedule from "../../utils/use-schedule";
import useSend from "../../utils/use-send";
import useSimulateProposal from "../../utils/use-simulate-proposal";
import useSingleMutation from "../../utils/use-single-mutation";
import exa from "../../utils/wagmi/exa";
import withdrawQuoteOptions, { isBridgeCurrency, minimumWithdraw } from "../../utils/withdraw-quote-options";
import SendPage from "../desktop/send-page";
import AmountDisplay from "../shared/amount-display";
import Avatar from "../shared/avatar";
import Footer from "../shared/footer";
import Header from "../shared/header";
import PendingNotice from "../shared/pending-notice";
import ReviewHero from "../shared/review-hero";
import SafeView from "../shared/safe-view";
import SelectSheet from "../shared/select-sheet";
import StatusActions from "../shared/status-actions";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TransferSteps from "../shared/transfer-steps";
import Warning from "../shared/warning";

export default function Review({
  amount: typedAmount,
  blocked = false,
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
  const {
    currency: currencyParameter,
    provider,
    contactId,
    amount: amountParameter,
    transferId,
  } = useLocalSearchParams();
  const variant = typeof transferId === "string" ? transferId : undefined;
  const currency = isBridgeCurrency(currencyParameter) ? currencyParameter : undefined;
  const contact = typeof contactId === "string" ? contactId : "";
  const amount = typedAmount ?? (typeof amountParameter === "string" ? amountParameter : "");
  const fiat = parseAmount(amount);
  const [referring, setReferring] = useState<{ rail?: "ach" | "wire" }>();
  const [choosing, setChoosing] = useState(false);
  const { complete, editing, save, saving, setWhen, when } = useSchedule();

  const { data: recipients } = useQuery({ queryKey: ["ramp", "external-accounts"], queryFn: listExternalAccounts });
  const recipient = recipients?.find(({ id }) => id === contact);
  const {
    data: quote,
    error: quoteError,
    isRefetching: isRefetchingQuote,
    refetch: refetchQuote,
  } = useQuery(withdrawQuoteOptions(currency, contact, variant));
  const rate = quote?.quote?.buy ? parseAmount(quote.quote.buy, 18) : undefined;
  const usdc = rate ? (fiat * WAD + rate - 1n) / rate : undefined;
  const deposit = quote?.depositInfo[0];
  const address = deposit && "address" in deposit ? safeParse(Address, deposit.address) : undefined;
  const receiver = address?.success ? address.output : undefined;
  const reference = deposit && "reference" in deposit ? deposit.reference : undefined;
  const rail = deposit && "rail" in deposit ? deposit.rail : undefined;
  const missing = quoteError instanceof APIError && quoteError.text === "transfer not found";

  const { address: account } = useAccount({ config: exa });
  const { available, markets } = useAsset(marketUSDCAddress);
  const insufficient = !!markets && usdc !== undefined && usdc > available;
  const {
    request,
    error: simulationError,
    queued,
    refetch: refetchSimulation,
  } = useSimulateProposal({
    account,
    chainId: chain.id,
    amount: usdc,
    market: marketUSDCAddress,
    proposalType: ProposalType.Withdraw,
    receiver,
    enabled: !!account && !!receiver && !!usdc && !insufficient,
  });

  const { sendCalls, submitted, status, queryKey } = useSend(chain.id, {
    key: ["withdraw", account, currency ?? "", contact, String(fiat), ...(variant ? [variant] : [])],
  });
  const transfer = useSingleMutation({
    mutationFn: async () => {
      if (!submitted && !request) throw new Error("propose not ready");
      const receipt = await sendCalls(
        submitted || !request ? [] : [{ to: request.address, data: encodeFunctionData(request) }],
      );
      return receipt && account ? decodeProposal(receipt, account, proposalManagerAddress) : undefined;
    },
    onSuccess: () => {
      complete();
      if (account && receiver && recipient) {
        queryClient.setQueryData<SentOfframp[]>(sentOfframpsKey(account), (sent) =>
          [
            {
              address: receiver,
              amount: formatUnits(fiat, 6),
              contact,
              currency: String(currency),
              name: recipient.verifiedName ?? recipient.ownerName,
            },
            ...(sent ?? []),
          ].slice(0, 20),
        );
      }
      queryClient.invalidateQueries({ queryKey: ["activity"] }).catch(reportError);
    },
    onError: (error) => {
      const { authKnown } = reportError(error);
      if (isStuck(error) || queryClient.getQueryData(queryKey)) return;
      if (authKnown) {
        reset();
        return;
      }
      toast.error(t("We couldn't make the transfer. Check your activity before trying again."));
    },
  });

  const prepare = useMutation({
    mutationFn: (change: { rail?: "ach" | "wire"; reference: string }) => {
      if (!currency) throw new Error("no currency");
      const text = change.reference || undefined;
      return prepareTransfer(
        contact,
        currency === "USD" ? { currency, rail: change.rail ?? "ach", reference: text } : { currency, reference: text },
      );
    },
    onSuccess: ({ depositInfo, transferId: id }) => {
      queryClient.setQueryData(withdrawQuoteOptions(currency, contact, id).queryKey, {
        quote: quote?.quote,
        depositInfo,
      });
      router.setParams({ transferId: id });
      setReferring(undefined);
    },
    onError: (error) => {
      reportError(error);
    },
    meta: { toast: () => [t("We couldn't change the transfer details. Please try again.")] },
  });
  const { reset } = transfer;
  useEffect(() => {
    if (typedAmount !== undefined) reset();
  }, [typedAmount, reset]);

  const sending = transfer.isPending || status.isFetching;
  const accepted = transfer.isSuccess || status.data?.status === "success";
  const focused = useIsFocused();
  useCover(focused && (sending || accepted || !!submitted));
  const requested = transfer.data;
  const target = requested && decodeWithdraw(requested.data);
  const { data: activity } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const payout =
    requested &&
    target &&
    activity?.find(
      (item): item is Extract<ActivityItem, { type: "sent" }> =>
        item.type === "sent" &&
        isAddressEqual(item.receiver, target) &&
        Date.parse(item.timestamp) >= Number(requested.unlock) * 1000,
    );
  const left = !!payout;
  const paid = payout?.offramp?.status === "COMPLETED";
  const returned = payout?.offramp?.status === "CANCELLED";
  const now = useNow(left && !paid && !returned, 60_000);
  const late = left && !paid && !returned && now > payoutDue(payout.timestamp, payout.offramp?.rail).limit;

  if (!currency || !contact || (fiat <= 0n && !form) || provider !== "bridge") return <Redirect href="/send-funds" />;

  const name = recipient?.verifiedName ?? recipient?.ownerName ?? "";
  const sum = formatFiat(fiat, language, currency);
  const arrival = t(bridgeTime(currency, rail));
  const repeated =
    !!receiver &&
    usdc !== undefined &&
    !!activity?.some(
      (item) =>
        item.type === "sent" &&
        isAddressEqual(item.receiver, receiver) &&
        parseAmount(String(item.amount)) === usdc &&
        new Date(item.timestamp).toDateString() === new Date().toDateString(),
    );
  const details = <BankDetails details={recipient ? externalDetails(recipient, t) : []} />;
  const options = (
    <>
      {!!deposit && (
        <Term
          label={t("Reference")}
          value={reference ?? t("Add")}
          onPress={() => {
            setReferring({ rail });
          }}
        />
      )}
      <WhenTerm when={when} onChange={setWhen} />
      {!!form && details}
    </>
  );
  const empty = fiat <= 0n || blocked;
  const terms = (
    <View>
      <Term
        label={t("You pay")}
        dimmed={empty}
        loading={settling || (usdc === undefined && !quoteError)}
        value={`${format(empty ? 0n : (usdc ?? 0n), language)} USDC`}
      />
      {!!form && <Term label={t("Conversion")} value={t("Not needed")} />}
      {currency !== "USD" && (
        <Term
          label={t("Exchange rate")}
          loading={!rate && !quoteError}
          value={rate ? `1 USDC = ${formatFiat(rate, language, currency, 18)}` : "—"}
        />
      )}
      <Term label={t("Cost")} value={t("Free")} />
      {rail && (
        <Term
          label={t("Transfer type")}
          loading={prepare.isPending}
          value={bridgeRails[rail].label}
          onPress={() => {
            setChoosing(true);
          }}
        />
      )}
      <Term
        label={t("Arrives")}
        value={
          when
            ? currency === "BRL"
              ? t("The same day")
              : t("{{time}} later", { time: arrival.toLowerCase() })
            : arrival
        }
      />
      {form ? (
        <Term
          emphasized
          dimmed={empty}
          loading={settling}
          label={t("{{name}} receives", { name: name.split(" ")[0] })}
          value={empty ? formatFiat(0n, language, currency) : sum}
        />
      ) : (
        options
      )}
    </View>
  );

  if (sending || accepted || submitted) {
    return (
      <StatusView
        state={paid ? "done" : returned ? "failed" : "active"}
        title={
          paid
            ? t("Sent")
            : returned
              ? t("The bank returned it")
              : late
                ? t("It's taking longer than usual")
                : left
                  ? t("On its way to the bank")
                  : t("Sending")
        }
        note={
          paid
            ? t("{{name}} received {{amount}}", { name, amount: sum })
            : returned
              ? `${t("{{name}} didn't receive {{amount}}.", { name, amount: sum })} ${payoutMoney(t, payout, activity)}`
              : late
                ? t(
                    "It already left your account and the bank still has to confirm it. Don't send it again, we'll let you know when it arrives.",
                  )
                : left
                  ? t("It already left your account. {{name}} receives {{amount}}: {{time}}.", {
                      name,
                      amount: sum,
                      time: arrival,
                    })
                  : t("{{name}} receives {{amount}}", { name, amount: sum })
        }
        onClose={() => {
          router.dismissTo("/(main)/(tabs)");
        }}
        footer={
          accepted && (
            <StatusActions
              support={late || returned}
              onClose={() => {
                router.dismissTo("/(main)/(tabs)");
              }}
            />
          )
        }
      >
        {paid || returned ? undefined : accepted ? (
          <TransferSteps
            hold={left ? "done" : "active"}
            unlock={requested?.unlock}
            delivery={{ title: t("Paid by the bank"), detail: arrival, state: left ? "active" : "todo" }}
          />
        ) : sending ? (
          <Steps
            steps={[
              { title: confirmTitle, state: submitted ? "done" : "active" },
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
        {accepted && details}
      </StatusView>
    );
  }

  const low = usdc !== undefined && usdc < minimumWithdraw;
  const unnamed = (currency === "BRL" || currency === "MXN") && !!recipient && !recipient.verifiedName;
  const problem = missing
    ? t(
        "The transfer details saved for this contact aren't available. To send to them, delete the contact and add their account details again.",
      )
    : recipient?.addressValid === false
      ? t("This contact needs review before you can send.")
      : transfer.isError
        ? isStuck(transfer.error)
          ? t("Your passkey didn't respond. Try again, and if it happens again, restart your iPhone.")
          : t("The transfer didn't go through. Your money is still in your account.")
        : simulationError && !queued && !when
          ? t("Couldn't start the transfer. Please try again.")
          : undefined;

  function changeAmount() {
    back(() => {
      router.replace({
        pathname: "/send-funds/send-amount",
        params: { currency, provider, contactId, amount, transferId: variant },
      });
    });
  }

  const footer = (
    <>
      {!!simulationError && queued && !when && (
        <View className="gap-2">
          <Text footnote role="status" className="text-muted">
            {t("You can send this as soon as your previous operation finishes.")}
          </Text>
          <PendingNotice />
        </View>
      )}
      {when ? (
        <Button
          disabled={!recipient || recipient.addressValid === false || missing || low}
          loading={saving}
          onPress={() => {
            const total = formatUnits(fiat, 6);
            save({
              amount: total,
              currency,
              kind: "bank",
              params: { amount: total, contactId: contact, currency, provider, transferId: variant },
              recipient: name,
            });
          }}
        >
          <Button.Label>{editing ? t("Save changes") : t("Schedule transfer")}</Button.Label>
        </Button>
      ) : quoteError && !missing ? (
        <Button
          loading={isRefetchingQuote}
          onPress={() => {
            refetchQuote().catch(reportError);
          }}
        >
          <Button.Label>{t("Get a new quote")}</Button.Label>
        </Button>
      ) : (
        <Button
          disabled={
            !recipient ||
            recipient.addressValid === false ||
            missing ||
            insufficient ||
            low ||
            (!request && (!simulationError || queued))
          }
          onPress={() => {
            if (request) transfer.mutate();
            else refetchSimulation().catch(reportError);
          }}
        >
          <Button.Label>
            {request || !simulationError ? t("Send {{amount}}", { amount: sum }) : t("Try again")}
          </Button.Label>
        </Button>
      )}
    </>
  );
  const warnings = (
    <>
      {quoteError && !missing && <Warning danger>{t("We can't get a quote right now. Nothing was sent.")}</Warning>}
      {!!recipient?.verifiedName && !sameName(recipient.verifiedName, recipient.ownerName) && (
        <Warning>
          {t("The bank says this account belongs to {{name}}. You saved it as {{saved}}.", {
            name: recipient.verifiedName,
            saved: recipient.ownerName,
          })}
        </Warning>
      )}
      {unnamed && (
        <Warning>{t("The bank didn't confirm the holder's name. Check the details before you send.")}</Warning>
      )}
      {repeated && !when && (
        <Warning>{t("You already sent this amount today. Check that it isn't a duplicate.")}</Warning>
      )}
      {problem && <Warning danger>{problem}</Warning>}
    </>
  );
  const sheets = (
    <>
      <ReferenceSheet
        currency={currency}
        open={!!referring}
        rail={referring?.rail}
        reference={reference}
        saving={prepare.isPending}
        onClose={() => {
          setReferring(undefined);
        }}
        onSave={(text) => {
          prepare.mutate({ rail: referring?.rail, reference: text });
        }}
      />
      {rail && (
        <SelectSheet
          open={choosing}
          title={t("Transfer type")}
          options={(["ach", "wire"] as const).map((value) => ({
            detail: t(bridgeRails[value].time),
            label: bridgeRails[value].label,
            value,
          }))}
          value={rail}
          onChange={(value) => {
            const next = value === "wire" ? "wire" : "ach";
            if (next === rail) return;
            const text = reference ?? "";
            if ((text || next === "wire") && referenceError(text, currency, next)) setReferring({ rail: next });
            else prepare.mutate({ rail: next, reference: text });
          }}
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
    </>
  );
  if (form) {
    return (
      <>
        <SendPage
          form={form}
          options={options}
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
          {terms}
          {!empty && !settling && warnings}
        </SendPage>
        {sheets}
      </>
    );
  }

  return (
    <SafeView className="size-full bg-background">
      <Header title={t("Review your transfer")} onBack={changeAmount} />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pt-7 pb-8">
        <ReviewHero icon={<Avatar name={name} currency={currency} size={56} />}>
          <Text subHeadline className="text-center">
            {t("{{name}} receives", { name })}
          </Text>
          <AmountDisplay size={40} prefix={fiatPrefix(currency, language)} value={amount} />
        </ReviewHero>
        {details}
        {terms}
        {((insufficient && !when) || low) && (
          <Retry
            message={low ? t("This amount is below the minimum.") : t("You don't have enough USDC for this amount.")}
            action={t("Change amount")}
            onRetry={changeAmount}
          />
        )}
        {warnings}
      </ScrollView>
      <Footer fade>{footer}</Footer>
      {sheets}
    </SafeView>
  );
}

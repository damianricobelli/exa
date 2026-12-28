import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { useQueries } from "@tanstack/react-query";
import { parse } from "valibot";
import { encodeAbiParameters, encodeFunctionData, formatUnits, type Address, type Hex } from "viem";
import { useBytecode, useSendCalls } from "wagmi";

import chain from "@exactly/common/generated/chain";
import { exaPluginAbi, upgradeableModularAccountAbi } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/proposal-type";
import shortenHex from "@exactly/common/shorten-hex";
import { MATURITY_INTERVAL } from "@exactly/lib";

import ReceiverSheet from "./receiver-sheet";
import { decodeProposals } from "../../utils/decode-proposal";
import executionOptions from "../../utils/execution-options";
import formatDate from "../../utils/format-date";
import Loan from "../../utils/loan";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useConfirmTitle from "../../utils/use-confirm-title";
import useCover from "../../utils/use-cover";
import useLoan from "../../utils/use-loan";
import useMarkets from "../../utils/use-markets";
import useProposalManager from "../../utils/use-proposal-manager";
import useSingleMutation from "../../utils/use-single-mutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/wait-for-calls";
import SendPage from "../desktop/send-page";
import AssetLogo from "../shared/asset-logo";
import Footer from "../shared/footer";
import Header from "../shared/header";
import PaymentScheduleSheet from "../shared/payment-schedule-sheet";
import ReviewHero from "../shared/review-hero";
import SafeView from "../shared/safe-view";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TransferSteps from "../shared/transfer-steps";

export default function Review({
  acknowledgement,
  blocked = false,
  form,
  onMaturity,
  options,
  params,
}: {
  acknowledgement?: React.ReactNode;
  blocked?: boolean;
  form?: React.ReactNode;
  onMaturity?: () => void;
  options?: React.ReactNode;
  params?: { amount: bigint; installments: number; maturity: bigint };
}) {
  const router = useRouter();
  const back = useBack();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const confirmTitle = useConfirmTitle();
  const { address } = useAccount();
  const [chosenReceiver, setChosenReceiver] = useState<Address>();
  const receiver = chosenReceiver ?? address;
  const [receiverShown, setReceiverShown] = useState(false);
  const [paymentScheduleShown, setPaymentScheduleShown] = useState(false);
  const {
    amount,
    installments: count,
    maturity,
    market,
  } = {
    ...parse(Loan, useLocalSearchParams()),
    ...params,
  };
  const { market: assetMarket, markets, firstMaturity, borrowAvailable, maxInstallments } = useAsset(market);
  const { isFetching: isMarketsFetching, isFetchedAfterMount: isMarketsFetchedAfterMount } = useMarkets({
    refetchInterval: 20_000,
  });

  const symbol = assetMarket?.symbol.slice(3) === "WETH" ? "ETH" : (assetMarket?.symbol.slice(3) ?? "USDC");
  const singleInstallment = count === 1;

  const { data: bytecode, isLoading: isBytecodeLoading } = useBytecode({
    address,
    chainId: chain.id,
    query: { enabled: !!address },
  });

  const {
    borrow,
    installment,
    pending: isTermsPending,
    rate,
    split,
    total,
    unavailable,
  } = useLoan({
    amount: amount === undefined || amount === 0n ? 100n * 10n ** BigInt(assetMarket?.decimals ?? 6) : amount,
    installments: count ?? 1,
    market,
    maturity: maturity ?? 0n,
    refetchInterval: 20_000,
  });

  const proposalManager = useProposalManager(chain.id);
  const { mutateAsync: mutateSendCalls } = useSendCalls();
  const {
    data: proposals = none,
    mutateAsync: propose,
    isPending: isProposingBorrowInstallments,
    isSuccess: isProposingBorrowInstallmentsSuccess,
    error: proposeBorrowInstallmentsError,
    reset: resetProposal,
  } = useSingleMutation({
    async mutationFn() {
      if (!address) throw new Error("no account");
      if (!market) throw new Error("no market");
      if (!receiver) throw new Error("no receiver");
      if (!singleInstallment && !split) throw new Error("no installment data");
      const calls: { data: Hex; to: Address }[] = [];
      for (let index = 0; index < (count ?? 0); index++) {
        const borrowAmount = singleInstallment ? amount : split?.amounts[index];
        const borrowMaturity = BigInt(Number(maturity) + index * MATURITY_INTERVAL);
        const repayAmount = singleInstallment ? borrow?.assets : split?.installments[index];
        if (!borrowAmount || !repayAmount) throw new Error("no installment amount");
        const data = encodeFunctionData({
          functionName: "propose",
          abi: [...upgradeableModularAccountAbi, ...exaPluginAbi],
          args: [
            market,
            borrowAmount,
            ProposalType.BorrowAtMaturity,
            encodeAbiParameters(
              [
                { name: "maturity", internalType: "uint256", type: "uint256" },
                { name: "maxAssets", internalType: "uint256", type: "uint256" },
                { name: "receiver", internalType: "address", type: "address" },
              ],
              [borrowMaturity, repayAmount + (repayAmount - borrowAmount + 1n) / 2n, receiver],
            ),
          ],
        });
        calls.push({ to: address, data });
      }
      const { id } = await mutateSendCalls({
        chainId: chain.id,
        calls,
      });
      const { receipts, status } = await waitForCalls(exa, id);
      if (status === "failure") throw new Error("failed to submit borrow proposal");
      return receipts ? decodeProposals(receipts, address, proposalManager ?? undefined) : [];
    },
    onError(error) {
      if (reportError(error).authKnown) resetProposal();
    },
  });

  const executions = useQueries({
    queries: proposals.map(({ nonce, proposalManager: manager, since }) =>
      executionOptions(chain.id, address, manager, nonce, since),
    ),
    combine: outcome,
  });

  const pending = (isMarketsFetching && !isMarketsFetchedAfterMount) || isBytecodeLoading || isTermsPending;
  const processing = isProposingBorrowInstallments;
  const success = isProposingBorrowInstallmentsSuccess;
  const error = !!proposeBorrowInstallmentsError || executions === "failed";
  const done = executions === "done";
  const disabled = pending || unavailable || !address || !receiver || !assetMarket || !bytecode;

  function money(value: bigint | undefined) {
    if (value === undefined) return "—";
    const units = Number(formatUnits(value, assetMarket?.decimals ?? 6));
    return symbol === "USDC"
      ? usd(units, language)
      : `${units.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
  }
  function due(timestamp: number) {
    return formatDate(timestamp * 1000, language, { month: "long", day: "numeric" });
  }
  const late = assetMarket
    ? (Number(assetMarket.penaltyRate * 86_400n) / 1e18).toLocaleString(language, {
        style: "percent",
        maximumFractionDigits: 2,
      })
    : "—";

  const focused = useIsFocused();
  useCover(focused && (processing || success || error));

  const conditions =
    count === 1
      ? t("Paying late adds {{rate}} per day.", { rate: late })
      : t("One installment is due every 28 days. Paying late adds {{rate}} per day.", { rate: late });
  const collateral = t(
    "Your assets are the collateral. If they lose a lot of value, part of them can be sold to cover the debt.",
  );
  const fixedRate =
    rate?.toLocaleString(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "—";
  const receiverSheet = (
    <ReceiverSheet
      open={receiverShown}
      receiver={receiver === address ? undefined : receiver}
      onChange={setChosenReceiver}
      onClose={() => {
        setReceiverShown(false);
      }}
    />
  );
  if (form && market && count && maturity && !processing && !error && !success)
    return (
      <>
        <SendPage
          title={t("Loan")}
          topic="loan"
          form={form}
          options={options}
          footer={
            <>
              {acknowledgement}
              <Button
                loading={!!amount && !blocked && pending}
                disabled={!amount || blocked || disabled}
                onPress={() => {
                  propose(undefined, {}).catch(reportError);
                }}
              >
                <Button.Label>
                  {amount ? t("Borrow {{amount}}", { amount: money(amount) }) : t("Request loan")}
                </Button.Label>
              </Button>
            </>
          }
        >
          <View>
            <Term
              label={t("You repay")}
              loading={!!amount && pending}
              value={
                amount
                  ? t("{{count}} installments of {{amount}}", {
                      count,
                      amount: money(singleInstallment ? total : installment),
                    })
                  : t("{{count}} installments", { count })
              }
            />
            <Term label={t("Fixed annual rate")} loading={pending} value={fixedRate} />
            <Term
              label={singleInstallment ? t("Due") : t("First installment")}
              value={due(Number(maturity))}
              onPress={onMaturity}
            />
            {!singleInstallment && (
              <Term label={t("Last installment")} value={due(Number(maturity) + (count - 1) * MATURITY_INTERVAL)} />
            )}
            <Term
              label={t("Receive in")}
              value={receiver === address ? t("Your Exa account") : shortenHex(receiver ?? "", 6, 8)}
              onPress={() => {
                setReceiverShown(true);
              }}
            />
            <Term
              emphasized
              dimmed={!amount}
              label={t("Total")}
              loading={!!amount && pending}
              value={money(amount ? total : 0n)}
            />
          </View>
          <Text footnote className="text-muted">
            {acknowledgement ? conditions : `${conditions} ${collateral}`}
          </Text>
        </SendPage>
        {receiverSheet}
      </>
    );
  if (!market || !amount || !count || !maturity || (markets && !assetMarket)) return <Redirect href="/loan" />;
  if (!processing && !error && !success) {
    const maturityIndex = (Number(maturity) - firstMaturity) / MATURITY_INTERVAL;
    if (markets && (maturityIndex < 0 || maturityIndex + count > maxInstallments))
      return (
        <Redirect
          href={{ pathname: "/loan/amount", params: { market, amount: String(amount), installments: String(count) } }}
        />
      );
    if (markets && amount > borrowAvailable)
      return <Redirect href={{ pathname: "/loan/amount", params: { market, amount: String(amount) } }} />;
    return (
      <SafeView className="size-full bg-background">
        <Header
          title={t("Review loan")}
          onBack={() => {
            back(() => {
              router.replace({
                pathname: "/loan/amount",
                params: { market, amount: String(amount), installments: String(count), maturity: String(maturity) },
              });
            });
          }}
        />
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-4 px-5 pt-7 pb-8"
          showsVerticalScrollIndicator={false}
        >
          <ReviewHero icon={<AssetLogo symbol={symbol} width={56} height={56} />}>
            <Text subHeadline>{receiver === address ? t("You receive") : t("You send")}</Text>
            <Text emphasized className="tabular-nums" style={{ fontSize: 40, lineHeight: 46, letterSpacing: -0.8 }}>
              {money(amount)}
            </Text>
          </ReviewHero>
          <View>
            <Term
              label={t("You repay")}
              loading={pending}
              value={t("{{count}} installments of {{amount}}", {
                count,
                amount: money(singleInstallment ? total : installment),
              })}
              onPress={
                singleInstallment
                  ? undefined
                  : () => {
                      setPaymentScheduleShown(true);
                    }
              }
            />
            <Term label={t("Total")} value={money(total)} loading={pending} />
            <Term label={t("Fixed annual rate")} loading={pending} value={fixedRate} />
            <Term label={singleInstallment ? t("Due") : t("First installment")} value={due(Number(maturity))} />
            {!singleInstallment && (
              <Term label={t("Last installment")} value={due(Number(maturity) + (count - 1) * MATURITY_INTERVAL)} />
            )}
            <Term
              label={t("Receive in")}
              value={receiver === address ? t("Your Exa account") : shortenHex(receiver ?? "", 6, 8)}
              onPress={() => {
                setReceiverShown(true);
              }}
            />
          </View>
          <Text footnote className="text-muted">
            {conditions}
          </Text>
          <Text footnote className="text-muted">
            {collateral}
          </Text>
          {unavailable && !pending && (
            <Text role="alert" footnote className="text-center text-danger">
              {t("These terms aren't available right now. Try again in a moment.")}
            </Text>
          )}
        </ScrollView>
        <Footer fade>
          <Button
            loading={pending}
            disabled={disabled}
            onPress={() => {
              propose(undefined, {}).catch(reportError);
            }}
          >
            <Button.Label>{t("Borrow {{amount}}", { amount: money(amount) })}</Button.Label>
          </Button>
        </Footer>
        {receiverSheet}
        {singleInstallment ? null : (
          <PaymentScheduleSheet
            installmentsAmount={installment ?? 0n}
            open={paymentScheduleShown}
            onClose={() => {
              setPaymentScheduleShown(false);
            }}
          />
        )}
      </SafeView>
    );
  }
  function home() {
    router.dismissTo("/(main)/(tabs)");
  }
  return (
    <StatusView
      state={error ? "failed" : done ? "done" : "active"}
      title={
        error
          ? success
            ? t("The loan didn't go through")
            : t("The loan wasn't requested")
          : done
            ? t("You got your loan")
            : t("Requesting your loan")
      }
      note={
        error
          ? success
            ? t("See what happened in your activity.")
            : t("Nothing was borrowed.")
          : done
            ? t("{{amount}} in the account you chose", { amount: money(amount) })
            : receiver === address
              ? t("You receive {{amount}}", { amount: money(amount) })
              : t("{{name}} receives {{amount}}", { name: shortenHex(receiver ?? "", 6, 8), amount: money(amount) })
      }
      onClose={() => {
        if (error && form) resetProposal();
        else if (error) back(home);
        else home();
      }}
      footer={
        !processing && (
          <Button
            onPress={() => {
              if (done) home();
              else if (success && !error) router.navigate("/pending-proposals");
              else if (form) resetProposal();
              else back(home);
            }}
          >
            <Button.Label>{done ? t("Done") : success && !error ? t("Follow the loan") : t("Try again")}</Button.Label>
          </Button>
        )
      }
    >
      {success && !error && !done && (
        <TransferSteps
          hold="active"
          note={t("You can close the app. The loan keeps going.")}
          unlock={proposals.at(-1)?.unlock}
          delivery={{ state: "todo", title: t("{{symbol}} in the account you chose", { symbol }) }}
        />
      )}
      {!success && !error && (
        <Steps
          steps={[
            { state: "active", title: confirmTitle },
            { state: "todo", title: t("Exa's required wait") },
            { state: "todo", title: t("{{symbol}} in the account you chose", { symbol }) },
          ]}
        />
      )}
    </StatusView>
  );
}

const none: ReturnType<typeof decodeProposals> = [];

function outcome(results: { data?: null | { executed: boolean } }[]) {
  if (results.some(({ data }) => data?.executed === false)) return "failed";
  return results.length > 0 && results.every(({ data }) => data?.executed) ? "done" : "waiting";
}

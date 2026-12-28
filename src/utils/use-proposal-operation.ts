import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import ProposalType, {
  decodeCrossRepayAtMaturity,
  decodeRepayAtMaturity,
  decodeRollDebt,
  decodeSwap,
  decodeWithdraw,
} from "@exactly/common/proposal-type";
import shortenHex from "@exactly/common/shorten-hex";

import formatDate from "./format-date";
import { lifiTokensOptions } from "./lifi";
import usd from "./usd";
import useAsset from "./use-asset";
import useNow from "./use-now";
import useProposalPayee from "./use-proposal-payee";
import waitOf from "./wait-of";
import { ArrowUpRight } from "../generated/icons/arrow-up-right";
import { CalendarCheck } from "../generated/icons/calendar-check";
import { HandCoins } from "../generated/icons/hand-coins";
import { Repeat } from "../generated/icons/repeat";

import type usePendingOperations from "./use-pending-operations";
import type icon from "../components/shared/icon";
import type Steps from "../components/shared/steps";

export default function useProposalOperation({
  chainId,
  proposal,
  unlock,
}: ReturnType<typeof usePendingOperations>["proposals"]["data"][number]): Operation {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { market } = useAsset(proposal.market, chainId);
  const payee = useProposalPayee(proposal);
  const wait = waitOf(unlock, useNow(true), t);
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const type = proposal.proposalType as ProposalType;
  const { data: tokens } = useQuery({ ...lifiTokensOptions, enabled: type === ProposalType.Swap });
  const assets =
    type === ProposalType.Redeem && market && market.totalFloatingDepositShares > 0n
      ? (proposal.amount * market.totalFloatingDepositAssets) / market.totalFloatingDepositShares
      : type === ProposalType.RepayAtMaturity || type === ProposalType.CrossRepayAtMaturity
        ? (proposal.amount * REPAY_SLIPPAGE) / (REPAY_SLIPPAGE + 1n)
        : proposal.amount;
  const token = market?.symbol.slice(3).replace("WETH", "ETH");
  const units = market ? Number(formatUnits(assets, market.decimals)) : 0;
  const worth = market ? Number(formatUnits((assets * market.usdPrice) / 10n ** BigInt(market.decimals), 18)) : 0;
  const amount = hidden
    ? "•••"
    : (payee?.amount ??
      (token === "USDC"
        ? usd(units, language)
        : market
          ? `${units.toLocaleString(language, { maximumFractionDigits: 6 })} ${token}`
          : ""));
  const maturity = (seconds: bigint) => formatDate(Number(seconds) * 1000, language, { month: "long", day: "numeric" });
  const { action, icon, outcome, subject } = ((): Pick<Operation, "action" | "icon" | "subject"> & {
    outcome: string;
  } => {
    switch (type) {
      case ProposalType.Redeem:
      case ProposalType.Withdraw: {
        const name = payee?.name ?? shortenHex(decodeWithdraw(proposal.data), 4, 4);
        return {
          action: t("Sending {{amount}}", { amount }),
          icon: ArrowUpRight,
          outcome: t("{{name}} receives {{amount}}", { name, amount }),
          subject: name,
        };
      }
      case ProposalType.BorrowAtMaturity:
        return {
          action: t("Borrowing {{amount}}", { amount }),
          icon: HandCoins,
          outcome: t("Money in your account"),
          subject: t("Loan"),
        };
      case ProposalType.CrossRepayAtMaturity:
      case ProposalType.RepayAtMaturity:
        return {
          action: t("Paying {{amount}}", { amount }),
          icon: CalendarCheck,
          outcome: t("Installment paid"),
          subject: t("Installment due {{date}}", {
            date: maturity(
              type === ProposalType.RepayAtMaturity
                ? decodeRepayAtMaturity(proposal.data).maturity
                : decodeCrossRepayAtMaturity(proposal.data).maturity,
            ),
          }),
        };
      case ProposalType.RollDebt:
        return {
          action: t("Moving your installment"),
          icon: CalendarCheck,
          outcome: t("Installment due {{date}}", { date: maturity(decodeRollDebt(proposal.data).borrowMaturity) }),
          subject: t("Installment due {{date}}", { date: maturity(decodeRollDebt(proposal.data).repayMaturity) }),
        };
      default: {
        const output = type === ProposalType.Swap ? decodeSwap(proposal.data).assetOut.toLowerCase() : undefined;
        const symbol = tokens?.find(
          ({ address, chainId: id }) => (id as number) === chainId && address.toLowerCase() === output,
        )?.symbol;
        return {
          action: t("Swapping {{amount}}", { amount }),
          icon: Repeat,
          outcome: symbol ? t("{{symbol}} in your account", { symbol }) : t("New balance in your account"),
          subject: token && symbol ? t("{{from}} to {{to}}", { from: token, to: symbol }) : t("Swap"),
        };
      }
    }
  })();
  return {
    action,
    amount,
    detail: wait.late
      ? t("It's taking longer than usual")
      : wait.left > 0
        ? t("{{time}} left", { time: wait.text })
        : t("Finishing"),
    held: true,
    icon,
    state: wait.late ? "late" : "active",
    steps: [
      { state: "done", title: t("Confirmed with your passkey") },
      {
        state: wait.left > 0 ? "active" : "done",
        title: t("Exa's required wait"),
        value: wait.left > 0 ? wait.text : undefined,
      },
      { state: wait.left > 0 ? "todo" : "active", title: outcome },
    ],
    subject,
    value: hidden || token === "USDC" || !market ? undefined : usd(worth, language),
  };
}

export const REPAY_SLIPPAGE = 1000n;

export type Operation = {
  action: string;
  amount: string;
  detail: string;
  held?: boolean;
  icon: ReturnType<typeof icon>;
  onDismiss?: () => void;
  state: "active" | "done" | "failed" | "late";
  steps: ComponentProps<typeof Steps>["steps"];
  subject: string;
  value?: string;
};

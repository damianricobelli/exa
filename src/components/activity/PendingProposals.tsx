import cn from "../../utils/cn";
import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery, type MutationState } from "@tanstack/react-query";
import { extractChain, type Chain } from "viem";
import * as chains from "viem/chains";

import chain from "@exactly/common/generated/chain";
import ProposalType, {
  decodeBorrowAtMaturity,
  decodeCrossRepayAtMaturity,
  decodeRepayAtMaturity,
  decodeRollDebt,
  decodeWithdraw,
} from "@exactly/common/ProposalType";
import shortenHex from "@exactly/common/shortenHex";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowLeftRight } from "../../generated/icons/ArrowLeftRight";
import { ArrowUpRight } from "../../generated/icons/ArrowUpRight";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Coins } from "../../generated/icons/Coins";
import { RefreshCw } from "../../generated/icons/RefreshCw";
import { SearchSlash } from "../../generated/icons/SearchSlash";
import { Shuffle } from "../../generated/icons/Shuffle";
import { X } from "../../generated/icons/X";
import { presentArticle } from "../../utils/intercom";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useBridges, { dismiss, formatAmount, useChainName } from "../../utils/useBridges";
import useNow from "../../utils/useNow";
import usePendingOperations from "../../utils/usePendingOperations";
import waitOf from "../../utils/waitOf";
import AssetLogo from "../shared/AssetLogo";
import { describe, palette, Progress, progressOf, short, toneOf, useLogoSize } from "../shared/BridgeBanner";
import ChainLogo from "../shared/ChainLogo";
import IconButton from "../shared/IconButton";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

import type { RouteFrom } from "../../utils/lifi";
import type { Tracked } from "../../utils/useBridges";
import type { TFunction } from "i18next";

type Proposal = {
  amount: bigint;
  data: `0x${string}`;
  market: `0x${string}`;
  proposalType: ProposalType;
  timestamp: bigint;
};

type ProposalWithMetadata = Proposal & {
  decoded?:
    | ReturnType<typeof decodeBorrowAtMaturity>
    | ReturnType<typeof decodeCrossRepayAtMaturity>
    | ReturnType<typeof decodeRepayAtMaturity>
    | ReturnType<typeof decodeRollDebt>
    | { receiver: ReturnType<typeof decodeWithdraw> };
  icon: React.ReactNode;
  label: string;
};

function getProposalLabel(proposalType: ProposalType, t: TFunction): string {
  switch (proposalType) {
    case ProposalType.BorrowAtMaturity:
      return t("Protocol borrow");
    case ProposalType.RepayAtMaturity:
    case ProposalType.CrossRepayAtMaturity:
      return t("Debt payment");
    case ProposalType.RollDebt:
      return t("Debt rollover");
    case ProposalType.Swap:
      return t("Swapping");
    case ProposalType.Redeem:
    case ProposalType.Withdraw:
      return t("Sending to");
    default:
      return t("Unknown");
  }
}

function getProposal(proposal: Proposal, t: TFunction): ProposalWithMetadata {
  const { data, proposalType } = proposal;
  switch (proposalType) {
    case ProposalType.BorrowAtMaturity:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <Coins className="text-info-soft-foreground" />,
        decoded: decodeBorrowAtMaturity(data),
      };
    case ProposalType.RepayAtMaturity:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <Coins className="text-info-soft-foreground" />,
        decoded: decodeRepayAtMaturity(data),
      };
    case ProposalType.CrossRepayAtMaturity:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <Coins className="text-info-soft-foreground" />,
        decoded: decodeCrossRepayAtMaturity(data),
      };
    case ProposalType.RollDebt:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <RefreshCw className="text-info-soft-foreground" />,
        decoded: decodeRollDebt(data),
      };
    case ProposalType.Swap:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <ArrowLeftRight className="text-info-soft-foreground" />,
        decoded: undefined,
      };
    case ProposalType.Redeem:
    case ProposalType.Withdraw:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <ArrowUpRight className="text-info-soft-foreground" />,
        decoded: { receiver: decodeWithdraw(data) },
      };
    default:
      return {
        ...proposal,
        label: getProposalLabel(proposalType, t),
        icon: <SearchSlash className="text-info-soft-foreground" />,
        decoded: undefined,
      };
  }
}

export default function PendingProposals() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    count,
    mutations,
    proposals: { refetch: refetchPendingProposals, data: pendingProposals },
  } = usePendingOperations();
  const { bridges, now } = useBridges();
  return (
    <SafeView className="size-full">
      <View className="size-full p-4">
        <View className="flex-row gap-3 pb-4 justify-between items-center">
          <IconButton
            icon={ArrowLeft}
            aria-label={t("Back")}
            onBack={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.dismissTo("/(main)/(home)");
              }
            }}
          />
          <View className="flex-row items-center">
            <Text className="text-muted text-[15px] font-semibold">{t("Pending operations")}</Text>
          </View>
          <IconButton
            icon={CircleHelp}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle("10752721").catch(reportError);
            }}
          />
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              onRefresh={() =>
                Promise.all([
                  refetchPendingProposals(),
                  queryClient.refetchQueries({ queryKey: ["calls"], type: "active" }),
                  queryClient.refetchQueries({ queryKey: ["lifi", "status"], type: "active" }),
                  queryClient.refetchQueries({ queryKey: ["proposal", "execution"], type: "active" }),
                ])
              }
            />
          }
        >
          <View className="flex-1">
            {count === 0 && bridges.length === 0 && (
              <View className="items-center justify-center gap-4 pt-4">
                <Text className="text-center text-muted" emphasized headline>
                  🙌
                </Text>
                <Text className="text-center text-muted" footnote>
                  {t("There are no pending operations!")}
                </Text>
              </View>
            )}
            {bridges.length > 0 && (
              <Text caption emphasized className="text-muted pt-1">
                {t("Bridges")}
              </Text>
            )}
            {bridges.map((bridge) => (
              <BridgeItem key={bridge.id} bridge={bridge} now={now} />
            ))}
            {count > 0 && bridges.length > 0 && (
              <Text caption emphasized className="text-muted pt-4">
                {t("Requests")}
              </Text>
            )}
            {pendingProposals.map(({ chainId, nonce, proposal, unlock }) => {
              return <ProposalItem key={`${chainId}:${nonce}`} chainId={chainId} proposal={proposal} unlock={unlock} />;
            })}
            {mutations.map((mutation) => {
              return <MutationItem key={mutation.id} mutation={mutation} />;
            })}
            {count > 0 && (
              <View className="px-12 pt-4">
                <Text className="text-subtle text-center" caption2>
                  {t("Exa holds each request for about 1 minute, then processes them in order. You can close the app.")}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeView>
  );
}

function BridgeItem({ bridge, now }: { bridge: Tracked; now: number }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address } = useAccount();
  const name = useChainName();
  const size = useLogoSize();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { fill, text } = palette(toneOf(bridge.state));
  const progress = progressOf(bridge, now);
  const dismissible = bridge.result !== undefined || bridge.state === "unconfirmed";
  const label = describe(bridge, now, t, name, language, hidden);
  const onDismiss = () => {
    dismiss(address, bridge.id);
  };
  return (
    <View
      className="flex-row gap-4 py-2 items-start"
      accessible
      aria-label={
        bridge.receiver
          ? t("{{label}}, to {{receiver}}", { label, receiver: shortenHex(bridge.receiver, 4, 4) })
          : label
      }
      {...(dismissible && {
        accessibilityActions: [{ name: "dismiss", label: t("Dismiss") }],
        onAccessibilityAction: onDismiss,
      })}
    >
      <AssetLogo
        uri={bridge.toToken.logoURI}
        symbol={bridge.toToken.symbol}
        chainId={bridge.toToken.chainId ?? bridge.toChain}
        width={32}
        height={32}
      />
      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text subHeadline numberOfLines={1} className="shrink">
            {bridge.quoted
              ? t("Transfer")
              : `${hidden ? "***" : formatAmount(bridge, language)} ${bridge.toToken.symbol}`}
          </Text>
          <Text footnote emphasized numberOfLines={1} className={cn("shrink-0", text)}>
            {short(bridge, now, t)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-1 shrink">
            <ChainLogo chainId={bridge.fromChain} size={size} />
            <Text footnote className="text-muted">
              →
            </Text>
            <ChainLogo chainId={bridge.toChain} size={size} />
            {bridge.receiver && (
              <Text footnote className="text-muted shrink" numberOfLines={1}>
                {shortenHex(bridge.receiver, 4, 4)}
              </Text>
            )}
          </View>
          {dismissible && (
            <IconButton icon={X} size={16} className="text-muted" aria-label={t("Dismiss")} onPress={onDismiss} />
          )}
        </View>
        {progress !== undefined && (
          <Progress className={fill} value={progress} duration={bridge.duration} timestamp={bridge.timestamp} />
        )}
      </View>
    </View>
  );
}

function ProposalItem({ chainId, proposal, unlock }: { chainId: number; proposal: Proposal; unlock: bigint }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { label, icon, decoded, market: proposalMarket, proposalType } = getProposal(proposal, t);
  const { market } = useAsset(proposalMarket, chainId);
  const wait = waitOf(unlock, useNow(true), t);
  const symbol = market ? (market.symbol.slice(3) === "WETH" ? "ETH" : market.symbol.slice(3)) : null;
  const amount =
    proposalType === ProposalType.Redeem && market && market.totalFloatingDepositShares > 0n
      ? (proposal.amount * market.totalFloatingDepositAssets) / market.totalFloatingDepositShares
      : proposal.amount;
  const usdValue = market ? (amount * market.usdPrice) / BigInt(10 ** market.decimals) : 0n;

  const renderMaturity = () => {
    if (!decoded) return null;
    if ("maturity" in decoded) {
      return new Date(Number(decoded.maturity) * 1000).toLocaleDateString(language, {
        month: "short",
        day: "numeric",
      });
    }
    if ("repayMaturity" in decoded && "borrowMaturity" in decoded) {
      return `${new Date(Number(decoded.repayMaturity) * 1000).toLocaleDateString(language, {
        month: "short",
        day: "numeric",
      })} → ${new Date(Number(decoded.borrowMaturity) * 1000).toLocaleDateString(language, {
        month: "short",
        day: "numeric",
      })}`;
    }
    if ("receiver" in decoded) return shortenHex(decoded.receiver, 5, 5);
    return null;
  };

  const rendersAmount =
    proposalType === ProposalType.RepayAtMaturity ||
    proposalType === ProposalType.CrossRepayAtMaturity ||
    proposalType === ProposalType.BorrowAtMaturity ||
    proposalType === ProposalType.Redeem ||
    proposalType === ProposalType.Withdraw;

  const maturityDisplay = renderMaturity();

  return (
    <View className="flex-row gap-4 py-2">
      <View className="w-10 h-10 rounded-xl bg-info-soft justify-center items-center">{icon}</View>
      <View className="flex-row justify-between flex-1">
        <View className="flex-1">
          <Text subHeadline maxFontSizeMultiplier={1} numberOfLines={1}>
            {label}
          </Text>
          {maturityDisplay && (
            <Text footnote maxFontSizeMultiplier={1} className="text-muted" numberOfLines={1}>
              {maturityDisplay}
            </Text>
          )}
          <Text footnote className={cn("tabular-nums", wait.late ? "text-warning" : "text-link")}>
            {wait.left > 0 ? t("Ready in {{time}}", { time: wait.text }) : wait.text}
          </Text>
        </View>
        <View className="items-end">
          <Text emphasized subHeadline numberOfLines={1}>
            {`$${(Number(usdValue) / 1e18).toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </Text>
          {rendersAmount ? (
            <Text className="text-muted" footnote maxFontSizeMultiplier={1} numberOfLines={1}>
              {`${(Number(amount) / 10 ** (market?.decimals ?? 18)).toLocaleString(language, {
                minimumFractionDigits: 0,
                maximumFractionDigits: Math.min(
                  8,
                  Math.max(0, (market?.decimals ?? 18) - Math.ceil(Math.log10(Math.max(1, Number(amount) / 1e18)))),
                ),
              })} ${symbol}`}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function MutationItem({
  mutation,
}: {
  mutation: MutationState<unknown, Error, { at: number; route: RouteFrom }> & { id: number };
}) {
  const { t } = useTranslation();
  const { name: sourceChainName } = extractChain({
    chains: Object.values(chains) as unknown as readonly [Chain, ...Chain[]],
    id: mutation.variables?.route.chainId ?? 0,
  });
  // TODO map values to other supported mutations
  return (
    <View className="flex-row gap-4 py-2">
      <View className="w-10 h-10 rounded-xl bg-info-soft justify-center items-center">
        <Shuffle className="text-info-soft-foreground" />
      </View>
      <View className="flex-row justify-between flex-1">
        <View className="flex-1">
          <Text subHeadline maxFontSizeMultiplier={1} numberOfLines={1}>
            {t("Bridge")}
          </Text>
          <Text footnote maxFontSizeMultiplier={1} className="text-muted" numberOfLines={1}>
            {sourceChainName} → {chain.name}
          </Text>
        </View>
      </View>
    </View>
  );
}

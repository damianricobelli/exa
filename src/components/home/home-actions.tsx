import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { useReadContract } from "wagmi";
import { readContractQueryOptions } from "wagmi/query";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";
import { upgradeableModularAccountAbi } from "@exactly/common/generated/hooks";

import { ArrowDownToLine } from "../../generated/icons/arrow-down-to-line";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { HandCoins } from "../../generated/icons/hand-coins";
import { Repeat } from "../../generated/icons/repeat";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/use-account";
import useExaPlugin from "../../utils/use-exa-plugin";
import { useProposalManagerQuery } from "../../utils/use-proposal-manager";
import exa from "../../utils/wagmi/exa";
import Action from "../shared/action";

export default function HomeActions({ deployed, funded }: { deployed: boolean; funded: boolean }) {
  const unlocked = deployed || funded;
  const router = useRouter();
  const { address: account } = useAccount();
  const { t } = useTranslation();
  const { plugin, refetch: refetchPlugin } = useExaPlugin(chain.id);
  const { proposalManager, failed: managerFailed, refetch: refetchManager } = useProposalManagerQuery(chain.id);
  const retryingRef = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const { isPending } = useReadContract({
    chainId: chain.id,
    functionName: "proposals",
    abi: legacyAbi,
    address: plugin,
    args: account ? [account] : undefined,
    query: { enabled: !!account && !!plugin && proposalManager === null },
  });

  const handleSend = async () => {
    let manager = proposalManager;
    if (manager === undefined) {
      if (!managerFailed || retryingRef.current) return;
      retryingRef.current = true;
      setRetrying(true);
      manager = await refetchManager().finally(() => {
        retryingRef.current = false;
        setRetrying(false);
      });
      if (manager === undefined) {
        toast.error(t("An error occurred. Please try again later."));
        return;
      }
    }
    if (manager) {
      router.navigate("/send-funds");
    } else {
      if (proposalManager === null && isPending) return;
      const found = plugin ?? (await refetchPlugin());
      const proposals = await queryClient
        .query({
          ...readContractQueryOptions(exa, {
            chainId: chain.id,
            functionName: "proposals",
            abi: legacyAbi,
            address: found,
            args: account ? [account] : undefined,
          }),
          retry: 2,
        })
        .catch(() => undefined);
      if (!proposals) {
        toast.error(t("An error occurred. Please try again later."));
        return;
      }
      router.navigate(proposals[0] > 0n ? "/pending-proposals" : "/send-funds");
    }
  };
  const settling = proposalManager === undefined ? !managerFailed || retrying : proposalManager === null && isPending;
  const send = (
    <Action
      inline
      icon={ArrowUpRight}
      label={t("Send", { context: "home" })}
      primary={unlocked}
      disabled={!unlocked}
      busy={unlocked && settling}
      onPress={() => {
        handleSend().catch(reportError);
      }}
    />
  );
  const deposit = (
    <Action
      inline
      icon={ArrowDownToLine}
      label={t("Deposit", { context: "home" })}
      primary={!unlocked}
      onPress={() => {
        router.navigate("/add-funds");
      }}
    />
  );
  return (
    <View className="flex-row gap-2.5 px-5 web:desktop:flex-wrap web:desktop:gap-2">
      {send}
      {deposit}
      <Action
        inline
        icon={Repeat}
        label={t("Swap", { context: "home" })}
        disabled={!unlocked}
        onPress={() => {
          router.navigate("/swaps");
        }}
      />
      <Action
        inline
        icon={HandCoins}
        label={t("Borrow", { context: "home" })}
        disabled={!deployed}
        onPress={() => {
          router.navigate({ pathname: "/loan/amount", params: { market: marketUSDCAddress } });
        }}
      />
    </View>
  );
}

const legacyAbi = [
  ...upgradeableModularAccountAbi,
  {
    type: "function",
    inputs: [{ name: "account", internalType: "address", type: "address" }],
    name: "proposals",
    outputs: [
      { name: "amount", internalType: "uint256", type: "uint256" },
      { name: "market", internalType: "contract IMarket", type: "address" },
      { name: "receiver", internalType: "address", type: "address" },
      { name: "timestamp", internalType: "uint256", type: "uint256" },
    ],
    stateMutability: "view",
  },
] as const;

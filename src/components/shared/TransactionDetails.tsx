import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";

import ChainLogo from "./ChainLogo";
import { ExternalLink } from "../../generated/icons/ExternalLink";
import { lifiChainsOptions } from "../../utils/lifi";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "./Separator";

export default function TransactionDetails({ chainId, fee, hash }: { chainId?: number; fee?: string; hash?: string }) {
  const { t } = useTranslation();
  const now = useMemo(() => new Date(), []);
  const { data: chains } = useQuery(lifiChainsOptions);
  const network = useMemo(() => {
    if (chainId === undefined || chainId === chain.id) {
      return { name: chain.name, explorer: chain.blockExplorers?.default.url };
    }
    const found = chains?.find((item) => item.id === chainId);
    return found && { name: found.name, explorer: found.metamask.blockExplorerUrls[0] };
  }, [chainId, chains]);
  return (
    <View className="gap-4">
      <View className="gap-4">
        <Text emphasized headline>
          {t("Transaction details")}
        </Text>
        <Separator className="h-px border-border" />
      </View>
      <View className="gap-3">
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Network fee")}
          </Text>
          <Text callout className={fee ? "text-foreground" : "text-success"}>
            {fee ?? t("FREE")}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Network")}
          </Text>
          <View className="flex-row gap-2 items-center">
            <Text callout className="content-center">
              {network?.name}
            </Text>
            <ChainLogo chainId={chainId} size={20} />
          </View>
        </View>
        {hash && (
          <Pressable
            hitSlop={15}
            className="flex-row justify-between items-center"
            onPress={() => {
              setStringAsync(hash)
                .then(() => Alert.alert(t("Copied"), t("The transaction hash has been copied to the clipboard.")))
                .catch((error: unknown) => {
                  reportError(error);
                  Alert.alert(t("Error"), t("Failed to copy the transaction hash to the clipboard."));
                });
            }}
          >
            <Text emphasized footnote className="text-muted">
              {t("Transaction hash")}
            </Text>
            <Pressable
              className="flex-row gap-1 items-center"
              onPress={(event) => {
                event.stopPropagation();
                if (!network?.explorer) return;
                openBrowser(`${network.explorer.replace(/\/$/, "")}/tx/${hash}`).catch(reportError);
              }}
            >
              <Text callout className="font-mono underline">
                {shortenHex(hash)}
              </Text>
              <ExternalLink size={20} className="text-link" />
            </Pressable>
          </Pressable>
        )}
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Date")}
          </Text>
          <Text callout>{format(now, "yyyy-MM-dd")}</Text>
        </View>
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Time")}
          </Text>
          <Text callout>{format(now, "HH:mm:ss")}</Text>
        </View>
      </View>
    </View>
  );
}

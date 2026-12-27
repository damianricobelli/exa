import React, { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { format } from "date-fns";

import chain, { chains } from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";

import { Copy } from "../../../generated/icons/Copy";
import openBrowser from "../../../utils/openBrowser";
import reportError from "../../../utils/reportError";
import { toast } from "../../../utils/toast";
import ChainLogo from "../../shared/ChainLogo";
import Separator from "../../shared/Separator";
import Skeleton from "../../shared/Skeleton";
import Text from "../../shared/Text";

import type { ActivityItem } from "../../../utils/queryClient";
import type { CreditActivity, DebitActivity, InstallmentsActivity } from "@exactly/server/api/activity";

export default function TransactionDetails({
  item,
  children,
}: {
  children?: ReactNode;
  item: ActivityItem | CreditActivity | DebitActivity | InstallmentsActivity;
}) {
  const { t } = useTranslation();
  const [operation] = item.type === "pay" ? item.operations : [];
  const network = (operation && chains.get(Number(operation.id.split(":")[0]))) ?? chain;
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
          <Text callout className="text-success">
            {t("FREE")}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Network")}
          </Text>
          <View className="flex-row gap-2 items-center">
            <Text callout className="content-center">
              {network.name}
            </Text>
            <ChainLogo chainId={network.id} size={20} />
          </View>
        </View>
        {item.type === "sent" && <AddressRow label={t("To")} address={item.receiver} />}
        {children}
        {item.timestamp && item.type !== "card" && item.type !== "pay" && (
          <>
            <View className="flex-row justify-between">
              <Text emphasized footnote className="text-muted">
                {t("Date")}
              </Text>
              <Text callout>{format(item.timestamp, "yyyy-MM-dd")}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text emphasized footnote className="text-muted">
                {t("Time")}
              </Text>
              <Text callout>{format(item.timestamp, "HH:mm:ss")}</Text>
            </View>
          </>
        )}
        {item.type !== "panda" && (
          <View className="flex-row justify-between">
            <Text emphasized footnote className="text-muted">
              {t("Transaction hash")}
            </Text>
            <View className="flex-row items-center gap-2">
              <Text
                className="underline"
                callout
                onPress={() => {
                  const explorerUrl = network.blockExplorers?.default.url;
                  if (!explorerUrl) return;
                  openBrowser(`${explorerUrl}/tx/${item.transactionHash}`).catch(reportError);
                }}
              >
                {shortenHex(item.transactionHash)}
              </Text>
              <Pressable
                className="flex-row"
                onPress={() => {
                  const explorerUrl = network.blockExplorers?.default.url;
                  if (!explorerUrl) return;
                  setStringAsync(`${explorerUrl}/tx/${item.transactionHash}`)
                    .then(() => {
                      toast.success(t("Link copied!"), { duration: 1000 });
                    })
                    .catch(reportError);
                }}
              >
                <Copy size={20} strokeWidth={1.4} className="text-link" />
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

export function AddressRow({ label, address, name }: { address?: null | string; label: string; name?: null | string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row justify-between items-center gap-4">
      <Text emphasized footnote className="text-muted">
        {label}
      </Text>
      {address ? (
        <Pressable
          className="flex-row items-center gap-2 shrink"
          onPress={() => {
            setStringAsync(address)
              .then(() => {
                toast.success(t("Address copied!"), { duration: 1000 });
              })
              .catch(reportError);
          }}
        >
          <Text callout className="underline shrink" numberOfLines={1}>
            {name ?? shortenHex(address)}
          </Text>
          <Copy size={20} className="text-muted" />
        </Pressable>
      ) : (
        <Skeleton width={104} height={16} />
      )}
    </View>
  );
}

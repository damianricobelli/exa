import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import chain, { chains as protocols } from "@exactly/common/generated/chain";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { CheckCircle } from "../../generated/icons/CheckCircle";
import { lifiChainsOptions } from "../../utils/lifi";
import AssetLogo from "../shared/AssetLogo";
import ChainLogo from "../shared/ChainLogo";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function AssetMatchSheet({
  destinationChainId,
  destinationSymbol,
  onClose,
  onConfirm,
  onSelectAnother,
  open,
  sourceChainId,
  sourceSymbol,
}: {
  destinationChainId?: number;
  destinationSymbol: string;
  onClose: () => void;
  onConfirm: () => void;
  onSelectAnother: () => void;
  open: boolean;
  sourceChainId?: number;
  sourceSymbol: string;
}) {
  const { t } = useTranslation();
  const { data: lifiChains } = useQuery(lifiChainsOptions);
  const networkName = (id = chain.id) =>
    lifiChains?.find((c) => c.id === id)?.name ?? (protocols.get(id) ?? chain).name;
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <ScrollView showsVerticalScrollIndicator={false} className="web:max-h-screen">
        <SafeView className="bg-background px-6 web:pt-10">
          <View className="gap-6">
            <View className="flex-row gap-2 items-center">
              <CheckCircle size={20} className="text-link" />
              <Text emphasized headline>
                {t("Supported asset match")}
              </Text>
            </View>
            <Text subHeadline className="text-muted">
              {t(
                "{{source}} on {{network}} matches {{destination}} on {{chain}}. You can swap and bridge between these assets or just select another supported asset.",
                {
                  source: sourceSymbol,
                  network: networkName(sourceChainId),
                  destination: destinationSymbol,
                  chain: networkName(destinationChainId),
                },
              )}
            </Text>
            <View className="flex-row justify-center items-center gap-6 py-4">
              <View className="relative">
                <AssetLogo symbol={sourceSymbol} chainId={sourceChainId} width={48} height={48} />
                {sourceChainId !== undefined && (
                  <View className="absolute -bottom-1 -right-1">
                    <ChainLogo chainId={sourceChainId} size={20} borderRadius={9999} />
                  </View>
                )}
              </View>
              <ArrowRight size={24} className="text-link" />
              <View className="relative">
                <AssetLogo symbol={destinationSymbol} width={48} height={48} />
                <View className="absolute -bottom-1 -right-1">
                  <ChainLogo chainId={destinationChainId} size={20} borderRadius={9999} />
                </View>
              </View>
            </View>
            <Button onPress={onConfirm}>
              <Button.Label>
                {t("Swap and bridge {{source}} to {{destination}}", {
                  source: sourceSymbol,
                  destination: destinationSymbol,
                })}
              </Button.Label>
            </Button>
            <Pressable onPress={onSelectAnother}>
              <Text emphasized footnote className="text-link text-center">
                {t("Select another asset")}
              </Text>
            </Pressable>
          </View>
        </SafeView>
        <Inset />
      </ScrollView>
    </ModalSheet>
  );
}

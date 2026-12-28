import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import chain from "@exactly/common/generated/chain";

import ChainLogo from "./chain-logo";
import InfoSheet from "./info-sheet";
import ShareButton from "./share-button";
import Button from "./styled-button";
import Text from "./text";
import TopicSheet from "./topic-sheet";
import Logo from "../../assets/images/logo.svg";
import { Check } from "../../generated/icons/check";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { Copy } from "../../generated/icons/copy";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/use-account";
import QR from "../add-funds/qr";

export default function AccountSheet({ onClose, open }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  const { address } = useAccount();
  const [copied, setCopied] = useState(false);
  const [networks, setNetworks] = useState(false);
  if (!address) return null;
  const Icon = copied ? Check : Copy;
  return (
    <>
      <InfoSheet open={open && !networks} title={t("Your account")} onClose={onClose}>
        <View className="items-center pt-2">
          <QR data={address} size={228}>
            {(size) => <Logo width={size * 0.45} height={size * 0.45} color="black" />}
          </QR>
        </View>
        <Text selectable callout className="text-center font-mono wrap-anywhere">
          {address}
        </Text>
        <View className="flex-row gap-2 py-1">
          <View className="flex-1">
            <Button
              onPress={() => {
                setStringAsync(address)
                  .then(() => {
                    setCopied(true);
                    setTimeout(() => {
                      setCopied(false);
                    }, 1800);
                  })
                  .catch((error: unknown) => {
                    reportError(error);
                    toast.error(t("Couldn't copy. Please try again."));
                  });
              }}
            >
              <Icon size={20} />
              <Button.Label>{copied ? t("Copied", { context: "address" }) : t("Copy")}</Button.Label>
            </Button>
          </View>
          <View className="flex-1">
            <ShareButton label={t("Share")} message={address} />
          </View>
        </View>
        <View>
          <View className="min-h-12 flex-row items-center gap-3">
            <ChainLogo chainId={chain.id} size={32} />
            <Text subHeadline className="flex-1">
              {t("The card uses assets on {{chain}}", { chain: chain.name })}
            </Text>
          </View>
          <Pressable
            role="button"
            className="-mx-3 min-h-12 flex-row items-center justify-between rounded-2xl px-3 active:bg-surface"
            onPress={() => {
              setNetworks(true);
            }}
          >
            <Text subHeadline className="text-muted">
              {t("You can also receive on other networks")}
            </Text>
            <ChevronRight size={18} className="text-subtle" />
          </Pressable>
          <Text footnote className="pt-1 text-muted">
            {t("Only send on supported networks. On another network, the funds can be lost.")}
          </Text>
        </View>
      </InfoSheet>
      <TopicSheet
        open={open && networks}
        topic="networks"
        onClose={() => {
          setNetworks(false);
          onClose();
        }}
      />
    </>
  );
}

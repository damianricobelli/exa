import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import chain, { chains } from "@exactly/common/generated/chain";

import Callout from "./Callout";
import ChainLogo from "./ChainLogo";
import IconButton from "./IconButton";
import ModalSheet, { Scroll } from "./ModalSheet";
import SafeView from "./SafeView";
import Text from "./Text";
import Logo from "../../assets/images/logo.svg";
import { AlertTriangle } from "../../generated/icons/AlertTriangle";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CheckCircle } from "../../generated/icons/CheckCircle";
import { Info } from "../../generated/icons/Info";
import { presentArticle } from "../../utils/intercom";
import networkNames from "../../utils/networkNames";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAllowlists, { chains as allowedChains } from "../../utils/useAllowlists";
import useIsBusiness from "../../utils/useIsBusiness";
import useReceiveNetworks, { cardNetworks as cards } from "../../utils/useReceiveNetworks";
import QR from "../add-funds/QR";

export default function CopyAddressSheet({
  open,
  onClose,
  address: overrideAddress,
  asset,
  network,
}: {
  address?: string;
  asset?: string;
  network?: string;
  onClose: () => void;
  open: boolean;
}) {
  const { address: accountAddress } = useAccount();
  const { t } = useTranslation();
  const address = overrideAddress ?? accountAddress;
  return (
    <ModalSheet open={open} onClose={onClose} heightPercent={100} scrollsUnderInset>
      <Scroll>
        <SafeView className="bg-background px-6 pt-10">
          {asset ? (
            <Copied
              address={address}
              warning={t(
                "Only send {{crypto}} on {{network}}. Sending other assets or using other networks may cause permanent loss.",
                { crypto: asset, network: network ?? chain.name },
              )}
              onClose={onClose}
            />
          ) : (
            <Networks address={address} onClose={onClose} />
          )}
        </SafeView>
      </Scroll>
    </ModalSheet>
  );
}

function Networks({ address, onClose }: { address?: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [othersShown, setOthersShown] = useState(false);
  const allowlists = useAllowlists();
  const ids = useMemo(
    () => new Set(allowedChains.filter((id) => !cards.has(id) && allowlists[String(id)]?.size)),
    [allowlists],
  );
  const { networks: others, isPending } = useReceiveNetworks(ids);
  const cardNetworks = [...chains.values()].filter(({ id }) => cards.has(id));
  if (othersShown) {
    return (
      <View className="gap-10">
        <View className="gap-4">
          <View className="flex-row gap-2 items-center">
            <IconButton icon={ArrowLeft} aria-label={t("Back")} onPress={() => setOthersShown(false)} />
            <Text emphasized headline className="flex-1">
              {t("Supported networks")}
            </Text>
          </View>
          <Text subHeadline className="text-muted">
            {t(
              "You can receive assets on these networks, but they can’t be used with your Exa Card. Once they arrive, bridge or swap them in-app to a collateral asset on {{networks}}.",
              {
                networks: networkNames(
                  t,
                  cardNetworks.map(({ name }) => name),
                ),
              },
            )}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-4 justify-center">
          {others.map(({ id, name }) => (
            <View key={id} className="flex-row gap-1 items-center p-2 border border-border rounded-full">
              <ChainLogo chainId={id} size={24} />
              <Text callout className="text-muted">
                {name}
              </Text>
            </View>
          ))}
        </View>
        <Close onPress={onClose} />
      </View>
    );
  }
  return (
    <Copied
      address={address}
      qr
      warning={t("Only send on supported networks. Assets sent on any other network may be lost permanently.")}
      onClose={onClose}
    >
      <View className="gap-4 items-center">
        <View className="self-stretch items-center gap-5 px-8 py-4 rounded-xl bg-surface">
          <Text emphasized footnote className="text-center">
            {t("Exa Card works with assets on")}
          </Text>
          <View className="flex-row flex-wrap gap-4 justify-center">
            {cardNetworks.map(({ id, name }) => (
              <View key={id} className="flex-row gap-1 items-center">
                <ChainLogo chainId={id} size={32} />
                <Text headline className="text-muted">
                  {name}
                </Text>
              </View>
            ))}
          </View>
        </View>
        {!isPending && others.length > 0 && (
          <Pressable role="button" onPress={() => setOthersShown(true)} hitSlop={20}>
            <View className="flex-row gap-0.5 items-center">
              <Text footnote className="text-muted">
                {t("{{count}} more supported networks", { count: others.length })}
              </Text>
              <Info size={16} className="text-link" />
            </View>
          </Pressable>
        )}
      </View>
    </Copied>
  );
}

function Copied({
  address,
  children,
  onClose,
  qr,
  warning,
}: {
  address?: string;
  children?: React.ReactNode;
  onClose: () => void;
  qr?: boolean;
  warning: string;
}) {
  const business = useIsBusiness();
  const { t } = useTranslation();
  return (
    <View className="gap-10">
      <View className="flex-row gap-2 items-center">
        <CheckCircle size={24} className="text-success" />
        <Text emphasized headline className="text-success">
          {t("Address copied")}
        </Text>
      </View>
      {qr && address && (
        <QR data={address} size={228}>
          {(size) => (
            <View className="rounded-xs bg-card items-center justify-center" style={{ width: size, height: size }}>
              <Logo width={20} height={20} color={"white"} />
            </View>
          )}
        </QR>
      )}
      <Text className="font-mono text-center" title2>
        {address}
      </Text>
      {children}
      <Callout className="bg-warning-soft" icon={<AlertTriangle size={16} className="text-warning" />}>
        <Text caption2>
          {warning}{" "}
          <Text
            role="link"
            className="text-warning"
            caption2
            onPress={() => {
              presentArticle(business ? "18925786" : "8950801").catch(reportError);
            }}
          >
            {t("Learn more about adding funds.")}
          </Text>
        </Text>
      </Callout>
      <Close onPress={onClose} />
    </View>
  );
}

function Close({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row self-center">
      <Pressable role="button" onPress={onPress} hitSlop={20}>
        <Text emphasized footnote className="text-link">
          {t("Close")}
        </Text>
      </Pressable>
    </View>
  );
}

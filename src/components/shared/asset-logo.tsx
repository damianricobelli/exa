import React, { useState } from "react";
import { Platform, View } from "react-native";

import { Image } from "expo-image";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";

import ChainLogo from "./chain-logo";
import CurrencyLogo from "./currency-logo";
import Text from "./text";
import { getTokenLogoURI } from "../../utils/asset-logos";
import { lifiTokensOptions } from "../../utils/lifi";

export default function AssetLogo({
  chainId = chain.id,
  height,
  network,
  recycling,
  symbol,
  uri: defaultUri,
  width,
}: {
  chainId?: number;
  height: number;
  network?: boolean;
  recycling?: boolean;
  symbol?: string;
  uri?: string;
  width: number;
}) {
  const [failed, setFailed] = useState<string>();
  const { data: tokens = [] } = useQuery({ ...lifiTokensOptions, enabled: !defaultUri && symbol !== "USDC" });
  const source = defaultUri ?? (symbol ? getTokenLogoURI(tokens, symbol, chainId) : undefined);
  const uri = source === failed ? undefined : source;
  const logo =
    symbol === "USDC" ? (
      <CurrencyLogo currency="USDC" size={width} />
    ) : uri ? (
      <View className="rounded-full overflow-hidden" style={{ width, height }}>
        <Image
          source={{ uri }}
          recyclingKey={recycling ? uri : undefined}
          cachePolicy="memory-disk"
          contentFit="contain"
          transition={Platform.OS === "web" ? 200 : undefined}
          placeholderContentFit="cover"
          style={{ width: "100%", height: "100%" }}
          onError={() => {
            setFailed(uri);
          }}
        />
      </View>
    ) : (
      <View
        aria-hidden
        className="rounded-full bg-surface-secondary items-center justify-center"
        style={{ width, height }}
      >
        <Text className="font-semibold text-muted" maxFontSizeMultiplier={1} style={{ fontSize: width * 0.4 }}>
          {symbol ? symbol.slice(0, 2).toUpperCase() : "—"}
        </Text>
      </View>
    );
  if (!network) return logo;
  return (
    <View style={{ width, height }}>
      {logo}
      <View className="absolute -bottom-0.5 -right-0.5 border border-background rounded-full overflow-hidden">
        <ChainLogo chainId={chainId} size={Math.min(16, Math.round(width / 2))} recycling={recycling} />
      </View>
    </View>
  );
}

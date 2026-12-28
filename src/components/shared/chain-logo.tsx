import React from "react";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";

import Image from "./image";
import Text from "./text";
import { lifiChainsOptions } from "../../utils/lifi";

export default function ChainLogo({
  chainId,
  size,
  borderRadius = 9999,
  recycling,
}: {
  borderRadius?: number;
  chainId?: number;
  recycling?: boolean;
  size: number;
}) {
  const targetChainId = chainId ?? chain.id;
  const { data } = useQuery({
    ...lifiChainsOptions,
    select: (chains) => chains.find((c) => c.id === targetChainId),
  });
  if (!data?.logoURI) {
    const name = data?.name ?? (targetChainId === chain.id ? chain.name : undefined);
    return (
      <View
        className="bg-surface-secondary items-center justify-center"
        style={{ width: size, height: size, borderRadius }}
      >
        <Text className="font-semibold text-muted" style={{ fontSize: size * 0.4 }}>
          {name ? name.slice(0, 2).toUpperCase() : "—"}
        </Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: data.logoURI }}
      recyclingKey={recycling ? data.logoURI : undefined}
      className="overflow-hidden"
      style={{ width: size, height: size, borderRadius }}
    />
  );
}

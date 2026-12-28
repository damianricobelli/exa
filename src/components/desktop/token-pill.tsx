import React from "react";
import { Pressable } from "react-native";

import { ChevronDown } from "../../generated/icons/chevron-down";
import AssetLogo from "../shared/asset-logo";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";

export default function TokenPill({
  chainId,
  label,
  onPress,
  symbol,
  uri,
}: {
  chainId?: number;
  label: string;
  onPress: () => void;
  symbol?: string;
  uri?: string;
}) {
  return (
    <Pressable
      role="button"
      aria-label={`${label}, ${symbol ?? ""}`}
      className="h-10.5 flex-row items-center gap-2 rounded-full bg-background pr-3 pl-1.5 transition-[scale,background-color] duration-150 active:scale-97 web:hover:bg-surface-secondary"
      onPress={onPress}
    >
      {symbol ? (
        <>
          <AssetLogo chainId={chainId} symbol={symbol} uri={uri} width={28} height={28} />
          <Text subHeadline emphasized numberOfLines={1} className="max-w-24">
            {symbol}
          </Text>
        </>
      ) : (
        <Skeleton width={72} height={20} />
      )}
      <ChevronDown size={18} className="text-subtle" />
    </Pressable>
  );
}

import React from "react";
import { View, type ViewProps } from "react-native";

import AssetLogo from "./AssetLogo";
import ChainLogo from "./ChainLogo";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import cn from "../../utils/cn";
import useMarkets from "../../utils/useMarkets";

export default function Conversion({
  chainId,
  symbol,
  target,
  ...properties
}: ViewProps & { chainId?: number; symbol: string; target?: string }) {
  const { supportedAssets } = useMarkets();
  return (
    <View
      className="flex-row bg-surface-secondary rounded-xl py-6 px-3 justify-center items-center gap-3"
      {...properties}
    >
      <View className="relative">
        <AssetLogo symbol={symbol} chainId={chainId} width={48} height={48} />
        <View className="absolute -bottom-1 -right-1">
          <ChainLogo chainId={chainId} size={24} borderRadius={9999} />
        </View>
      </View>
      <ArrowRight size={24} className="text-muted" />
      <View className="relative">
        {target ? (
          <AssetLogo symbol={target} width={48} height={48} />
        ) : (
          <View>
            {supportedAssets.map((collateral, index) => (
              <View
                key={collateral}
                className={cn("flex-row", index < supportedAssets.length - 1 ? "-mr-4" : "mr-0")}
                style={{ zIndex: index }}
              >
                <AssetLogo symbol={collateral} width={48} height={48} />
              </View>
            ))}
          </View>
        )}
        <View className="absolute -bottom-1 -right-1">
          <ChainLogo size={24} borderRadius={9999} />
        </View>
      </View>
    </View>
  );
}

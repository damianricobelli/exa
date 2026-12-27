import React from "react";
import { View } from "react-native";

import AssetSelector from "../shared/AssetSelector";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";

import type { Address } from "@exactly/common/validation";

export default function AssetSelectionSheet({
  chainId,
  open,
  onClose,
  onAssetSelected,
}: {
  chainId: number;
  onAssetSelected: (market: Address, external: boolean) => void;
  onClose: () => void;
  open: boolean;
}) {
  return (
    <ModalSheet open={open} onClose={onClose}>
      <SafeView className="pt-0 size-full">
        <View className="p-4 pt-8 pb-0 size-full flex-1">
          <AssetSelector
            chainId={chainId}
            sortBy="usdcFirst"
            onSubmit={(market, isExternalAsset) => {
              onAssetSelected(market, isExternalAsset);
              onClose();
            }}
          />
        </View>
      </SafeView>
    </ModalSheet>
  );
}

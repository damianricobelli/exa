import React from "react";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import { BASE_PRODUCT_ID, CLASSIC_PRODUCT_ID, PLATINUM_PRODUCT_ID } from "@exactly/common/panda";

import CardContents from "./CardContents";
import cn from "../../../utils/cn";

import type { CardDetails } from "../../../utils/server";

export default function ExaCard({
  disabled = false,
  revealing,
  frozen,
  onPress,
}: {
  disabled?: boolean;
  frozen: boolean;
  onPress?: () => void;
  revealing: boolean;
}) {
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const corporate = card?.productId === CLASSIC_PRODUCT_ID;
  return (
    <View className="w-full rounded-xl border-0">
      <Pressable onPress={onPress}>
        <View
          className={cn(
            "z-3 rounded-xl border overflow-hidden",
            card?.productId === PLATINUM_PRODUCT_ID
              ? "bg-black"
              : card?.productId === BASE_PRODUCT_ID
                ? "bg-base"
                : corporate
                  ? "bg-card-business"
                  : "bg-card",
            card?.productId === PLATINUM_PRODUCT_ID
              ? "border-black"
              : card?.productId === BASE_PRODUCT_ID
                ? "border-base"
                : corporate
                  ? "border-card-business"
                  : "border-card",
          )}
        >
          <CardContents
            isCredit={(card && card.mode > 0) ?? false}
            disabled={disabled}
            frozen={frozen}
            revealing={revealing}
            productId={card?.productId}
          />
        </View>
      </Pressable>
    </View>
  );
}

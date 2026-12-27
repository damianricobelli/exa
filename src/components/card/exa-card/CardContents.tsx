import React from "react";
import { Platform, View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import { BASE_PRODUCT_ID, CLASSIC_PRODUCT_ID, PLATINUM_PRODUCT_ID } from "@exactly/common/panda";

import CorporateCard from "../../../assets/images/card-corporate.svg";
import BaseCard from "../../../assets/images/card-signature-base.svg";
import SignatureCard from "../../../assets/images/card-signature.svg";
import Card from "../../../assets/images/card.svg";
import { LockKeyhole } from "../../../generated/icons/LockKeyhole";
import { Snowflake } from "../../../generated/icons/Snowflake";
import AnimatedView from "../../shared/AnimatedView";
import Spinner from "../../shared/Spinner";

export default function CardContents({
  disabled,
  frozen,
  revealing,
  productId,
}: {
  disabled: boolean;
  frozen: boolean;
  productId?: string;
  revealing: boolean;
}) {
  const Art =
    productId === PLATINUM_PRODUCT_ID
      ? Card
      : productId === BASE_PRODUCT_ID
        ? BaseCard
        : productId === CLASSIC_PRODUCT_ID
          ? CorporateCard
          : SignatureCard;
  return (
    <View className="size-full">
      <Art
        width="100%"
        height="100%"
        preserveAspectRatio="xMaxYMid"
        {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
      />
      {(disabled || frozen || revealing) && (
        <AnimatedView
          entering={FadeIn}
          exiting={FadeOut}
          className="absolute inset-0 items-start bg-[rgba(0,0,0,0.45)] p-5"
          pointerEvents="none"
        >
          {disabled ? (
            <LockKeyhole size={32} className="text-white" />
          ) : revealing ? (
            <Spinner size="lg" className="text-white" />
          ) : (
            <Snowflake size={32} className="text-white" />
          )}
        </AnimatedView>
      )}
    </View>
  );
}

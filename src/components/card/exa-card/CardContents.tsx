import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { FadeIn, FadeInLeft, FadeInRight, FadeOut, FadeOutLeft, FadeOutRight } from "react-native-reanimated";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { BASE_PRODUCT_ID, CLASSIC_PRODUCT_ID, PLATINUM_PRODUCT_ID } from "@exactly/common/panda";
import { borrowLimit, withdrawLimit } from "@exactly/lib";

import CorporateCard from "../../../assets/images/card-corporate.svg";
import BaseCard from "../../../assets/images/card-signature-base.svg";
import SignatureCard from "../../../assets/images/card-signature.svg";
import Card from "../../../assets/images/card.svg";
import { LockKeyhole } from "../../../generated/icons/LockKeyhole";
import { Snowflake } from "../../../generated/icons/Snowflake";
import cn from "../../../utils/cn";
import useMarkets from "../../../utils/useMarkets";
import AnimatedView from "../../shared/AnimatedView";
import Spinner from "../../shared/Spinner";
import Text from "../../shared/Text";

export default function CardContents({
  isCredit,
  disabled,
  frozen,
  revealing,
  productId,
}: {
  disabled: boolean;
  frozen: boolean;
  isCredit: boolean;
  productId?: string;
  revealing: boolean;
}) {
  const { markets } = useMarkets();
  const {
    t,
    i18n: { language },
  } = useTranslation();

  return (
    <View className={cn("flex-row h-40 justify-between p-4", disabled && "opacity-50")}>
      <View className="size-full justify-between items-start flex-1 z-1">
        {disabled ? (
          <LockKeyhole size={40} strokeWidth={2} className="text-white" />
        ) : revealing ? (
          <Spinner size="lg" className="text-white" />
        ) : frozen ? null : isCredit ? (
          <AnimatedView key="credit" entering={FadeInLeft} exiting={FadeOutLeft}>
            <Text sensitive className="text-white" title maxFontSizeMultiplier={1} numberOfLines={1}>
              {`$${(markets ? Number(borrowLimit(markets, marketUSDCAddress)) / 1e6 : 0).toLocaleString(language, {
                style: "decimal",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
            </Text>
            <View>
              <Text className="text-white" emphasized caption maxFontSizeMultiplier={1}>
                {t("Available balance")}
              </Text>
            </View>
          </AnimatedView>
        ) : (
          <AnimatedView key="debit" entering={FadeInRight} exiting={FadeOutRight}>
            <Text sensitive className="text-white" title maxFontSizeMultiplier={1} numberOfLines={1}>
              {`$${(markets ? Number(withdrawLimit(markets, marketUSDCAddress)) / 1e6 : 0).toLocaleString(language, {
                style: "decimal",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
            </Text>
            <View>
              <Text className="text-white" emphasized caption maxFontSizeMultiplier={1}>
                {t("Available balance")}
              </Text>
            </View>
          </AnimatedView>
        )}
      </View>
      <View className="flex-row absolute justify-end inset-0">
        {productId === PLATINUM_PRODUCT_ID ? (
          <Card
            width="100%"
            height="100%"
            preserveAspectRatio="xMaxYMid"
            {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
          />
        ) : productId === BASE_PRODUCT_ID ? (
          <BaseCard
            width="100%"
            height="100%"
            preserveAspectRatio="xMaxYMid"
            {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
          />
        ) : productId === CLASSIC_PRODUCT_ID ? (
          <CorporateCard
            width="100%"
            height="100%"
            preserveAspectRatio="xMaxYMid"
            {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
          />
        ) : (
          <SignatureCard
            width="100%"
            height="100%"
            preserveAspectRatio="xMaxYMid"
            {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
          />
        )}
      </View>
      {frozen && !disabled && !revealing && (
        <AnimatedView
          entering={FadeIn}
          exiting={FadeOut}
          className="absolute bg-[rgba(0,0,0,0.4)] z-2 inset-0"
          pointerEvents="none"
        >
          <View className="absolute top-4 left-4">
            <Snowflake size={40} strokeWidth={2} className="text-white" />
          </View>
        </AnimatedView>
      )}
    </View>
  );
}

import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import { BASE_PRODUCT_ID, CLASSIC_PRODUCT_ID, PLATINUM_PRODUCT_ID } from "@exactly/common/panda";

import CardContents from "./card-contents";
import cn from "../../../utils/cn";
import useIsBusiness from "../../../utils/use-is-business";

import type { CardDetails } from "../../../utils/server";

export default function ExaCard({
  children,
  className,
  disabled = false,
  revealing,
  frozen,
  onPress,
}: {
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  frozen: boolean;
  onPress?: () => void;
  revealing: boolean;
}) {
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const business = useIsBusiness();
  const product = card?.productId ?? (business ? CLASSIC_PRODUCT_ID : undefined);
  const { t } = useTranslation();
  return (
    <View className="w-full">
      <Pressable
        aria-label={t("Exa Card")}
        className={cn(
          "aspect-[1.4375] web:desktop:aspect-[1.586] w-full overflow-hidden rounded-[20px] transition-transform active:scale-[0.99] web:desktop:dark:ring-1 web:desktop:dark:ring-border",
          product === PLATINUM_PRODUCT_ID
            ? "bg-black"
            : product === BASE_PRODUCT_ID
              ? "bg-base"
              : product === CLASSIC_PRODUCT_ID
                ? "bg-card-business"
                : "bg-card",
          className,
        )}
        onPress={onPress}
      >
        <CardContents disabled={disabled} frozen={frozen} revealing={revealing} productId={product} />
      </Pressable>
      {children}
    </View>
  );
}

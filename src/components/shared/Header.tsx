import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import IconButton from "./IconButton";
import Text from "./Text";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import cn from "../../utils/cn";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";

export default function Header({
  article,
  className,
  onBack,
  title,
  trailing,
}: {
  article?: string;
  className?: string;
  onBack: () => void;
  title: string;
  trailing?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View className={cn("flex-row items-center justify-between gap-3 px-4 py-2", className)}>
      <IconButton icon={ArrowLeft} aria-label={t("Back")} onBack={onBack} />
      <Text subHeadline emphasized role="heading" className="flex-1 text-center" numberOfLines={1}>
        {title}
      </Text>
      {trailing ??
        (article ? (
          <IconButton
            icon={CircleHelp}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle(article).catch(reportError);
            }}
          />
        ) : (
          <View className="size-11" />
        ))}
    </View>
  );
}

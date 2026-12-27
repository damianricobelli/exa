import React from "react";
import { View } from "react-native";

import { useTranslation } from "react-i18next";

import IconButton from "./IconButton";
import Text from "./Text";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";

export default function Header({ article, onBack, title }: { article?: string; onBack: () => void; title: string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center justify-between gap-3 px-4 py-2">
      <IconButton icon={ArrowLeft} aria-label={t("Back")} onBack={onBack} />
      <Text subHeadline emphasized role="heading" className="flex-1 text-center" numberOfLines={1}>
        {title}
      </Text>
      {article ? (
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle(article).catch(reportError);
          }}
        />
      ) : (
        <View className="size-11" />
      )}
    </View>
  );
}

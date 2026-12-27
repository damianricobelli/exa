import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { selectionAsync } from "expo-haptics";

import Skeleton from "./Skeleton";
import Text from "./Text";
import { Copy } from "../../generated/icons/Copy";
import reportError from "../../utils/reportError";
import { toast } from "../../utils/toast";

export default function CopyRow({ label, value }: { label: string; value?: string }) {
  const { t } = useTranslation();
  return (
    <Pressable
      role="button"
      aria-busy={!value}
      aria-label={t("Copy {{value}}", { value: label })}
      disabled={!value}
      className="mx-2 min-h-15 flex-row items-center gap-3 rounded-2xl py-2 pl-3 active:bg-surface web:hover:bg-surface"
      onPress={() => {
        if (!value) return;
        selectionAsync().catch(reportError);
        setStringAsync(value)
          .then(() => {
            toast.success(t("Copied!"), { duration: 1000 });
          })
          .catch(reportError);
      }}
    >
      <View className="flex-1">
        <Text footnote className="text-muted">
          {label}
        </Text>
        {value ? (
          <Text subHeadline className="wrap-anywhere">
            {value}
          </Text>
        ) : (
          <View className="h-6 justify-center">
            <Skeleton width={190} height={16} />
          </View>
        )}
      </View>
      <View className="size-11 items-center justify-center">
        <Copy size={20} className={value ? undefined : "text-subtle"} />
      </View>
    </Pressable>
  );
}

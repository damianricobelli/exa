import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import Skeleton from "./Skeleton";
import Text from "./Text";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { Copy } from "../../generated/icons/Copy";
import reportError from "../../utils/reportError";
import { toast } from "../../utils/toast";

export default function Term({
  copy,
  emphasized,
  label,
  leading,
  loading = false,
  onPress,
  sensitive,
  value,
}: {
  copy?: string;
  emphasized?: boolean;
  label: string;
  leading?: React.ReactNode;
  loading?: boolean;
  onPress?: () => void;
  sensitive?: boolean;
  value: string;
}) {
  const { t } = useTranslation();
  const Icon = copy ? Copy : ChevronRight;
  const press =
    onPress ??
    (copy
      ? () => {
          setStringAsync(copy)
            .then(() => {
              toast.success(t("Copied!"), { duration: 1000 });
            })
            .catch(reportError);
        }
      : undefined);
  return (
    <Pressable
      role={press ? "button" : undefined}
      aria-label={press ? `${label}, ${value}` : undefined}
      disabled={!press}
      className="-mx-3 min-h-12 flex-row items-center justify-between gap-4 rounded-2xl px-3 active:bg-surface"
      onPress={press}
    >
      <Text subHeadline className="text-muted">
        {label}
      </Text>
      <View className="shrink flex-row items-center gap-2">
        {loading ? (
          <Skeleton width={96} height={18} />
        ) : (
          <>
            {leading}
            <Text subHeadline emphasized={emphasized} sensitive={sensitive} className="shrink text-right tabular-nums">
              {value}
            </Text>
          </>
        )}
        {press && !loading && <Icon size={18} />}
      </View>
    </Pressable>
  );
}

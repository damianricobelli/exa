import React, { use } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import Skeleton from "./skeleton";
import Text from "./text";
import { ChevronDown } from "../../generated/icons/chevron-down";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { Copy } from "../../generated/icons/copy";
import { Info } from "../../generated/icons/info";
import cn from "../../utils/cn";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import PaneContext from "../context/pane-context";
import SheetContext from "../context/sheet-context";

export default function Term({
  copy,
  dimmed = false,
  emphasized,
  info,
  label,
  leading,
  loading = false,
  onInfo,
  onPress,
  sensitive,
  value,
}: {
  copy?: string;
  dimmed?: boolean;
  emphasized?: boolean;
  info?: string;
  label: string;
  leading?: React.ReactNode;
  loading?: boolean;
  onInfo?: () => void;
  onPress?: () => void;
  sensitive?: boolean;
  value: string;
}) {
  const { t } = useTranslation();
  const sheet = use(SheetContext);
  const pane = use(PaneContext);
  const inner = pane === "inner" && !sheet;
  const form = pane === "form" && !sheet;
  const Icon = copy ? Copy : form ? ChevronDown : ChevronRight;
  const press =
    onPress ??
    (copy
      ? () => {
          setStringAsync(copy)
            .then(() => {
              toast.success(t("Copied!"));
            })
            .catch(reportError);
        }
      : undefined);
  const className = cn(
    "-mx-3 min-h-12 flex-row items-center justify-between gap-4 rounded-2xl px-3 web:desktop:my-px",
    press && "active:bg-surface web:hover:bg-surface",
    inner && "min-h-10.5",
    form && "min-h-13.5 rounded-control",
  );
  const content = (
    <>
      <View className={cn("flex-row items-center gap-1.5", label.length <= 14 ? "shrink-0" : "shrink")}>
        <Text subHeadline className="shrink text-muted">
          {label}
        </Text>
        {onInfo && (
          <Pressable role="button" aria-label={info} hitSlop={14} className="active:opacity-70" onPress={onInfo}>
            <Info size={16} className="text-subtle" />
          </Pressable>
        )}
      </View>
      <View className={cn("flex-row items-center gap-2", copy || value.length <= 20 ? "shrink-0" : "shrink")}>
        {loading ? (
          <Skeleton width={96} height={18} />
        ) : (
          <>
            {leading}
            <Text
              subHeadline
              emphasized={emphasized}
              sensitive={sensitive}
              numberOfLines={copy ? 1 : undefined}
              className={cn("shrink text-right tabular-nums", dimmed && "text-subtle")}
            >
              {value}
            </Text>
          </>
        )}
        {press && !loading && <Icon size={18} className={form ? "text-subtle" : undefined} />}
      </View>
    </>
  );
  if (!press) {
    return (
      <View accessible={!onInfo} className={className}>
        {content}
      </View>
    );
  }
  return (
    <Pressable role="button" aria-label={`${label}, ${value}`} className={className} onPress={press}>
      {content}
    </Pressable>
  );
}

import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import Footer from "./Footer";
import IconButton from "./IconButton";
import SafeView from "./SafeView";
import Spinner from "./Spinner";
import Text from "./Text";
import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";
import cn from "../../utils/cn";

export default function StatusView({
  children,
  footer,
  note,
  onClose,
  state,
  title,
}: {
  children?: React.ReactNode;
  footer?: React.ReactNode;
  note?: string;
  onClose?: () => void;
  state: "active" | "done" | "failed";
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <SafeView className="size-full bg-background">
      <View className="h-15 flex-row items-center justify-end px-4 web:desktop:hidden">
        {onClose && <IconButton icon={X} aria-label={t("Close")} onClose={onClose} />}
      </View>
      <ScrollView className="flex-1" contentContainerClassName="gap-8 px-5 pt-16 pb-4 web:desktop:pt-12">
        <View className="items-center gap-2.5">
          <View
            className={cn(
              "mb-2 size-18 items-center justify-center rounded-full",
              state === "done" ? "bg-accent" : "bg-surface",
            )}
          >
            {state === "done" ? (
              <Check size={32} className="text-accent-foreground" />
            ) : state === "failed" ? (
              <X size={32} className="text-danger" />
            ) : (
              <Spinner size="lg" className="text-accent" />
            )}
          </View>
          <Text title emphasized role="heading" aria-live="polite" className="text-center">
            {title}
          </Text>
          {!!note && (
            <Text footnote className="max-w-80 text-center text-muted tabular-nums">
              {note}
            </Text>
          )}
        </View>
        {children}
      </ScrollView>
      {!!footer && <Footer>{footer}</Footer>}
    </SafeView>
  );
}

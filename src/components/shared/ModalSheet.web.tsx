import React, { type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView as NativeScrollView, View } from "react-native";

import { Sheet } from "@heroui/react/sheet";

import cn from "../../utils/cn";
import useInsets from "../../utils/useInsets";
import useSheet from "../../utils/useSheet";
import SheetContext from "../context/SheetContext";

import type NativeSheet from "./ModalSheet";

export default function ModalSheet({
  children,
  dismissible = true,
  heightPercent,
  onClose,
  open,
  queued = false,
  scrollsUnderInset = false,
  surface,
}: ComponentProps<typeof NativeSheet>) {
  const { t } = useTranslation();
  const shown = useSheet(open, queued);
  return (
    <Sheet
      isOpen={shown}
      isDismissable={dismissible}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Sheet.Backdrop>
        <Sheet.Content className="sheet-frame rounded-t-[36px]">
          <Sheet.Dialog
            aria-label={t("Details")}
            className={cn(
              "rounded-t-[36px] p-0 shadow-none",
              heightPercent ? "h-dvh" : "max-h-full",
              surface === "black" ? "bg-black" : "bg-background",
            )}
          >
            {dismissible && (
              <button
                type="button"
                aria-label={t("Dismiss")}
                onClick={onClose}
                className="absolute top-0 left-1/2 z-10 flex h-6 w-24 -translate-x-1/2 cursor-pointer items-start justify-center pt-2"
              >
                <span className="h-1 w-9 rounded-full bg-surface-tertiary" />
              </button>
            )}
            <SheetContext value>
              <View className={cn("min-h-0 shrink overflow-hidden", heightPercent && "flex-1")}>
                {children}
                {!scrollsUnderInset && <Inset />}
              </View>
            </SheetContext>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

export function Inset({ offset = 0 }: { offset?: number }) {
  const { bottom } = useInsets();
  return <View className="shrink-0" style={{ height: Math.max(bottom, 32) - offset }} />;
}

export function ScrollView(properties: ComponentProps<typeof NativeScrollView>) {
  return <NativeScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...properties} />;
}

export function Scroll({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView className="shrink">
      {children}
      <Inset />
    </ScrollView>
  );
}

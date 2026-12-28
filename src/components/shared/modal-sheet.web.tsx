import React, { useRef, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView as NativeScrollView, View } from "react-native";

import { Modal } from "@heroui/react/modal";
import { Popover } from "@heroui/react/popover";
import { Sheet } from "@heroui/react/sheet";

import cn from "../../utils/cn";
import trigger from "../../utils/trigger";
import useDesktop from "../../utils/use-desktop";
import useSheet from "../../utils/use-sheet";
import SheetContext from "../context/sheet-context";

import type NativeSheet from "./modal-sheet";

export default function ModalSheet({
  children,
  dismissible = true,
  heightPercent,
  onClose,
  open,
  popover = false,
  queued = false,
  scrollsUnderInset = false,
  surface,
}: ComponentProps<typeof NativeSheet>) {
  const { t } = useTranslation();
  const shown = useSheet(open, queued);
  const desktop = useDesktop();
  const anchorRef = useRef<Element | null>(null);
  const wasRef = useRef(false);
  if (shown !== wasRef.current) {
    if (shown) anchorRef.current = trigger();
    wasRef.current = shown;
  }
  const content = (
    <SheetContext value>
      <View className={cn("min-h-0 shrink overflow-hidden", heightPercent && "flex-1")}>
        {children}
        {!scrollsUnderInset && <Inset />}
      </View>
    </SheetContext>
  );
  function onOpenChange(next: boolean) {
    if (!next) onClose();
  }
  if (desktop && popover) {
    return (
      <Popover isOpen={shown} onOpenChange={onOpenChange}>
        <Popover.Content
          triggerRef={anchorRef}
          placement="bottom start"
          offset={8}
          containerPadding={12}
          className="sheet-scope flex w-max max-w-[min(360px,calc(100vw-24px))] min-w-60 flex-col overflow-hidden rounded-panel bg-background shadow-popover"
        >
          <Popover.Dialog aria-label={t("Details")} className="flex min-h-0 flex-col p-0">
            {content}
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
    );
  }
  if (desktop) {
    return (
      <Modal.Backdrop
        isOpen={shown}
        isDismissable={dismissible}
        isKeyboardDismissDisabled={!dismissible}
        className="bg-black/45"
        onOpenChange={onOpenChange}
      >
        <Modal.Container placement="center" className="data-[entering=true]:[animation-name:rise]! sm:p-8">
          <Modal.Dialog
            aria-label={t("Details")}
            className={cn(
              "sheet-scope w-115 max-w-[calc(100vw-32px)] rounded-dialog p-0 shadow-dialog",
              heightPercent ? "h-160 max-h-full" : "max-h-full",
              surface === "black" ? "bg-black" : "bg-background",
            )}
          >
            {content}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
  return (
    <Sheet isOpen={shown} isDismissable={dismissible} onOpenChange={onOpenChange}>
      <Sheet.Backdrop>
        <Sheet.Content className="inset-x-0! bottom-2! mx-auto max-h-[calc(100dvh-16px)]! w-[calc(100%-16px)]! max-w-[464px]! rounded-[36px]!">
          <Sheet.Dialog
            aria-label={t("Details")}
            className={cn(
              "sheet-scope rounded-[36px] p-0 shadow-none",
              heightPercent ? "h-[calc(100dvh-64px)]!" : "max-h-full",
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
            {content}
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

export function Inset({ offset = 0 }: { offset?: number }) {
  return <View className="shrink-0" style={{ height: Math.max(20, 32 - offset) }} />;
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

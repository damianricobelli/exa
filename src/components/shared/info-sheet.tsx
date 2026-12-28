import React, { use } from "react";
import { View } from "react-native";

import ModalSheet, { Inset, ScrollView } from "./modal-sheet";
import SafeView from "./safe-view";
import SheetHeader from "./sheet-header";
import PaneContext from "../context/pane-context";
import Pane from "../desktop/pane";

export default function InfoSheet({
  children,
  onClose,
  open,
  popover,
  queued,
  title,
}: {
  children: React.ReactNode;
  onClose?: () => void;
  open: boolean;
  popover?: boolean;
  queued?: boolean;
  title: string;
}) {
  const pane = use(PaneContext) === "pane";
  if (pane) {
    return open ? <Pane title={title}>{children}</Pane> : null;
  }
  return (
    <ModalSheet
      popover={popover}
      open={open}
      onClose={() => onClose?.()}
      dismissible={!!onClose}
      queued={queued}
      scrollsUnderInset
    >
      <SafeView className="pt-0 size-full">
        <SheetHeader title={title} compact={popover} onClose={onClose} />
        <ScrollView className="web:max-h-screen">
          <View className="gap-4 px-5 pt-1">{children}</View>
          <Inset offset={12} />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

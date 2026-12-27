import React from "react";
import { View } from "react-native";

import ModalSheet, { Inset, ScrollView } from "./ModalSheet";
import SafeView from "./SafeView";
import SheetHeader from "./SheetHeader";

export default function InfoSheet({
  children,
  onClose,
  open,
  queued,
  title,
}: {
  children: React.ReactNode;
  onClose?: () => void;
  open: boolean;
  queued?: boolean;
  title: string;
}) {
  return (
    <ModalSheet open={open} onClose={() => onClose?.()} dismissible={!!onClose} queued={queued} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <SheetHeader title={title} onClose={onClose} />
        <ScrollView className="web:max-h-screen">
          <View className="gap-4 px-5 pt-1">{children}</View>
          <Inset offset={12} />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

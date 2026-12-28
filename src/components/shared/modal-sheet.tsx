import React, { createContext, use, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Keyboard, ScrollView as NativeScrollView, Platform, useWindowDimensions, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "heroui-native/bottom-sheet";
import { useThemeColor } from "heroui-native/hooks";

import reportError from "../../utils/report-error";
import useCornerRadius from "../../utils/use-corner-radius";
import useInsets from "../../utils/use-insets";
import useSheet from "../../utils/use-sheet";
import SheetContext from "../context/sheet-context";

export default function ModalSheet({
  children,
  dismissible = true,
  heightPercent,
  onClose,
  open,
  queued = false,
  scrollsUnderInset = false,
  surface,
}: {
  children: React.ReactNode;
  dismissible?: boolean;
  heightPercent?: number;
  onClose: () => void;
  open: boolean;
  popover?: boolean; // eslint-disable-line @eslint-react/no-unused-props -- only the web version anchors to its trigger
  queued?: boolean;
  scrollsUnderInset?: boolean;
  surface?: "black";
}) {
  const shown = useSheet(open, queued);
  const sheetRef = useRef<BottomSheetRef>(null);
  const scrollRef = useRef<React.ComponentRef<typeof NativeScrollView>>(null);
  const closingRef = useRef(false);
  const dismissedRef = useRef(false);
  const [mounted, setMounted] = useState(shown);
  const [round, setRound] = useState(0);
  const background = useThemeColor("background");
  const cornerRadius = useCornerRadius();
  if (shown && !mounted) setMounted(true);
  useLayoutEffect(() => {
    if (!shown) return;
    const sheet = sheetRef.current;
    dismissedRef.current = false;
    Keyboard.dismiss();
    return () => {
      if (dismissedRef.current) return;
      closingRef.current = true;
      Keyboard.dismiss();
      sheet?.dismiss().catch(reportError);
    };
  }, [round, shown]);
  if (!mounted) return null;
  return (
    <BottomSheet
      key={round}
      ref={sheetRef}
      initialDetentIndex={0}
      detents={heightPercent ? [heightPercent / 100] : ["auto"]}
      dismissible={dismissible}
      draggable={dismissible}
      grabber={dismissible}
      backgroundColor={surface ?? background}
      cornerRadius={cornerRadius}
      insetAdjustment="never"
      scrollableRef={scrollRef}
      style={heightPercent ? { flex: 1 } : undefined}
      onDidDismiss={() => {
        dismissedRef.current = true;
        setMounted(false);
        setRound(round + 1);
        if (closingRef.current) closingRef.current = false;
        else onClose();
      }}
    >
      <ScrollContext value={scrollRef}>
        <SheetContext value>
          <View accessibilityViewIsModal className={heightPercent ? "flex-1" : "shrink"}>
            {children}
            {!scrollsUnderInset && <Inset />}
          </View>
        </SheetContext>
      </ScrollContext>
    </BottomSheet>
  );
}

const ScrollContext = createContext<React.RefObject<null | React.ComponentRef<typeof NativeScrollView>> | undefined>(
  undefined,
);

export function Inset({ offset = 0 }: { offset?: number }) {
  const { bottom } = useInsets();
  // android's bar covers the whole inset, so nothing can reach into it like it does around the home indicator
  const space = Platform.OS === "android" ? Math.max(bottom + 20, 32) : Math.max(bottom, 32);
  return <View style={{ height: space - offset }} />;
}

export function ScrollView(properties: ComponentProps<typeof NativeScrollView>) {
  return (
    <NativeScrollView
      ref={use(ScrollContext)}
      nestedScrollEnabled
      alwaysBounceVertical={false}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      {...properties}
    />
  );
}

export function Scroll({ children }: { children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  const { top } = useInsets();
  return (
    <ScrollView style={{ maxHeight: height - top }}>
      {children}
      <Inset />
    </ScrollView>
  );
}

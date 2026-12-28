import React, { use, useSyncExternalStore, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, View, type ViewProps } from "react-native";

import { useQuery } from "@tanstack/react-query";

import cn from "../../utils/cn";
import useInsets from "../../utils/use-insets";
import BottomContext from "../context/bottom-context";
import PaneContext from "../context/pane-context";
import SheetContext from "../context/sheet-context";

export default function SafeView({
  children,
  className = "",
  keyboard,
  style,
  ...properties
}: ViewProps & { className?: string; keyboard?: boolean }) {
  const insets = useInsets();
  const sheet = use(SheetContext);
  const pane = use(PaneContext);
  const page = pane === "page" && !sheet;
  const section = pane === "section" && !sheet;
  const bottom = sheet || overrides(className, "pb") ? 0 : insets.bottom;
  return (
    <View
      className={cn(
        "bg-background",
        sheet && "shrink",
        page && "page-column web:desktop:pt-7!",
        className,
        section && "bg-transparent",
      )}
      style={[
        !overrides(className, "pt") && { paddingTop: insets.top },
        !overrides(className, "pb") && { paddingBottom: bottom },
        style,
      ]}
      {...properties}
    >
      <BottomContext value={bottom}>
        {keyboard ? <KeyboardAvoiding>{children}</KeyboardAvoiding> : children}
      </BottomContext>
    </View>
  );
}

function overrides(className: string, edge: "pb" | "pt") {
  return new RegExp(String.raw`(?:^|\s)${Platform.OS === "web" ? "(?:web:)?" : ""}${edge}-`).test(className);
}

function KeyboardAvoiding({ children }: { children: ReactNode }) {
  const { data: banner = 0 } = useQuery<number>({ queryKey: ["banner"] });
  const enabled = useSyncExternalStore(subscribe, () => Platform.OS !== "android" || Keyboard.isVisible());
  return (
    <KeyboardAvoidingView behavior="padding" enabled={enabled} keyboardVerticalOffset={banner} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}

function subscribe(listener: () => void) {
  if (Platform.OS !== "android") return () => undefined;
  const show = Keyboard.addListener("keyboardDidShow", listener);
  const hide = Keyboard.addListener("keyboardDidHide", listener); // HACK https://github.com/facebook/react-native/pull/55855
  return () => {
    show.remove();
    hide.remove();
  };
}

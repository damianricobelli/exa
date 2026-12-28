import React, { use, useEffect, useRef, useSyncExternalStore } from "react";
import { Keyboard, Platform, View, type ViewProps } from "react-native";

import cn from "../../utils/cn";
import { avoid } from "../../utils/toast";
import useInsets from "../../utils/use-insets";
import BottomContext from "../context/bottom-context";
import SheetContext from "../context/sheet-context";

export default function Footer({
  children,
  className,
  fade,
  style,
  ...properties
}: ViewProps & { className?: string; fade?: boolean }) {
  const { bottom } = useInsets();
  const padded = use(BottomContext);
  const sheet = use(SheetContext);
  const typing = useSyncExternalStore(
    subscribe,
    () => keyboard,
    () => false,
  );
  const inset = sheet ? 0 : bottom;
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => (Platform.OS === "web" ? undefined : avoid(viewRef)), []);
  return (
    <View
      ref={viewRef}
      className={cn("page-footer gap-2 px-5 pt-3 web:desktop:pt-6", className)}
      style={[
        {
          paddingBottom: typing ? 12 : Math.max(24, Platform.OS === "android" ? inset + 16 : inset) - padded,
        },
        style,
      ]}
      {...properties}
    >
      {fade && (
        <View
          aria-hidden
          pointerEvents="none"
          className="absolute inset-x-0 -top-8 h-8 bg-linear-to-t from-background to-background/0 web:desktop:hidden"
        />
      )}
      {children}
    </View>
  );
}

let keyboard = false;

function subscribe(listener: () => void) {
  if (Platform.OS === "web") return () => undefined;
  keyboard = Keyboard.isVisible();
  const update = (visible: boolean) => () => {
    keyboard = visible;
    listener();
  };
  const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", update(true));
  const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", update(false));
  return () => {
    show.remove();
    hide.remove();
  };
}

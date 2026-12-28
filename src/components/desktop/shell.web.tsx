import React, { useEffect, useEffectEvent, useState, type ComponentProps } from "react";
import { View } from "react-native";

import Palette from "./palette";
import Sidebar from "./sidebar";
import moveFocus from "../../utils/move-focus";
import queryClient from "../../utils/query-client";
import useDesktop from "../../utils/use-desktop";

import type NativeShell from "./shell";

export default function Shell({ children }: ComponentProps<typeof NativeShell>) {
  const desktop = useDesktop();
  const [searching, setSearching] = useState(false);
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!desktop) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!event.defaultPrevented && moveFocus(event.key === "ArrowDown" ? 1 : -1)) event.preventDefault();
      return;
    }
    if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (searching || !queryClient.getQueryData<number>(["sheets"])) setSearching(!searching);
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      onKey(event);
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
    };
  }, []);
  return (
    <View className="flex-1 flex-row bg-background">
      {desktop && (
        <Sidebar
          onSearch={() => {
            setSearching(true);
          }}
        />
      )}
      <View className="min-w-0 flex-1">{children}</View>
      {desktop && (
        <Palette
          open={searching}
          onClose={() => {
            setSearching(false);
          }}
        />
      )}
    </View>
  );
}

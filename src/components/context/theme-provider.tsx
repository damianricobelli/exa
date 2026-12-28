import React, { useLayoutEffect, type ReactNode } from "react";
import { Platform } from "react-native";

import { StatusBar } from "expo-status-bar";

import { useQuery } from "@tanstack/react-query";
import { Uniwind, useUniwind } from "uniwind";

import { isBase } from "@exactly/common/generated/chain";
import tenants from "@exactly/common/tenants";

import DesignProvider from "./design-provider";

export const isBaseTheme =
  isBase &&
  (Platform.OS !== "web" || (typeof window !== "undefined" && !Object.hasOwn(tenants, window.location.origin)));

if (Platform.OS !== "web" && isBaseTheme) Uniwind.setTheme("base");

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useUniwind();
  const { data: appearance = "system" } = useQuery<"dark" | "light" | "system">({ queryKey: ["settings", "theme"] });
  useLayoutEffect(() => {
    Uniwind.setTheme(isBaseTheme ? "base" : appearance);
  }, [appearance]);
  return (
    <DesignProvider>
      {children}
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
    </DesignProvider>
  );
}

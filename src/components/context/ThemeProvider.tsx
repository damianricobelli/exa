import React, { useLayoutEffect, type ReactNode } from "react";
import { Platform } from "react-native";

import { StatusBar } from "expo-status-bar";

import { Uniwind, useUniwind } from "uniwind";

import { isBase } from "@exactly/common/generated/chain";
import tenants from "@exactly/common/tenants";

import DesignProvider from "./DesignProvider";

export const isBaseTheme =
  isBase &&
  (Platform.OS !== "web" || (typeof window !== "undefined" && !Object.hasOwn(tenants, window.location.origin)));

if (Platform.OS !== "web" && isBaseTheme) Uniwind.setTheme("base");

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useUniwind();
  useLayoutEffect(() => {
    if (isBaseTheme) Uniwind.setTheme("base");
  }, []);
  return (
    <DesignProvider>
      {children}
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
    </DesignProvider>
  );
}

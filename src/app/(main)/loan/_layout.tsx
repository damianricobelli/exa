import React from "react";

import { Stack } from "expo-router";

import useBackgroundColor from "../../../utils/use-background-color";

export default function LoanLayout() {
  useBackgroundColor();
  return <Stack screenOptions={{ headerShown: false }} />;
}

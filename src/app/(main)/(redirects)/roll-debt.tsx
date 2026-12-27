import React from "react";

import { Redirect, useLocalSearchParams } from "expo-router";

export default function RollDebt() {
  const { chainId, maturity } = useLocalSearchParams();
  return <Redirect href={{ pathname: "/pay-mode", params: { chainId, maturity } }} />;
}

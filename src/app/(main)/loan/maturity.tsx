import React from "react";

import { Redirect, useLocalSearchParams } from "expo-router";

export default function LoanMaturity() {
  const params = useLocalSearchParams();
  return <Redirect href={{ pathname: "/loan/amount", params }} />;
}

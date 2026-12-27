import React from "react";

import { Redirect } from "expo-router";

import { marketUSDCAddress } from "@exactly/common/generated/chain";

export default function Loan() {
  return <Redirect href={{ pathname: "/loan/amount", params: { market: marketUSDCAddress } }} />;
}

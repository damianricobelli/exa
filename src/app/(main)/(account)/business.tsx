import React from "react";

import { Redirect } from "expo-router";

import Setup from "../../../components/business/Setup";
import useIsBusiness from "../../../utils/useIsBusiness";

export default function BusinessRoute() {
  return useIsBusiness() ? <Setup /> : <Redirect href="/companies" />;
}

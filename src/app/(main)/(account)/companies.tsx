import React from "react";

import { Redirect } from "expo-router";

import Companies from "../../../components/settings/Companies";
import SettingsFrame from "../../../components/settings/SettingsFrame";
import useIsBusiness from "../../../utils/useIsBusiness";

export default function CompaniesRoute() {
  if (useIsBusiness()) return <Redirect href="/business" />;
  return (
    <SettingsFrame section="business">
      <Companies />
    </SettingsFrame>
  );
}

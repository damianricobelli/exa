import React from "react";

import { Redirect } from "expo-router";

import Companies from "../../../components/settings/companies";
import SettingsFrame from "../../../components/settings/settings-frame";
import useIsBusiness from "../../../utils/use-is-business";

export default function CompaniesRoute() {
  if (useIsBusiness()) return <Redirect href="/business" />;
  return (
    <SettingsFrame section="business">
      <Companies />
    </SettingsFrame>
  );
}

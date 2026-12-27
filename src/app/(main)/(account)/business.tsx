import React from "react";

import { Redirect } from "expo-router";

import Setup from "../../../components/business/Setup";
import SettingsFrame from "../../../components/settings/SettingsFrame";
import useIsBusiness from "../../../utils/useIsBusiness";

export default function BusinessRoute() {
  if (!useIsBusiness()) return <Redirect href="/companies" />;
  return (
    <SettingsFrame section="business">
      <Setup />
    </SettingsFrame>
  );
}

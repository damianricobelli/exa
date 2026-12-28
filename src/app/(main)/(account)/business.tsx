import React from "react";

import { Redirect } from "expo-router";

import Setup from "../../../components/business/setup";
import SettingsFrame from "../../../components/settings/settings-frame";
import useIsBusiness from "../../../utils/use-is-business";

export default function BusinessRoute() {
  if (!useIsBusiness()) return <Redirect href="/companies" />;
  return (
    <SettingsFrame section="business">
      <Setup />
    </SettingsFrame>
  );
}

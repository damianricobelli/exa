import React from "react";

import { Redirect } from "expo-router";

import Identity from "../../../components/settings/Identity";
import SettingsFrame from "../../../components/settings/SettingsFrame";
import useIsBusiness from "../../../utils/useIsBusiness";

export default function IdentityRoute() {
  if (useIsBusiness()) return <Redirect href="/business" />;
  return (
    <SettingsFrame section="identity">
      <Identity />
    </SettingsFrame>
  );
}

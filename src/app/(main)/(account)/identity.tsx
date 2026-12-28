import React from "react";

import { Redirect } from "expo-router";

import Identity from "../../../components/settings/identity";
import SettingsFrame from "../../../components/settings/settings-frame";
import useIsBusiness from "../../../utils/use-is-business";

export default function IdentityRoute() {
  if (useIsBusiness()) return <Redirect href="/business" />;
  return (
    <SettingsFrame section="identity">
      <Identity />
    </SettingsFrame>
  );
}

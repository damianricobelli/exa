import React from "react";

import Identity from "../../../components/settings/Identity";
import SettingsFrame from "../../../components/settings/SettingsFrame";

export default function IdentityRoute() {
  return (
    <SettingsFrame section="identity">
      <Identity />
    </SettingsFrame>
  );
}

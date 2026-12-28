import React from "react";

import Settings from "../../../components/settings/settings";
import SettingsFrame from "../../../components/settings/settings-frame";

export default function SettingsRoute() {
  return (
    <SettingsFrame section="preferences">
      <Settings />
    </SettingsFrame>
  );
}

import React from "react";

import Settings from "../../../components/settings/Settings";
import SettingsFrame from "../../../components/settings/SettingsFrame";

export default function SettingsRoute() {
  return (
    <SettingsFrame section="preferences">
      <Settings />
    </SettingsFrame>
  );
}

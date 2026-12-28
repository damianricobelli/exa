import React from "react";

import SpendingLimits from "../../../components/card/spending-limits";
import SettingsFrame from "../../../components/settings/settings-frame";

export default function CardLimitsRoute() {
  return (
    <SettingsFrame section="limits">
      <SpendingLimits />
    </SettingsFrame>
  );
}

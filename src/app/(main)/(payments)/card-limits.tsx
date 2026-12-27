import React from "react";

import SpendingLimits from "../../../components/card/SpendingLimits";
import SettingsFrame from "../../../components/settings/SettingsFrame";

export default function CardLimitsRoute() {
  return (
    <SettingsFrame section="limits">
      <SpendingLimits />
    </SettingsFrame>
  );
}

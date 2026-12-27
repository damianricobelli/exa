import React from "react";

import Companies from "../../../components/settings/Companies";
import SettingsFrame from "../../../components/settings/SettingsFrame";

export default function CompaniesRoute() {
  return (
    <SettingsFrame section="business">
      <Companies />
    </SettingsFrame>
  );
}

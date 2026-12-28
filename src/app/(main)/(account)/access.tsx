import React from "react";

import Access from "../../../components/settings/access";
import SettingsFrame from "../../../components/settings/settings-frame";

export default function AccessRoute() {
  return (
    <SettingsFrame section="access">
      <Access />
    </SettingsFrame>
  );
}

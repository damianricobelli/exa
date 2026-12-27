import React from "react";

import Access from "../../../components/settings/Access";
import SettingsFrame from "../../../components/settings/SettingsFrame";

export default function AccessRoute() {
  return (
    <SettingsFrame section="access">
      <Access />
    </SettingsFrame>
  );
}

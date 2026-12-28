import React from "react";

import Currency from "../../../components/settings/currency";
import SettingsFrame from "../../../components/settings/settings-frame";

export default function CurrencyRoute() {
  return (
    <SettingsFrame section="currency">
      <Currency />
    </SettingsFrame>
  );
}

import React from "react";

import Currency from "../../../components/settings/Currency";
import SettingsFrame from "../../../components/settings/SettingsFrame";

export default function CurrencyRoute() {
  return (
    <SettingsFrame section="currency">
      <Currency />
    </SettingsFrame>
  );
}

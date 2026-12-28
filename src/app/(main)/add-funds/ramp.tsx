import React from "react";

import AddFunds from "../../../components/add-funds/add-funds";
import Ramp from "../../../components/add-funds/ramp";
import useDesktop from "../../../utils/use-desktop";

export default function RampRoute() {
  return useDesktop() ? (
    <AddFunds>
      <Ramp />
    </AddFunds>
  ) : (
    <Ramp />
  );
}

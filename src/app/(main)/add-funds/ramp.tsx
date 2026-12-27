import React from "react";

import AddFunds from "../../../components/add-funds/AddFunds";
import Ramp from "../../../components/add-funds/Ramp";
import useDesktop from "../../../utils/useDesktop";

export default function RampRoute() {
  return useDesktop() ? (
    <AddFunds>
      <Ramp />
    </AddFunds>
  ) : (
    <Ramp />
  );
}

import React from "react";

import AddFunds from "../../../components/add-funds/add-funds";
import RampOnboard from "../../../components/ramp/ramp-onboard";
import useDesktop from "../../../utils/use-desktop";

export default function OnboardRoute() {
  const onboard = <RampOnboard direction="onramp" />;
  return useDesktop() ? <AddFunds>{onboard}</AddFunds> : onboard;
}

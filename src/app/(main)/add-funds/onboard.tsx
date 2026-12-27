import React from "react";

import AddFunds from "../../../components/add-funds/AddFunds";
import RampOnboard from "../../../components/ramp/RampOnboard";
import useDesktop from "../../../utils/useDesktop";

export default function OnboardRoute() {
  const onboard = <RampOnboard direction="onramp" />;
  return useDesktop() ? <AddFunds>{onboard}</AddFunds> : onboard;
}

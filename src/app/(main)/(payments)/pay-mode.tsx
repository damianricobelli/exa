import React from "react";

import Installments from "../../../components/pay/Installments";
import Pay from "../../../components/pay/Pay";
import useDesktop from "../../../utils/useDesktop";

export default function PayModeRoute() {
  return useDesktop() ? <Installments /> : <Pay />;
}

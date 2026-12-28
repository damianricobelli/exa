import React from "react";

import Installments from "../../../components/pay/installments";
import Pay from "../../../components/pay/pay";
import useDesktop from "../../../utils/use-desktop";

export default function PayModeRoute() {
  return useDesktop() ? <Installments /> : <Pay />;
}

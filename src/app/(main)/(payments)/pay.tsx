import React from "react";

import Installments from "../../../components/pay/installments";
import Repay from "../../../components/pay/repay";
import useDesktop from "../../../utils/use-desktop";

export default function PayRoute() {
  return useDesktop() ? <Installments /> : <Repay />;
}

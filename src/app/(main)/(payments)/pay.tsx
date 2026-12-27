import React from "react";

import Installments from "../../../components/pay/Installments";
import Repay from "../../../components/pay/Repay";
import useDesktop from "../../../utils/useDesktop";

export default function PayRoute() {
  return useDesktop() ? <Installments /> : <Repay />;
}

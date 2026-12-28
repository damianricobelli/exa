import React from "react";

import Amount from "../../../components/send-funds/amount";
import Confirm from "../../../components/send-funds/confirm";
import useDesktop from "../../../utils/use-desktop";

export default function ConfirmRoute() {
  return useDesktop() ? <Amount /> : <Confirm />;
}

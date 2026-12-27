import React from "react";

import Amount from "../../../components/send-funds/Amount";
import Confirm from "../../../components/send-funds/Confirm";
import useDesktop from "../../../utils/useDesktop";

export default function ConfirmRoute() {
  return useDesktop() ? <Amount /> : <Confirm />;
}

import React from "react";

import AddFunds from "../../../components/add-funds/add-funds";
import Status from "../../../components/add-funds/status";
import useDesktop from "../../../utils/use-desktop";

export default function StatusRoute() {
  return useDesktop() ? (
    <AddFunds>
      <Status />
    </AddFunds>
  ) : (
    <Status />
  );
}

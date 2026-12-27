import React from "react";

import AddFunds from "../../../components/add-funds/AddFunds";
import Status from "../../../components/add-funds/Status";
import useDesktop from "../../../utils/useDesktop";

export default function StatusRoute() {
  return useDesktop() ? (
    <AddFunds>
      <Status />
    </AddFunds>
  ) : (
    <Status />
  );
}

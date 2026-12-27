import React from "react";

import AddCrypto from "../../../components/add-funds/AddCrypto";
import AddFunds from "../../../components/add-funds/AddFunds";
import useDesktop from "../../../utils/useDesktop";

export default function AddCryptoRoute() {
  return useDesktop() ? (
    <AddFunds>
      <AddCrypto />
    </AddFunds>
  ) : (
    <AddCrypto />
  );
}

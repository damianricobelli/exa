import React from "react";

import AddCrypto from "../../../components/add-funds/add-crypto";
import AddFunds from "../../../components/add-funds/add-funds";
import useDesktop from "../../../utils/use-desktop";

export default function AddCryptoRoute() {
  return useDesktop() ? (
    <AddFunds>
      <AddCrypto />
    </AddFunds>
  ) : (
    <AddCrypto />
  );
}

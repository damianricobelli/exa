import React from "react";

import Amount from "../../../components/loans/Amount";
import Review from "../../../components/loans/Review";
import useDesktop from "../../../utils/useDesktop";

export default function LoanReviewRoute() {
  return useDesktop() ? <Amount /> : <Review />;
}

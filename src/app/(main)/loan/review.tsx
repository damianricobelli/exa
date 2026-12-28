import React from "react";

import Amount from "../../../components/loans/amount";
import Review from "../../../components/loans/review";
import useDesktop from "../../../utils/use-desktop";

export default function LoanReviewRoute() {
  return useDesktop() ? <Amount /> : <Review />;
}

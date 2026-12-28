import React from "react";

import OfframpAmount from "../../../components/send-funds/offramp-amount";
import OfframpReview from "../../../components/send-funds/offramp-review";
import useDesktop from "../../../utils/use-desktop";

export default function OfframpReviewRoute() {
  return useDesktop() ? <OfframpAmount /> : <OfframpReview />;
}

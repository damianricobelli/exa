import React from "react";

import OfframpAmount from "../../../components/send-funds/OfframpAmount";
import OfframpReview from "../../../components/send-funds/OfframpReview";
import useDesktop from "../../../utils/useDesktop";

export default function OfframpReviewRoute() {
  return useDesktop() ? <OfframpAmount /> : <OfframpReview />;
}

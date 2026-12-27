import React from "react";

import Review from "../../../components/send-funds/Review";
import SendAmount from "../../../components/send-funds/SendAmount";
import useDesktop from "../../../utils/useDesktop";

export default function ReviewRoute() {
  return useDesktop() ? <SendAmount /> : <Review />;
}

import React from "react";

import Review from "../../../components/send-funds/review";
import SendAmount from "../../../components/send-funds/send-amount";
import useDesktop from "../../../utils/use-desktop";

export default function ReviewRoute() {
  return useDesktop() ? <SendAmount /> : <Review />;
}

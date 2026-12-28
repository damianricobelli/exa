import React from "react";

import { CircleX } from "../../generated/icons/circle-x";
import { ClockAlert } from "../../generated/icons/clock-alert";
import { Import } from "../../generated/icons/import";
import { QrCode } from "../../generated/icons/qr-code";

import type payState from "./pay-state";

export default function PayIcon({ state, size }: { size: number; state: ReturnType<typeof payState> }) {
  switch (state) {
    case "refunded":
      return <Import size={size} className="text-success" />;
    case "failed":
    case "refundFailed":
      return <CircleX size={size} className="text-danger" />;
    case "processing":
    case "refunding":
      return <ClockAlert size={size} className="text-warning-soft-foreground" />;
    case "completed":
      return <QrCode size={size} className="text-foreground" />;
  }
}

import React from "react";
import { View } from "react-native";

import PaymentRow from "./PaymentRow";
import Separator from "../shared/Separator";
import Skeleton from "../shared/Skeleton";

export default function PaymentList({
  limit,
  onSelect,
  past,
}: {
  limit?: number;
  onSelect: (maturity: number) => void;
  past: number[] | undefined;
}) {
  if (!past) {
    return (
      <View>
        {Array.from({ length: limit ?? 3 }, (_, index) => (
          <React.Fragment key={index}>
            {index > 0 && <Separator className="border-border mx-4" />}
            <Skeleton height={64} width="100%" radius={8} />
          </React.Fragment>
        ))}
      </View>
    );
  }
  return (
    <View role="list">
      {past.slice(0, limit).map((maturity, index) => (
        <React.Fragment key={maturity}>
          {index > 0 && <Separator className="border-border mx-4" />}
          <PaymentRow maturity={maturity} onSelect={onSelect} />
        </React.Fragment>
      ))}
    </View>
  );
}

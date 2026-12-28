import React from "react";
import { View } from "react-native";

import Term from "../shared/term";

import type { BankDetail } from "../../utils/bank-details";

export default function BankDetails({ details }: { details: BankDetail[] }) {
  if (details.length === 0) return null;
  return (
    <View>
      {details.map(({ copy, label, value }) => (
        <Term key={label} copy={copy} label={label} value={value} />
      ))}
    </View>
  );
}

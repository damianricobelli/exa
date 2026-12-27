import React from "react";
import { View } from "react-native";

import Term from "../shared/Term";

import type { BankDetail } from "../../utils/bankDetails";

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

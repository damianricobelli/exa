import React from "react";

import { useLocalSearchParams } from "expo-router";

import Pay from "../../../components/qr/pay";

export default function PayRoute() {
  const { qr } = useLocalSearchParams();
  return <Pay key={String(qr)} />;
}

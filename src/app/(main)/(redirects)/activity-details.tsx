import React from "react";

import { Redirect, useLocalSearchParams } from "expo-router";

export default function ActivityDetails() {
  const { id } = useLocalSearchParams();
  return <Redirect href={{ pathname: "/activity", params: { activity: id } }} />;
}

import React from "react";

import { Redirect, useLocalSearchParams } from "expo-router";

export default function Receiver() {
  const params = useLocalSearchParams();
  return <Redirect href={{ pathname: "/send-funds", params }} />;
}

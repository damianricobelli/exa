import React from "react";
import { View } from "react-native";

import { Redirect, useLocalSearchParams } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import scheduleHref from "../../../utils/schedule-href";
import { schedulesOptions } from "../../../utils/schedules";

export default function Scheduled() {
  const { id } = useLocalSearchParams();
  const { data: schedules, isFetching } = useQuery({ ...schedulesOptions, staleTime: 0 });
  const schedule = schedules?.find((item) => item.id === id);
  if (isFetching && !schedule?.dueAt) return <View className="flex-1 bg-background" />;
  return <Redirect href={schedule ? scheduleHref(schedule) : "/transfer"} />;
}

import React, { useEffect } from "react";
import { View } from "react-native";

import { Stack } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import Intro from "../../components/business/Intro";
import Shell from "../../components/desktop/Shell";
import Spinner from "../../components/shared/Spinner";
import { enablePrompt } from "../../utils/onesignal";
import useBackgroundColor from "../../utils/useBackgroundColor";
import useBeginKYC from "../../utils/useBeginKYC";
import useEvents from "../../utils/useEvents";
import useIsBusiness from "../../utils/useIsBusiness";

import type { KYCStatus } from "../../utils/server";

export const unstable_settings = { anchor: "(tabs)" };

export default function AppLayout() {
  const business = useIsBusiness();
  useBackgroundColor();
  useEvents();
  const { mutate: beginKYC, isPending: beginning } = useBeginKYC();
  useEffect(() => {
    enablePrompt();
  }, []);
  const { data, isPending } = useQuery<KYCStatus>({ queryKey: ["kyc", "status"], enabled: business });
  if (business && isPending) {
    return (
      <View className="size-full justify-center items-center bg-background">
        <Spinner size="lg" className="text-foreground" />
      </View>
    );
  }
  if (business && data && "code" in data && data.code === "not started")
    return <Intro beginKYC={beginKYC} beginning={beginning} />;
  return (
    <Shell>
      <Stack screenOptions={{ headerShown: false }} />
    </Shell>
  );
}

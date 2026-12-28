import React, { useEffect } from "react";

import { Stack } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import Intro from "../../components/business/intro";
import IntroLoading from "../../components/business/intro-loading";
import PageLoading from "../../components/desktop/page-loading";
import Shell from "../../components/desktop/shell";
import boot, { remembered } from "../../utils/boot";
import { enablePrompt } from "../../utils/onesignal";
import preloadRoutes from "../../utils/preload-routes";
import useBackgroundColor from "../../utils/use-background-color";
import useBeginKYC from "../../utils/use-begin-kyc";
import useEvents from "../../utils/use-events";
import useIsBusiness from "../../utils/use-is-business";

import type { KYCStatus } from "../../utils/server";

export const unstable_settings = { anchor: "(tabs)" };

export default function AppLayout() {
  const business = useIsBusiness();
  useBackgroundColor();
  useEvents();
  const { mutate: beginKYC, isPending: beginning } = useBeginKYC();
  useEffect(() => {
    enablePrompt();
    preloadRoutes();
  }, []);
  const { data, isFetched } = useQuery<KYCStatus>({ queryKey: ["kyc", "status"], enabled: business });
  const loading = business && !isFetched;
  const introducing = business && !!data && "code" in data && data.code === "not started";
  useEffect(() => {
    if (!loading) boot({ account: introducing ? undefined : business ? "business" : "personal" });
  }, [business, introducing, loading]);
  if (introducing) return <Intro beginKYC={beginKYC} beginning={beginning} />;
  if (loading && !remembered()) return <IntroLoading />;
  return <Shell>{loading ? <PageLoading /> : <Stack screenOptions={{ headerShown: false }} />}</Shell>;
}

import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import CardActivity from "./CardActivity";
import DeclinedActivity from "./DeclinedActivity";
import PayActivity from "./PayActivity";
import ReceivedActivity from "./ReceivedActivity";
import RepayActivity from "./RepayActivity";
import SentActivity from "./SentActivity";
import { ArrowLeft } from "../../../generated/icons/ArrowLeft";
import { Headset } from "../../../generated/icons/Headset";
import { present } from "../../../utils/intercom";
import queryClient from "../../../utils/queryClient";
import reportError from "../../../utils/reportError";
import ResultView from "../../shared/ResultView";
import IconButton from "../../shared/IconButton";
import SafeView from "../../shared/SafeView";
import ExaSpinner from "../../shared/Spinner";
import Button from "../../shared/StyledButton";
import Text from "../../shared/Text";

import type { Activity } from "../../../utils/server";

export default function ActivityDetails() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    data: activity,
    isPending,
    isFetching,
    isPlaceholderData,
    isError,
    refetch,
  } = useQuery<Activity>({
    queryKey: ["activity"],
    staleTime: 0,
    placeholderData: () => queryClient.getQueryData<Activity>(["activity", "card"]),
  });
  const item = activity?.find((entry) => entry.id === id);
  if (!item && (isPending || isFetching || isPlaceholderData)) {
    return (
      <SafeView className="size-full p-4">
        <Back />
        <View className="flex-1 justify-center items-center">
          <ExaSpinner />
        </View>
      </SafeView>
    );
  }
  if (!item && isError) {
    return (
      <SafeView className="size-full p-4">
        <Back />
        <View className="flex-1 justify-center items-center gap-4">
          <Text className="text-center text-muted" subHeadline>
            {t("Couldn't load this activity. Please try again.")}
          </Text>
          <Button
            variant="outline"
            onPress={() => {
              refetch().catch(reportError);
            }}
          >
            <Button.Label>{t("Retry")}</Button.Label>
          </Button>
        </View>
      </SafeView>
    );
  }
  if (!item) return <Redirect href="/(main)/(home)" />;
  return (
    <ResultView stickyHeader>
      <Back />
      {item.type === "card" && <CardActivity item={item} />}
      {item.type === "pay" && <PayActivity item={item} />}
      {item.type === "received" && <ReceivedActivity item={item} activity={activity} />}
      {item.type === "repay" && <RepayActivity item={item} />}
      {item.type === "sent" && <SentActivity item={item} />}
      {item.type === "panda" &&
        (item.status === "declined" ? <DeclinedActivity item={item} /> : <CardActivity item={item} />)}
      <Button
        variant="outline"
        className="self-end mt-4 mb-6"
        onPress={() => {
          present().catch(reportError);
        }}
      >
        <Button.Label>{t("Contact support")}</Button.Label>
      </Button>
    </ResultView>
  );
}

function Back() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <IconButton
      className="self-start"
      icon={ArrowLeft}
      aria-label={t("Back")}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.dismissTo("/(main)/(home)");
        }
      }}
    />
  );
}

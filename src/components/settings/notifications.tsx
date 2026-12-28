import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";

import { marketUSDCAddress } from "@exactly/common/generated/chain";

import { ArrowDownToLine } from "../../generated/icons/arrow-down-to-line";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { Bell } from "../../generated/icons/bell";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import { manage } from "../../utils/onesignal";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { getNotificationPreferences, updateNotificationPreferences } from "../../utils/server";
import useBack from "../../utils/use-back";
import useMarkets from "../../utils/use-markets";
import Group, { GroupRow } from "../shared/group";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import Spinner from "../shared/spinner";
import Button from "../shared/styled-button";
import Switch from "../shared/switch";
import Text from "../shared/text";

import type { NotificationPreferences } from "../../utils/server";

export default function Notifications() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { markets } = useMarkets();
  const {
    data: preferences,
    isError,
    isFetching,
    refetch,
  } = useQuery({ queryKey: preferencesKey, queryFn: getNotificationPreferences });
  const { mutate: change } = useMutation({
    mutationKey: preferencesKey,
    scope: { id: "notification preferences" },
    mutationFn: updateNotificationPreferences,
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: preferencesKey });
      queryClient.setQueryData<NotificationPreferences>(preferencesKey, (old) => old && { ...old, ...changes });
    },
    onError: (error) => {
      reportError(error);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: preferencesKey }) > 1) return;
      queryClient.invalidateQueries({ queryKey: preferencesKey }).catch(reportError);
    },
    meta: { toast: () => [t("We couldn't save the change. Please try again.")] },
  });
  const penaltyRate = markets?.find(({ market }) => market === marketUSDCAddress)?.penaltyRate;
  const rows = [
    {
      icon: ArrowUpRight,
      key: "transfers",
      subtitle: t("When it leaves and when it arrives"),
      title: t("Transfers you make"),
    },
    {
      icon: CalendarCheck,
      key: "maturities",
      subtitle:
        preferences?.maturities === false && penaltyRate
          ? t("If you pay late, {{rate}} is added per day.", {
              rate: (Number(penaltyRate * 86_400n) / 1e18).toLocaleString(language, {
                style: "percent",
                maximumFractionDigits: 2,
              }),
            })
          : t("24 hours and 1 hour before the due date"),
      title: t("Installments about to be due"),
    },
    {
      icon: ArrowDownToLine,
      key: "deposits",
      subtitle: t("When you receive money or a purchase is refunded"),
      title: t("Deposits and refunds"),
    },
  ] as const;
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Notifications")}
        onBack={() => {
          back(() => {
            router.replace("/settings");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-12" showsVerticalScrollIndicator={false}>
        {preferences ? (
          <Group
            className="mt-0"
            note={t(
              "We always let you know if something fails, if a purchase is declined or if there's something you need to do.",
            )}
          >
            {rows.map(({ key, ...row }) => (
              <GroupRow
                key={key}
                role="switch"
                aria-checked={preferences[key]}
                trailing={<Switch checked={preferences[key]} />}
                onPress={() => {
                  change({ [key]: !preferences[key] });
                }}
                {...row}
              />
            ))}
          </Group>
        ) : isError && !isFetching ? (
          <View className="gap-4">
            <Text subHeadline className="text-muted">
              {t("We couldn't load your notifications. Please try again.")}
            </Text>
            <Button
              variant="secondary"
              onPress={() => {
                refetch().catch(reportError);
              }}
            >
              <Button.Label>{t("Try again")}</Button.Label>
            </Button>
          </View>
        ) : (
          <View className="h-52 items-center justify-center">
            <Spinner />
          </View>
        )}
        {Platform.OS !== "web" && (
          <Group>
            <GroupRow
              icon={Bell}
              title={t("Phone permission")}
              onPress={() => {
                manage().catch(reportError);
              }}
            />
          </Group>
        )}
      </ScrollView>
    </SafeView>
  );
}

const preferencesKey = ["settings", "notifications"];

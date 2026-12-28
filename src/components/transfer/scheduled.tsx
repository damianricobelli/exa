import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";

import { Trash2 } from "../../generated/icons/trash-2";
import { formatFiat } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import scheduleHref from "../../utils/schedule-href";
import { schedulesOptions, whenLabel } from "../../utils/schedules";
import { cancelSchedule, type Schedule } from "../../utils/server";
import { toast } from "../../utils/toast";
import usd from "../../utils/usd";
import Avatar from "../shared/avatar";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Section from "../shared/section";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Scheduled() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { data: schedules } = useQuery(schedulesOptions);
  const [chosen, setChosen] = useState<Schedule>();
  const [open, setOpen] = useState(false);
  const { mutate: cancel, isPending: canceling } = useMutation({
    mutationFn: cancelSchedule,
    onSuccess: (_, id) => {
      queryClient.setQueryData(schedulesOptions.queryKey, (old) => old?.filter((item) => item.id !== id));
      setOpen(false);
      toast.success(t("Transfer canceled"), { icon: Trash2 });
    },
    onError: (error) => {
      reportError(error);
    },
    meta: { toast: () => [t("Couldn't cancel the transfer. Please try again.")] },
  });
  function amountOf({ amount, currency, kind }: Schedule) {
    if (kind === "bank") return formatFiat(parseAmount(amount), language, currency);
    return currency === "USDC"
      ? usd(Number(amount), language)
      : `${Number(amount).toLocaleString(language, { maximumFractionDigits: 8 })} ${currency}`;
  }
  function detailOf(schedule: Schedule) {
    return schedule.dueAt ? t("Waiting for your passkey") : whenLabel(schedule, t, language);
  }
  return (
    <>
      {!!schedules?.length && (
        <Section title={t("Scheduled")}>
          <View className="pt-2">
            {schedules.map((schedule) => (
              <Row
                key={schedule.id}
                leading={<Avatar name={schedule.recipient} currency={schedule.currency} />}
                title={schedule.recipient}
                subtitle={
                  <Text footnote className="text-muted" numberOfLines={2}>
                    {detailOf(schedule)}
                  </Text>
                }
                value={amountOf(schedule)}
                sensitive
                trailing={null}
                onPress={() => {
                  setChosen(schedule);
                  setOpen(true);
                }}
              />
            ))}
          </View>
        </Section>
      )}
      <InfoSheet
        open={open}
        title={chosen?.recipient ?? ""}
        onClose={() => {
          setOpen(false);
        }}
      >
        {chosen && (
          <>
            <View className="items-center gap-1 pt-2 pb-5">
              <Text emphasized numberOfLines={1} adjustsFontSizeToFit className="text-[36px] leading-11 tabular-nums">
                {amountOf(chosen)}
              </Text>
              <Text footnote className="text-center text-muted">
                {detailOf(chosen)}
              </Text>
            </View>
            <View className="gap-2">
              <Button
                onPress={() => {
                  setOpen(false);
                  router.navigate(scheduleHref(chosen));
                }}
              >
                <Button.Label>{chosen.dueAt ? t("Review transfer") : t("Change or send now")}</Button.Label>
              </Button>
              <Button
                variant="secondary"
                loading={canceling}
                onPress={() => {
                  cancel(chosen.id);
                }}
              >
                <Button.Label className="text-danger">{t("Cancel transfer")}</Button.Label>
              </Button>
            </View>
          </>
        )}
      </InfoSheet>
    </>
  );
}

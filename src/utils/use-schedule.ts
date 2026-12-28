import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";

import queryClient from "./query-client";
import reportError from "./report-error";
import { schedulesOptions, type When } from "./schedules";
import { APIError, changeSchedule, completeSchedule, createSchedule, type Schedule } from "./server";
import { toast } from "./toast";
import { CalendarCheck } from "../generated/icons/calendar-check";

export default function useSchedule() {
  const { t } = useTranslation();
  const router = useRouter();
  const { scheduled } = useLocalSearchParams();
  const id = typeof scheduled === "string" ? scheduled : undefined;
  const { data: current } = useQuery({
    ...schedulesOptions,
    enabled: !!id,
    select: (schedules) => schedules.find((item) => item.id === id),
  });
  const [chosen, setChosen] = useState<null | When>();
  const when = chosen === undefined ? (current && !current.dueAt ? current : undefined) : (chosen ?? undefined);
  const { mutate: save, isPending: saving } = useMutation({
    mutationFn: (send: Pick<Schedule, "amount" | "currency" | "kind" | "recipient"> & { params: object }) => {
      if (!when) throw new Error("no date");
      const { frequency, nextAt } = when;
      const input = {
        ...send,
        frequency,
        nextAt,
        params: Object.fromEntries(
          Object.entries(send.params).flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : [])),
        ),
      };
      return id ? changeSchedule(id, input) : createSchedule(input);
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(schedulesOptions.queryKey, (old = []) =>
        [...old.filter((item) => item.id !== saved.id), saved].sort((a, b) => a.nextAt.localeCompare(b.nextAt)),
      );
      router.dismissTo({ pathname: "/transfer", params: { scheduled: `${saved.id}:${Date.now()}` } });
      toast.success(id ? t("Transfer updated") : t("Transfer scheduled"), { icon: CalendarCheck });
    },
    onError: (error) => {
      reportError(error);
    },
    meta: {
      toast: (error) => [
        error instanceof APIError && error.text === "schedule limit"
          ? t("You reached the limit of scheduled transfers.")
          : t("Couldn't schedule the transfer. Please try again."),
      ],
    },
  });
  const { mutate: finish } = useMutation({
    mutationFn: completeSchedule,
    onError: (error) => {
      reportError(error);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: schedulesOptions.queryKey }),
  });
  return {
    complete: () => {
      if (id) finish(id);
    },
    destination: current?.params.destination,
    editing: !!id,
    save,
    saving,
    setWhen: setChosen,
    when,
  };
}

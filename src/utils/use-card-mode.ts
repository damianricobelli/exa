import { useTranslation } from "react-i18next";

import { useMutation, useQuery } from "@tanstack/react-query";

import queryClient from "./query-client";
import { cardModeMutationOptions, type CardDetails } from "./server";
import { toast } from "./toast";
import useCardInstallments from "./use-card-installments";

export default function useCardMode() {
  const { t } = useTranslation();
  const { max } = useCardInstallments();
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const { mutate } = useMutation({
    ...cardModeMutationOptions,
    onSuccess: (_data, mode) => {
      toast.success(mode === 0 ? t("Pay Now selected") : t("Installments selected", { count: mode }));
    },
    meta: { toast: () => [t("Failed to update pay mode")] },
  });
  return {
    mode: card?.mode ?? 0,
    select: (selected: number) => {
      const mode = Math.min(selected, max);
      const pending = queryClient
        .getMutationCache()
        .findAll({ mutationKey: cardModeMutationOptions.mutationKey, status: "pending" });
      if (pending.at(-1)?.state.variables === mode) return;
      mutate(mode);
    },
  };
}

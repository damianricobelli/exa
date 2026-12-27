import React from "react";
import { useTranslation } from "react-i18next";

import Steps from "./Steps";
import useNow from "../../utils/useNow";
import waitOf from "../../utils/waitOf";

export default function TransferSteps({
  delivery,
  hold,
  note,
  unlock,
}: {
  delivery: React.ComponentProps<typeof Steps>["steps"][number];
  hold: "active" | "done" | "failed";
  note?: string;
  unlock?: bigint;
}) {
  const { t } = useTranslation();
  const active = hold === "active";
  const now = useNow(active && unlock !== undefined);
  const wait = active && unlock !== undefined ? waitOf(unlock, now, t) : undefined;
  return (
    <Steps
      steps={[
        { title: t("Confirmed"), state: "done" },
        {
          title: t("Exa's required wait"),
          detail: active
            ? wait?.late
              ? t("It's taking longer than usual. You don't need to do anything.")
              : (note ?? t("The money stays in your account until then. You can close the app."))
            : undefined,
          state: hold,
          value: wait?.text,
        },
        delivery,
      ]}
    />
  );
}

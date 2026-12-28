import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import WhenSheet from "./when-sheet";
import { whenLabel, type When } from "../../utils/schedules";
import Term from "../shared/term";

export default function WhenTerm({ onChange, when }: { onChange: (when: null | When) => void; when?: When }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Term
        label={t("When")}
        value={when ? whenLabel(when, t, language) : t("Now")}
        onPress={() => {
          setOpen(true);
        }}
      />
      <WhenSheet
        open={open}
        when={when}
        onChange={onChange}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

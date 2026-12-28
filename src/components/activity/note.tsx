import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import queryClient from "../../utils/query-client";
import Input from "../shared/input";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

export default function Note({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: notes } = useQuery<Record<string, string>>({ queryKey: ["settings", "notes"] });
  const [draft, setDraft] = useState<string>();
  const note = notes?.[id];
  if (draft === undefined) {
    return (
      <Term
        label={t("Note")}
        value={note ?? t("Add")}
        onPress={() => {
          setDraft(note ?? "");
        }}
      />
    );
  }
  function save() {
    queryClient.setQueryData<Record<string, string>>(["settings", "notes"], ({ [id]: _, ...rest } = {}) =>
      draft?.trim() ? { ...rest, [id]: draft.trim() } : rest,
    );
    setDraft(undefined);
  }
  return (
    <View className="gap-2 pt-2">
      <Text subHeadline>{t("Note, only you can see it")}</Text>
      <Input
        ref={focus}
        aria-label={t("Note, only you can see it")}
        maxLength={60}
        autoComplete="off"
        enterKeyHint="done"
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={save}
      />
      <Button variant="secondary" className="mt-2" onPress={save}>
        <Button.Label>{t("Save note")}</Button.Label>
      </Button>
    </View>
  );
}

function focus(input: null | { focus: () => void }) {
  input?.focus();
}

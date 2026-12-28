import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import Page from "./page";
import Pane from "./pane";
import Split, { Sticky } from "./split";
import useBack from "../../utils/use-back";
import PaneContext from "../context/pane-context";

import type { Topic } from "../shared/topic-sheet";

export default function SendPage({
  children,
  footer,
  form,
  options,
  title,
  topic,
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
  form: React.ReactNode;
  options?: React.ReactNode;
  title?: string;
  topic?: Topic;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  return (
    <Page
      title={title ?? t("Send", { context: "home" })}
      topic={topic}
      onBack={() => {
        back(() => {
          router.replace("/send-funds");
        });
      }}
    >
      <Split
        layout="flow"
        aside={
          <Sticky>
            <Pane title={t("Summary")}>
              <View className="min-h-82 gap-3">{children}</View>
              <View className="gap-2 pt-1">{footer}</View>
            </Pane>
          </Sticky>
        }
      >
        <View className="px-5">
          {form}
          <PaneContext value="form">{options}</PaneContext>
        </View>
      </Split>
    </Page>
  );
}

export function Fields({ children, message }: { children: React.ReactNode; message?: React.ReactNode }) {
  return (
    <>
      <View className="gap-1">{children}</View>
      <View className="min-h-10.5 px-1 pt-2.5">{message}</View>
    </>
  );
}

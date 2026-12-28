import React, { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { Headset } from "../../generated/icons/Headset";
import { Search } from "../../generated/icons/Search";
import cn from "../../utils/cn";
import { present, presentCollection } from "../../utils/intercom";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import searchText from "../../utils/searchText";
import useBack from "../../utils/useBack";
import useDesktop from "../../utils/useDesktop";
import useIsBusiness from "../../utils/useIsBusiness";
import PaneContext from "../context/PaneContext";
import Page from "../desktop/Page";
import Split, { Sticky } from "../desktop/Split";
import EmptyState from "../shared/EmptyState";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Button from "../shared/StyledButton";
import TextButton from "../shared/TextButton";
import TopicSheet, { useTopics, type Topic } from "../shared/TopicSheet";

export default function Help() {
  const { t } = useTranslation();
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
  const [search, setSearch] = useState("");
  const query = searchText(useDeferredValue(search));
  const [selected, setSelected] = useState<Topic>("networks");
  const [open, setOpen] = useState(false);
  const topics = useTopics();
  const business = useIsBusiness();
  const matches = listed.filter((topic) =>
    [topics[topic].title, ...topics[topic].paragraphs].some((text) => searchText(text).includes(query)),
  );
  const searchField = (
    <SearchInput
      className="mx-5 mt-4 web:desktop:mt-0"
      aria-label={t("Search help")}
      placeholder={t("Search help")}
      value={search}
      onChangeText={setSearch}
    />
  );
  const empty = matches.length === 0 && (
    <EmptyState icon={Search} title={t("No results")} description={t("Support can help you with that.")}>
      <TextButton
        footnote
        onPress={() => {
          setSearch("");
        }}
      >
        {t("Clear search")}
      </TextButton>
    </EmptyState>
  );
  const center = (
    <View className="mt-2 web:desktop:mt-4 web:desktop:px-5">
      <TextButton
        footnote
        align={desktop ? "start" : "center"}
        onPress={() => {
          (business ? presentCollection("19829680") : openBrowser("https://help.exactly.app")).catch(reportError);
        }}
      >
        {t("See the whole help center")}
      </TextButton>
    </View>
  );
  const support = (
    <Button
      variant="secondary"
      onPress={() => {
        present().catch(reportError);
      }}
    >
      <Headset size={20} />
      <Button.Label>{t("Talk to support")}</Button.Label>
    </Button>
  );
  const shown = matches.find((topic) => topic === selected) ?? matches[0];
  if (desktop)
    return (
      <Page title={t("Help")} trailing={support}>
        <Split
          layout="half"
          aside={
            shown && (
              <Sticky>
                <PaneContext value="pane">
                  <TopicSheet open topic={shown} onClose={() => undefined} />
                </PaneContext>
              </Sticky>
            )
          }
        >
          {searchField}
          <View className="mt-3">
            {matches.map((topic) => (
              <Row
                key={topic}
                aria-current={topic === shown || undefined}
                className={cn("min-h-13 web:desktop:min-h-13 rounded-[14px]", topic === shown && "bg-surface")}
                title={topics[topic].title}
                trailing={null}
                onPress={() => {
                  setSelected(topic);
                }}
              />
            ))}
            {empty}
          </View>
          {center}
        </Split>
      </Page>
    );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Help")}
        onBack={() => {
          back(() => {
            router.replace("/settings");
          });
        }}
      />
      {searchField}
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow pt-3"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {matches.map((topic) => (
          <Row
            key={topic}
            title={topics[topic].title}
            onPress={() => {
              setSelected(topic);
              setOpen(true);
            }}
          />
        ))}
        {empty}
        {center}
      </ScrollView>
      <Footer>{support}</Footer>
      <TopicSheet
        open={open}
        topic={selected}
        onClose={() => {
          setOpen(false);
        }}
      />
    </SafeView>
  );
}

const listed = [
  "networks",
  "deposits",
  "yield",
  "fees",
  "installments",
  "collateral",
  "loan",
  "stocks",
  "local-currency",
  "passkey",
] as const satisfies readonly Topic[];

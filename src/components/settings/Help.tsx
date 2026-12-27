import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { Headset } from "../../generated/icons/Headset";
import { Search } from "../../generated/icons/Search";
import { present } from "../../utils/intercom";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import searchText from "../../utils/searchText";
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
  const router = useRouter();
  const [search, setSearch] = useState("");
  const query = searchText(search);
  const [selected, setSelected] = useState<Topic>("networks");
  const [open, setOpen] = useState(false);
  const topics = useTopics();
  const matches = listed.filter((topic) =>
    [topics[topic].title, ...topics[topic].paragraphs].some((text) => searchText(text).includes(query)),
  );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Help")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/settings");
        }}
      />
      <SearchInput
        className="mx-5 mt-4"
        aria-label={t("Search help")}
        placeholder={t("Search help")}
        value={search}
        onChangeText={setSearch}
      />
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
        {matches.length === 0 && (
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
        )}
        <View className="mt-2">
          <TextButton
            footnote
            onPress={() => {
              openBrowser("https://help.exactly.app").catch(reportError);
            }}
          >
            {t("See the whole help center")}
          </TextButton>
        </View>
      </ScrollView>
      <Footer>
        <Button
          variant="secondary"
          onPress={() => {
            present().catch(reportError);
          }}
        >
          <Headset size={20} />
          <Button.Label>{t("Talk to support")}</Button.Label>
        </Button>
      </Footer>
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

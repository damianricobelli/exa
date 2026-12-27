import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { ThumbsUp } from "../../generated/icons/ThumbsUp";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function EducationSheet({
  article,
  children,
  onClose,
  open,
  title,
}: {
  article: string;
  children: React.ReactNode;
  onClose: () => void;
  open: boolean;
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <ScrollView showsVerticalScrollIndicator={false} className="web:max-h-screen">
        <SafeView className="bg-background px-6 web:pt-10">
          <View className="gap-6">
            <Text emphasized headline>
              {title}
            </Text>
            {children}
            <Button onPress={onClose}>
              <Button.Label>{t("Got it!")}</Button.Label>
            </Button>
            <Pressable
              onPress={() => {
                presentArticle(article).catch(reportError);
              }}
            >
              <Text emphasized footnote className="text-link text-center">
                {t("Learn more")}
              </Text>
            </Pressable>
          </View>
        </SafeView>
        <Inset />
      </ScrollView>
    </ModalSheet>
  );
}

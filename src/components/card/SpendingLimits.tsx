import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import SpendingLimit from "./SpendingLimit";
import { Plus } from "../../generated/icons/Plus";
import InfoAlert from "../shared/InfoAlert";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function SpendingLimits({
  open,
  onClose,
  increase,
  limit,
  spent,
  pending,
  processing,
  title,
}: {
  increase: () => void;
  limit?: number;
  onClose: () => void;
  open: boolean;
  pending: boolean;
  processing: boolean;
  spent: number;
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <ScrollView className="web:max-h-screen">
          <View className="size-full flex-1">
            <View className="flex-1 p-4 pb-0">
              <View className="gap-5">
                <View className="gap-4">
                  <Text emphasized headline>
                    {t("Spending limits")}
                  </Text>
                  <Text className="text-muted" subHeadline>
                    {t("Track your spending and see how much you’ve spent with your Exa Card so far.")}
                  </Text>
                </View>
                <View className="pb-4">
                  <SpendingLimit title={title} limit={limit} spent={spent} />
                </View>
                {processing ? (
                  <InfoAlert
                    title={t(
                      "Your limit increase request is under review. We'll let you know once it's been processed.",
                    )}
                  />
                ) : (
                  <Button
                    onPress={() => {
                      onClose();
                      increase();
                    }}
                    disabled={pending}
                    loading={pending}
                  >
                    <Button.Label>{t("Increase spending limit")}</Button.Label>
                  </Button>
                )}
                <View className="flex-row self-center">
                  <Pressable onPress={onClose} hitSlop={20}>
                    <Text emphasized footnote className="text-link">
                      {t("Close")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
          <Inset />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

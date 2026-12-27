import React from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, ScrollView, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { Check } from "../../generated/icons/Check";
import { Headset } from "../../generated/icons/Headset";
import { LogOut } from "../../generated/icons/LogOut";
import { SendHorizontal } from "../../generated/icons/SendHorizontal";
import release from "../../generated/release";
import { useSubmitCoverage } from "../../utils/e2e";
import { present } from "../../utils/intercom";
import logout from "../../utils/logout";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { reload, settle } from "../../utils/update";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";
import Separator from "../shared/Separator";

export default function Settings() {
  const router = useRouter();
  const { t } = useTranslation();
  const { mutate: submitCoverage, isSuccess: coverageSuccess, isError: coverageError } = useSubmitCoverage();
  return (
    <SafeView className="size-full pb-0">
      <View className="size-full p-4 gap-6">
        <View className="flex-row gap-2 justify-around items-center">
          <View className="absolute left-0">
            <IconButton
              icon={ArrowLeft}
              aria-label={t("Back")}
              onBack={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.dismissTo("/(main)/(home)");
                }
              }}
            />
          </View>
          <Text emphasized subHeadline>
            {t("Settings")}
          </Text>
        </View>
        <ScrollView className="flex-1">
          <View className="gap-5">
            <View className="rounded-xl border border-border">
              <Separator className="border-border" />
              <Pressable
                onPress={() => {
                  present().catch(reportError);
                }}
              >
                <View className="flex-row justify-between items-center p-4">
                  <View className="flex-row gap-2 justify-start items-center">
                    <Headset className="text-link" />
                    <Text subHeadline>{t("Support")}</Text>
                  </View>
                </View>
              </Pressable>
              <Separator className="border-border" />
              <Pressable
                onPress={() => {
                  const idle = queryClient.isMutating() === 0;
                  logout()
                    .then(async () => {
                      if (!idle) return;
                      await settle();
                      if (!queryClient.getQueryData(["credential"])) await reload("/(auth)");
                    })
                    .catch(reportError);
                }}
              >
                <View className="flex-row justify-between items-center p-4">
                  <View className="flex-row gap-2 justify-start items-center">
                    <LogOut className="text-danger" />
                    <Text subHeadline>{t("Logout")}</Text>
                  </View>
                </View>
              </Pressable>
            </View>
            {process.env.EXPO_PUBLIC_ENV === "e2e" ? (
              <View className="rounded-xl border border-border">
                <Separator className="border-border" />
                <Pressable onPress={() => submitCoverage()}>
                  <View className="flex-row justify-between items-center p-4">
                    <View className="flex-row justify-between flex-1">
                      <View className="flex-row justify-start items-center gap-2">
                        <SendHorizontal className="text-link" />
                        <Text subHeadline>Submit coverage</Text>
                      </View>
                      {(coverageSuccess || coverageError) && (
                        <Pressable aria-label={t("Finished")}>
                          <Check color={coverageSuccess ? "backgroundBrand" : "interactiveBaseErrorDefault"} />
                        </Pressable>
                      )}
                    </View>
                  </View>
                </Pressable>
              </View>
            ) : null}
            <Pressable
              hitSlop={20}
              onPress={() => {
                setStringAsync(release)
                  .then(() => {
                    Alert.alert(t("Copied"), t("App version has been copied to the clipboard."));
                  })
                  .catch(reportError);
              }}
            >
              <Text footnote className="text-muted text-center">
                {release}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </SafeView>
  );
}

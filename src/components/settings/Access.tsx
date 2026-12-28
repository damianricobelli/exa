import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { Fingerprint } from "../../generated/icons/Fingerprint";
import { Wallet } from "../../generated/icons/Wallet";
import useBack from "../../utils/useBack";
import Group, { GroupRow } from "../shared/Group";
import Header from "../shared/Header";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

import type { AuthMethod } from "../../utils/queryClient";

export default function Access() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { data: method } = useQuery<AuthMethod>({ queryKey: ["method"] });
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Passkey and access")}
        onBack={() => {
          back(() => {
            router.replace("/settings");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-12" showsVerticalScrollIndicator={false}>
        {method === "siwe" ? (
          <Group className="mt-0" note={t("You sign in and confirm with the wallet you connected.")}>
            <GroupRow icon={Wallet} title={t("External wallet")} value={t("Active")} />
          </Group>
        ) : (
          <>
            <Group
              className="mt-0"
              note={t(
                "You sign in and confirm with your face, your fingerprint or your phone's code. There's no password to remember.",
              )}
            >
              <GroupRow icon={Fingerprint} title={t("Passkey")} value={t("Active")} />
            </Group>
            <Group title={t("To keep your access")}>
              <Text subHeadline className="px-3 py-2.5">
                {t("It only works in Exa, so no fake site can ask you for it.")}
              </Text>
              <Text subHeadline className="px-3 py-2.5">
                {t(
                  "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single phone and you lose it, you lose your access.",
                )}
              </Text>
            </Group>
          </>
        )}
      </ScrollView>
    </SafeView>
  );
}

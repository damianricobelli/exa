import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { Fingerprint } from "../../generated/icons/fingerprint";
import { Wallet } from "../../generated/icons/wallet";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import Group, { GroupRow } from "../shared/group";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import Text from "../shared/text";

import type { AuthMethod } from "../../utils/query-client";

export default function Access() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const desktop = useDesktop();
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
                desktop
                  ? "You sign in and confirm with your fingerprint, your face or the code of your computer or phone. There's no password to remember."
                  : "You sign in and confirm with your face, your fingerprint or your phone's code. There's no password to remember.",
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
                  desktop
                    ? "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single device and you lose it, you lose your access."
                    : "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single phone and you lose it, you lose your access.",
                )}
              </Text>
            </Group>
          </>
        )}
      </ScrollView>
    </SafeView>
  );
}

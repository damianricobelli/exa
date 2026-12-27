import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import shortenHex from "@exactly/common/shortenHex";

import ModalSheet from "./ModalSheet";
import Button from "./StyledButton";
import Text from "./Text";
import logout from "../../utils/logout";
import reportError from "../../utils/reportError";
import useAuth from "../../utils/useAuth";
import useWalletMismatch from "../../utils/useWalletMismatch";

export default function WalletSwitchSheet() {
  const { t } = useTranslation();
  const { address, credential, mismatch } = useWalletMismatch();
  const { signIn } = useAuth();
  return (
    <ModalSheet open={mismatch} onClose={() => undefined} dismissible={false}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("Your wallet changed")}
          </Text>
          <Text subHeadline className="text-muted">
            {t(
              "You logged in with {{session}}, but your wallet is now using {{wallet}}. Switch back to {{session}} in your wallet to keep using this account, or continue with {{wallet}}.",
              { session: shortenHex(credential?.credentialId ?? ""), wallet: shortenHex(address ?? "") },
            )}
          </Text>
        </View>
        <View className="px-6">
          <Button
            onPress={() => {
              logout()
                .then(() => signIn({ method: "siwe" }))
                .catch(reportError);
            }}
          >
            <Button.Label>{t("Continue with {{wallet}}", { wallet: shortenHex(address ?? "") })}</Button.Label>
          </Button>
        </View>
      </View>
    </ModalSheet>
  );
}

import React from "react";
import { useTranslation } from "react-i18next";

import shortenHex from "@exactly/common/shorten-hex";

import InfoSheet from "./info-sheet";
import Button from "./styled-button";
import Text from "./text";
import logout from "../../utils/logout";
import reportError from "../../utils/report-error";
import useAuth from "../../utils/use-auth";
import useWalletMismatch from "../../utils/use-wallet-mismatch";

export default function WalletSwitchSheet() {
  const { t } = useTranslation();
  const { address, credential, mismatch } = useWalletMismatch();
  const { signIn } = useAuth();
  return (
    <InfoSheet open={mismatch} title={t("Your wallet changed")}>
      <Text subHeadline className="text-muted">
        {t(
          "You logged in with {{session}}, but your wallet is now using {{wallet}}. Switch back to {{session}} in your wallet to keep using this account, or continue with {{wallet}}.",
          { session: shortenHex(credential?.credentialId ?? ""), wallet: shortenHex(address ?? "") },
        )}
      </Text>
      <Button
        onPress={() => {
          logout()
            .then(() => signIn({ method: "siwe" }))
            .catch(reportError);
        }}
      >
        <Button.Label>{t("Continue with {{wallet}}", { wallet: shortenHex(address ?? "") })}</Button.Label>
      </Button>
    </InfoSheet>
  );
}

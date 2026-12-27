import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import AccountRow from "./AccountRow";
import InfoSheet from "../shared/InfoSheet";

import type { Contact } from "../../utils/useContacts";

export default function ContactSheet({
  contact,
  onClose,
  open,
}: {
  contact?: Contact;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet popover open={open} title={t("Choose the account")} onClose={onClose}>
      <View className="-mx-5">
        {contact?.accounts.map((account) => (
          <AccountRow
            key={account.id}
            account={account}
            onPress={() => {
              onClose();
              account.open();
            }}
          />
        ))}
      </View>
    </InfoSheet>
  );
}

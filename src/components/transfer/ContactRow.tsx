import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";

import { useRouter } from "expo-router";

import { Ellipsis } from "../../generated/icons/Ellipsis";
import Avatar from "../shared/Avatar";
import Row from "../shared/Row";

import type { Contact } from "../../utils/useContacts";

export default function ContactRow({
  contact: { accounts, id, name },
  onChoose,
}: {
  contact: Contact;
  onChoose: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [account] = accounts;
  return (
    <Row
      leading={<Avatar name={name} currency={account?.currency} />}
      title={name}
      subtitle={accounts.length > 1 ? t("{{count}} accounts", { count: accounts.length }) : account?.detail}
      trailing={
        <Pressable
          role="button"
          aria-label={t("See {{name}}", { name })}
          className="-mr-2 size-11 items-center justify-center rounded-full active:bg-surface-secondary"
          onPress={(event) => {
            event.stopPropagation();
            router.push({ pathname: "/send-funds/contact", params: { id } });
          }}
        >
          <Ellipsis size={20} className="text-muted" />
        </Pressable>
      }
      onPress={accounts.length > 1 ? onChoose : account?.open}
    />
  );
}

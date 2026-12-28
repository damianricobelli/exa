import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { Star } from "../../generated/icons/star";
import { Trash2 } from "../../generated/icons/trash-2";
import { User } from "../../generated/icons/user";
import useContacts, { type Contact } from "../../utils/use-contacts";
import DeleteContactSheet from "../send-funds/delete-contact-sheet";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";

export default function ContactMenu({
  contact,
  onClose,
  open,
}: {
  contact: Contact;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { remove, update } = useContacts();
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <InfoSheet popover open={open} title={contact.name} onClose={onClose}>
        <View className="-mx-5">
          <Row
            icon={User}
            title={t("See contact")}
            trailing={null}
            onPress={() => {
              onClose();
              router.navigate({ pathname: "/send-funds/contact", params: { id: contact.id } });
            }}
          />
          <Row
            icon={Star}
            title={contact.favorite ? t("Stop showing first") : t("Show first")}
            trailing={null}
            onPress={() => {
              update(contact, { favorite: !contact.favorite });
              onClose();
            }}
          />
          <Row
            icon={Trash2}
            title={t("Delete contact")}
            titleClassName="text-danger"
            trailing={null}
            onPress={() => {
              onClose();
              if (contact.accounts.some(({ edit }) => edit)) setDeleting(true);
              else remove(contact);
            }}
          />
        </View>
      </InfoSheet>
      <DeleteContactSheet
        contact={contact}
        open={deleting}
        onClose={() => {
          setDeleting(false);
        }}
        onDelete={() => {
          setDeleting(false);
          remove(contact);
        }}
      />
    </>
  );
}

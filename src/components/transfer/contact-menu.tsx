import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { Star } from "../../generated/icons/star";
import { Trash2 } from "../../generated/icons/trash-2";
import { User } from "../../generated/icons/user";
import useContacts, { type Contact } from "../../utils/use-contacts";
import DeleteContactSheet from "../send-funds/delete-contact-sheet";
import Options from "../shared/options";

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
      <Options
        open={open}
        title={contact.name}
        items={[
          {
            icon: User,
            key: "see",
            label: t("See contact"),
            onPress: () => {
              router.navigate({ pathname: "/send-funds/contact", params: { id: contact.id } });
            },
          },
          {
            icon: Star,
            key: "favorite",
            label: contact.favorite ? t("Stop showing first") : t("Show first"),
            onPress: () => {
              update(contact, { favorite: !contact.favorite });
            },
          },
          {
            danger: true,
            icon: Trash2,
            key: "delete",
            label: t("Delete contact"),
            onPress: () => {
              if (contact.accounts.some(({ edit }) => edit)) setDeleting(true);
              else remove(contact);
            },
          },
        ]}
        onClose={onClose}
      />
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

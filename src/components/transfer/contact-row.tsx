import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import ContactMenu from "./contact-menu";
import { Ellipsis } from "../../generated/icons/ellipsis";
import { Star } from "../../generated/icons/star";
import cn from "../../utils/cn";
import useDesktop from "../../utils/use-desktop";
import Avatar from "../shared/avatar";
import IconButton from "../shared/icon-button";
import Row from "../shared/row";
import { edges, press } from "../shared/row-styles";
import Text from "../shared/text";

import type { Contact } from "../../utils/use-contacts";

export default function ContactRow({ contact, onChoose }: { contact: Contact; onChoose: () => void }) {
  const { accounts, favorite, id, name } = contact;
  const { t } = useTranslation();
  const router = useRouter();
  const desktop = useDesktop();
  const [menu, setMenu] = useState(false);
  const [account] = accounts;
  const detail = accounts.length > 1 ? t("{{count}} accounts", { count: accounts.length }) : account?.detail;
  const leading = <Avatar name={name} currency={account?.currency} />;
  const open = accounts.length > 1 ? onChoose : account?.open;
  if (desktop) {
    return (
      <View
        {...{
          onContextMenu: (event: Event) => {
            event.preventDefault();
            setMenu(true);
          },
        }}
      >
        <Pressable
          role="button"
          className={cn(edges, press, "min-h-15 flex-row items-center gap-4 py-1.5 pr-16")}
          onPress={open}
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            {leading}
            <Text subHeadline numberOfLines={1} className="shrink">
              {name}
            </Text>
            {favorite && (
              <View role="img" aria-label={t("Shows up first")}>
                <Star size={16} fill="currentColor" className="text-link" />
              </View>
            )}
          </View>
          <Text subHeadline numberOfLines={1} className="min-w-0 flex-[0.9] text-muted">
            {detail}
          </Text>
        </Pressable>
        <View className="absolute inset-y-0 right-4 justify-center">
          <IconButton
            icon={Ellipsis}
            aria-label={t("Options for {{name}}", { name })}
            onPress={() => {
              setMenu(true);
            }}
          />
        </View>
        <ContactMenu
          contact={contact}
          open={menu}
          onClose={() => {
            setMenu(false);
          }}
        />
      </View>
    );
  }
  return (
    <Row
      leading={leading}
      title={name}
      subtitle={detail}
      trailing={
        <Pressable
          role="button"
          aria-label={t("See {{name}}", { name })}
          className="-mr-2 size-11 items-center justify-center rounded-full active:bg-surface-secondary"
          onPress={(event) => {
            event.stopPropagation();
            router.navigate({ pathname: "/send-funds/contact", params: { id } });
          }}
        >
          <Ellipsis size={20} className="text-muted" />
        </Pressable>
      }
      onPress={open}
    />
  );
}

import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter, type Href } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { isBase } from "@exactly/common/generated/chain";

import { Banknote } from "../../generated/icons/banknote";
import { Bell } from "../../generated/icons/bell";
import { Building2 } from "../../generated/icons/building-2";
import { CreditCard } from "../../generated/icons/credit-card";
import { Gift } from "../../generated/icons/gift";
import { KeyRound } from "../../generated/icons/key-round";
import { ShieldCheck } from "../../generated/icons/shield-check";
import { SlidersHorizontal } from "../../generated/icons/sliders-horizontal";
import cn from "../../utils/cn";
import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import { businessOrigin } from "../auth/sign-in-dialog";
import PaneContext from "../context/pane-context";
import Page from "../desktop/page";
import { chosen, press } from "../shared/row-styles";
import Text from "../shared/text";

import type { CardDetails } from "../../utils/server";

export default function SettingsFrame({
  children,
  section,
}: {
  children: React.ReactNode;
  section: "access" | "benefits" | "business" | "currency" | "identity" | "limits" | "notifications" | "preferences";
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const desktop = useDesktop();
  const business = useIsBusiness();
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  if (!desktop) return children;
  const sections: { href: Href; icon: typeof Gift; key: typeof section; shown?: boolean; title: string }[] = [
    { key: "preferences", href: "/settings", icon: SlidersHorizontal, title: t("Preferences") },
    business
      ? { key: "business", href: "/business", icon: Building2, title: t("Your business") }
      : { key: "identity", href: "/identity", icon: ShieldCheck, title: t("Identity") },
    { key: "access", href: "/access", icon: KeyRound, title: t("Passkey and access") },
    { key: "limits", href: "/card-limits", icon: CreditCard, shown: !!card, title: t("Card limits") },
    { key: "notifications", href: "/notifications", icon: Bell, title: t("Notifications") },
    { key: "currency", href: "/currency", icon: Banknote, title: t("Local currency") },
    { key: "benefits", href: "/benefits", icon: Gift, title: t("Benefits") },
    {
      key: "business",
      href: "/companies",
      icon: Building2,
      shown: !business && !isBase && !!businessOrigin,
      title: t("Exa for business"),
    },
  ];
  return (
    <Page title={t("Settings")}>
      <View className="flex-row items-start gap-3 web:split:gap-7">
        <View role="navigation" aria-label={t("Settings")} className="w-60 gap-0.5 pl-5 web:split:w-65">
          {sections
            .filter(({ shown = true }) => shown)
            .map(({ href, icon: Icon, key, title }) => {
              const current = key === section;
              return (
                <Pressable
                  key={key}
                  role="link"
                  aria-current={current ? "page" : undefined}
                  className={cn("h-11 flex-row items-center gap-3 rounded-control px-3", press, current && chosen)}
                  onPress={() => {
                    if (!current) router.replace(href);
                  }}
                >
                  <Icon size={20} className={current ? "text-foreground" : "text-muted"} />
                  <Text subHeadline numberOfLines={1} className={cn("shrink", !current && "text-muted")}>
                    {title}
                  </Text>
                </Pressable>
              );
            })}
        </View>
        <View className="min-w-0 flex-1">
          <PaneContext value="section">{children}</PaneContext>
        </View>
      </View>
    </Page>
  );
}

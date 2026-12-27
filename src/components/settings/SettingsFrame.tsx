import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter, type Href } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { isBase } from "@exactly/common/generated/chain";

import { Banknote } from "../../generated/icons/Banknote";
import { Building2 } from "../../generated/icons/Building2";
import { CreditCard } from "../../generated/icons/CreditCard";
import { Gift } from "../../generated/icons/Gift";
import { KeyRound } from "../../generated/icons/KeyRound";
import { ShieldCheck } from "../../generated/icons/ShieldCheck";
import { SlidersHorizontal } from "../../generated/icons/SlidersHorizontal";
import cn from "../../utils/cn";
import useBusiness from "../../utils/useBusiness";
import useDesktop from "../../utils/useDesktop";
import useIsBusiness from "../../utils/useIsBusiness";
import { businessOrigin } from "../auth/SignInDialog";
import PaneContext from "../context/PaneContext";
import Page from "../desktop/Page";
import Text from "../shared/Text";

import type { CardDetails } from "../../utils/server";

export default function SettingsFrame({
  children,
  section,
}: {
  children: React.ReactNode;
  section: "access" | "benefits" | "business" | "currency" | "identity" | "limits" | "preferences";
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const desktop = useDesktop();
  const isBusiness = useIsBusiness();
  const { current: business } = useBusiness();
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  if (!desktop) return children;
  const sections: { href: Href; icon: typeof Gift; key: typeof section; shown?: boolean; title: string }[] = [
    { key: "preferences", href: "/settings", icon: SlidersHorizontal, title: t("Preferences") },
    { key: "identity", href: "/identity", icon: ShieldCheck, title: t("Identity") },
    { key: "access", href: "/access", icon: KeyRound, title: t("Passkey and access") },
    { key: "limits", href: "/card-limits", icon: CreditCard, shown: !!card, title: t("Card limits") },
    { key: "currency", href: "/currency", icon: Banknote, title: t("Local currency") },
    { key: "benefits", href: "/benefits", icon: Gift, title: t("Benefits") },
    {
      key: "business",
      href: business ? "/business" : "/companies",
      icon: Building2,
      shown: !!business || (!isBusiness && !isBase && !!businessOrigin),
      title: t("Exa for business"),
    },
  ];
  return (
    <Page title={t("Settings")}>
      <View className="flex-row items-start gap-3 web:split:gap-7">
        <View role="navigation" aria-label={t("Settings")} className="w-55 pl-5 web:split:w-65">
          {sections
            .filter(({ shown = true }) => shown)
            .map(({ href, icon: Icon, key, title }) => {
              const current = key === section;
              return (
                <Pressable
                  key={key}
                  role="link"
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "h-11 flex-row items-center gap-3 rounded-xl px-3 web:hover:bg-surface",
                    current && "bg-surface-secondary",
                  )}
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
        <View className="min-w-0 max-w-165 flex-1">
          <PaneContext value="section">{children}</PaneContext>
        </View>
      </View>
    </Page>
  );
}

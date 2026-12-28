import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import AnimatedView from "./animated-view";
import Spinner from "./spinner";
import Text from "./text";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { Hourglass } from "../../generated/icons/hourglass";
import bridgeOperation from "../../utils/bridge-operation";
import useBridges, { useChainName } from "../../utils/use-bridges";
import usePendingOperations from "../../utils/use-pending-operations";
import useProposalOperation, { type Operation } from "../../utils/use-proposal-operation";

export default function PendingNotice() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const name = useChainName();
  const {
    count,
    proposals: { data: proposals },
  } = usePendingOperations();
  const { bridges, now } = useBridges();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const total = count + bridges.length;
  if (total === 0) return null;
  const [proposal] = proposals;
  if (total === 1 && proposal) return <ProposalNotice proposal={proposal} />;
  const [bridge] = bridges;
  if (total === 1 && bridge) {
    const { action, detail, state } = bridgeOperation(bridge, { hidden, language, name, now, t });
    return <Notice title={action} detail={detail} state={state} />;
  }
  return (
    <Notice
      title={t("{{count}} operations in progress", { count: total })}
      detail={t("They finish on their own")}
      state={bridges.some(({ state }) => state === "failed" || state === "refunded") ? "failed" : "active"}
    />
  );
}

function ProposalNotice({ proposal }: { proposal: Parameters<typeof useProposalOperation>[0] }) {
  const { action, detail, state, subject } = useProposalOperation(proposal);
  return <Notice title={action} subject={subject} detail={detail} state={state} />;
}

function Notice({
  detail,
  state,
  subject,
  title,
}: {
  detail: string;
  state: Operation["state"];
  subject?: string;
  title: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <AnimatedView entering={FadeIn} exiting={FadeOut}>
      <Pressable
        role="button"
        {...(Platform.OS === "web" && { "aria-live": "polite" as const })}
        aria-label={[t("Pending operations"), title, subject].filter(Boolean).join(", ")}
        className="min-h-15 flex-row items-center gap-3 rounded-2xl bg-surface px-4 py-2.5 active:bg-surface-secondary"
        onPress={() => {
          router.navigate("/pending-proposals");
        }}
      >
        <View className="size-6 items-center justify-center">
          {state === "failed" ? (
            <CircleAlert size={20} className="text-danger" />
          ) : state === "late" ? (
            <Hourglass size={20} className="text-warning" />
          ) : (
            <Spinner className="text-link" />
          )}
        </View>
        <View className="flex-1">
          <Text subHeadline numberOfLines={1}>
            {title}
          </Text>
          <Text footnote className="text-muted tabular-nums" numberOfLines={2}>
            {[subject, detail].filter(Boolean).join(". ")}
          </Text>
        </View>
        <ChevronRight size={18} className="text-subtle" />
      </Pressable>
    </AnimatedView>
  );
}

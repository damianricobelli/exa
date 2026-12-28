import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import OperationDetail from "./operation-detail";
import { Check } from "../../generated/icons/check";
import bridgeOperation from "../../utils/bridge-operation";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import useAccount from "../../utils/use-account";
import useBack from "../../utils/use-back";
import useBridges, { dismiss, useChainName } from "../../utils/use-bridges";
import usePendingOperations from "../../utils/use-pending-operations";
import useProposalOperation, { type Operation } from "../../utils/use-proposal-operation";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import RefreshControl from "../shared/refresh-control";
import Row from "../shared/row";
import SafeView from "../shared/safe-view";
import Spinner from "../shared/spinner";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function PendingProposals() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { address } = useAccount();
  const name = useChainName();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const {
    mutations,
    proposals: { data: proposals, refetch },
  } = usePendingOperations();
  const { bridges, now } = useBridges();
  const count = proposals.length + bridges.length + mutations.length;
  const single = count === 1;
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("In progress")}
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView
        contentContainerClassName="grow pb-6"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            onRefresh={() => {
              Promise.all([
                queryClient.refetchQueries({ queryKey: ["calls"], type: "active" }),
                queryClient.refetchQueries({ queryKey: ["lifi", "status"], type: "active" }),
                queryClient.refetchQueries({ queryKey: ["proposal", "execution"], type: "active" }),
              ]).catch(reportError);
              return refetch();
            }}
          />
        }
      >
        {count === 0 && (
          <View className="flex-1 items-center justify-center gap-3 px-5" role="status">
            <View className="size-14 items-center justify-center rounded-full bg-surface">
              <Check size={24} className="text-muted" />
            </View>
            <Text headline emphasized className="text-center">
              {t("There are no operations in progress")}
            </Text>
            <TextButton
              footnote
              onPress={() => {
                router.dismissTo("/activity");
              }}
            >
              {t("View activity")}
            </TextButton>
          </View>
        )}
        {proposals.map((proposal) => (
          <ProposalEntry key={`${proposal.chainId}:${proposal.nonce}`} proposal={proposal} single={single} />
        ))}
        {bridges.map((bridge) => (
          <Entry
            key={bridge.id}
            single={single}
            operation={{
              ...bridgeOperation(bridge, { hidden, language, name, now, t }),
              onDismiss:
                bridge.result !== undefined || bridge.state === "unconfirmed"
                  ? () => {
                      dismiss(address, bridge.id);
                    }
                  : undefined,
            }}
          />
        ))}
        {mutations.map(({ id }) => (
          <View key={id} className="min-h-15 flex-row items-center gap-3 px-5 py-2">
            <View className="size-10 items-center justify-center rounded-full bg-surface">
              <Spinner className="text-link" />
            </View>
            <Text subHeadline className="flex-1">
              {t("Sending your request")}
            </Text>
          </View>
        ))}
        {count > 1 && (
          <Text footnote className="px-5 pt-3 text-muted">
            {t("They run in order and each one takes about 1 minute. You can close the app.")}
          </Text>
        )}
      </ScrollView>
    </SafeView>
  );
}

function ProposalEntry({
  proposal,
  single,
}: {
  proposal: Parameters<typeof useProposalOperation>[0];
  single: boolean;
}) {
  return <Entry operation={useProposalOperation(proposal)} single={single} />;
}

function Entry({ operation, single }: { operation: Operation; single: boolean }) {
  const [open, setOpen] = useState(false);
  if (single) return <OperationDetail operation={operation} />;
  const { action, amount, detail, icon, subject, value } = operation;
  return (
    <>
      <Row
        icon={icon}
        title={subject}
        subtitle={detail}
        value={amount}
        detail={value}
        aria-label={[action, subject, detail].join(", ")}
        onPress={() => {
          setOpen(true);
        }}
      />
      <InfoSheet
        open={open}
        title={subject}
        onClose={() => {
          setOpen(false);
        }}
      >
        <OperationDetail operation={operation} />
      </InfoSheet>
    </>
  );
}

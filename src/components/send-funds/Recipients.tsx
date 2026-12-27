import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { useMutation, useQuery } from "@tanstack/react-query";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Contact } from "../../generated/icons/Contact";
import { PencilLine } from "../../generated/icons/PencilLine";
import { QrCode } from "../../generated/icons/QrCode";
import { Settings } from "../../generated/icons/Settings";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { bridgeMethods, isValidCurrency } from "../../utils/currencies";
import { presentArticle } from "../../utils/intercom";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import sameName from "../../utils/sameName";
import { APIError, deleteExternalAccount, listExternalAccounts } from "../../utils/server";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import AddFundsOption from "../add-funds/AddFundsOption";
import Blocky from "../shared/Blocky";
import IconButton from "../shared/IconButton";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Spinner from "../shared/Spinner";

export default function Recipients() {
  const business = useIsBusiness();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const { currency, provider } = useLocalSearchParams();

  const {
    data: allRecipients,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["ramp", "external-accounts"],
    queryFn: listExternalAccounts,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExternalAccount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "external-accounts"] }).catch(reportError);
      toast.success(t("Contact deleted"), { duration: 2000 });
    },
    meta: {
      toast: (error) => [
        error instanceof APIError && error.text === "withdrawal in progress"
          ? t("Can't delete this contact while a withdrawal is in progress.")
          : t("Couldn't delete the contact. Please try again."),
        { duration: 3000 },
      ],
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text === "withdrawal in progress")) reportError(error);
    },
  });

  if (typeof currency !== "string" || !isValidCurrency(currency) || provider !== "bridge") {
    return <Redirect href="/send-funds" />;
  }

  const method = currency in bridgeMethods ? bridgeMethods[currency] : undefined;

  const recipients = allRecipients?.filter((recipient) => recipient.currency === currency) ?? [];

  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="gap-6 size-full p-4 pb-0">
        <View className="flex-row gap-3 justify-between items-center">
          <IconButton
            icon={ArrowLeft}
            aria-label={t("Back")}
            onBack={() => {
              if (router.canGoBack()) router.back();
              else router.replace("/send-funds");
            }}
          />
          <Text emphasized subHeadline>
            {t("Send / {{currency}}", { currency })}
          </Text>
          <IconButton
            icon={CircleHelp}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle(business ? "18925774" : "8950801").catch(reportError);
            }}
          />
        </View>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
          <View className="flex-1 gap-6">
            <View className="gap-3">
              <AddFundsOption
                icon={<Settings size={24} className="text-link" />}
                title={t("Transfer to a new beneficiary")}
                subtitle={method ? t("Via {{method}}", { method: t(method) }) : t("Add new beneficiary")}
                onPress={() => {
                  router.push({ pathname: "/send-funds/new-recipient", params: { currency, provider } });
                }}
              />
              {currency === "BRL" && (
                <>
                  <Text footnote className="text-subtle">
                    {t("or")}
                  </Text>
                  <AddFundsOption
                    icon={<QrCode size={24} className="text-link" />}
                    title={t("Scan QR code")}
                    onPress={() => {
                      router.push({ pathname: "/send-funds/new-recipient", params: { currency, provider, scan: "1" } });
                    }}
                  />
                </>
              )}
            </View>
            <View className="gap-3 px-3">
              <View className="flex-row gap-1 items-center">
                <Contact size={16} className="text-link" />
                <Text emphasized footnote className="text-muted">
                  {t("Contacts")}
                </Text>
              </View>
              {isPending ? (
                <Skeleton width="100%" height={64} />
              ) : isError ? (
                <View className="m-1 rounded-xl bg-surface-secondary p-3 self-center">
                  <Text className="text-center text-muted" subHeadline>
                    {t("Couldn't load your contacts. Please try again.")}
                  </Text>
                </View>
              ) : recipients.length === 0 ? (
                <View className="m-1 self-center">
                  <Text className="text-center text-muted" subHeadline>
                    {t("You don't have any contacts yet.")}
                  </Text>
                </View>
              ) : (
                <View className="gap-3">
                  {recipients.map((recipient) => (
                    <RecipientRow
                      key={recipient.id}
                      recipient={recipient}
                      fallbackBank={method ? t("Via {{method}}", { method: t(method) }) : t("Bank account")}
                      deleting={deleteMutation.isPending && deleteMutation.variables === recipient.id}
                      onSelect={() => {
                        if (recipient.addressValid === false) {
                          toast.warning(t("This contact needs review before you can send."), { duration: 3000 });
                          return;
                        }
                        router.push({
                          pathname: "/send-funds/send-amount",
                          params: { currency, provider, contactId: recipient.id },
                        });
                      }}
                      onEdit={() => {
                        router.push({
                          pathname: "/send-funds/edit-recipient",
                          params: { id: recipient.id, currency, provider },
                        });
                      }}
                      onDelete={() => {
                        deleteMutation.mutate(recipient.id);
                      }}
                    />
                  ))}
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeView>
  );
}

function RecipientRow({
  recipient,
  fallbackBank,
  deleting,
  onSelect,
  onEdit,
  onDelete,
}: {
  deleting: boolean;
  fallbackBank: string;
  onDelete: () => void;
  onEdit: () => void;
  onSelect: () => void;
  recipient: {
    addressValid?: boolean;
    bankName?: string;
    id: string;
    ownerName: string;
    verifiedBank?: string;
    verifiedName?: string;
  };
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View className={cn("flex-row items-center gap-2 pb-3 border-b border-b-border", deleting && "opacity-50")}>
      <Pressable
        className="flex-row flex-1 items-center gap-2 active:opacity-70"
        onPress={deleting ? undefined : onSelect}
      >
        <View className="rounded-full overflow-hidden">
          <Blocky seed={recipient.id} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text subHeadline>{recipient.verifiedName ?? recipient.ownerName}</Text>
          {recipient.verifiedName && !sameName(recipient.verifiedName, recipient.ownerName) && (
            <Text caption className="text-muted">
              {t("Saved as {{name}}", { name: recipient.ownerName })}
            </Text>
          )}
          <Text caption className="text-muted">
            {recipient.verifiedBank ?? recipient.bankName ?? fallbackBank}
          </Text>
        </View>
      </Pressable>
      {deleting ? (
        <Spinner className="text-muted" />
      ) : (
        <>
          {recipient.addressValid === false && <TriangleAlert size={16} className="text-warning" />}
          <IconButton
            icon={PencilLine}
            size={16}
            className="text-link"
            aria-label={t("Edit contact")}
            onPress={() => {
              setOpen(true);
            }}
          />
        </>
      )}
      <ModalSheet open={open} onClose={() => setOpen(false)}>
        <View className="gap-4 bg-background pt-8 px-6">
          <Button
            onPress={() => {
              setOpen(false);
              onEdit();
            }}
          >
            <Button.Label>{t("Edit contact")}</Button.Label>
          </Button>
          <Text
            emphasized
            footnote
            className="text-center text-danger active:opacity-70"
            onPress={() => {
              setOpen(false);
              onDelete();
            }}
          >
            {t("Delete contact")}
          </Text>
        </View>
      </ModalSheet>
    </View>
  );
}

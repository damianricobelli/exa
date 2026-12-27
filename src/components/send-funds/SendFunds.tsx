import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";

import { base } from "viem/chains";

import chain from "@exactly/common/generated/chain";

import { ClipboardPaste } from "../../generated/icons/ClipboardPaste";
import { Ellipsis } from "../../generated/icons/Ellipsis";
import { Landmark } from "../../generated/icons/Landmark";
import { PencilLine } from "../../generated/icons/PencilLine";
import { Plus } from "../../generated/icons/Plus";
import { QrCode } from "../../generated/icons/QrCode";
import { Trash2 } from "../../generated/icons/Trash2";
import reportError from "../../utils/reportError";
import useBusiness from "../../utils/useBusiness";
import useContacts, { type Contact } from "../../utils/useContacts";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import Transfers from "../business/Transfers";
import RampButton from "../ramp/RampButton";
import Avatar from "../shared/Avatar";
import CryptoRow from "../shared/CryptoRow";
import Header from "../shared/Header";
import IconButton from "../shared/IconButton";
import InfoSheet from "../shared/InfoSheet";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import Skeleton from "../shared/Skeleton";
import Destinations from "../transfer/Destinations";

export default function SendFunds() {
  const business = useIsBusiness();
  const { type } = useLocalSearchParams();
  const router = useRouter();
  const insets = useInsets();
  const { t } = useTranslation();

  const { isKYCApproved, countryCode, hasFiat, isPending, providers } = useRampProviders("offramp");
  const { transfers: step, locked, profile } = useBusiness();
  const transfers = locked ? profile : step;
  const contacts = useContacts();
  const [value, setValue] = useState("");
  const [menu, setMenu] = useState<Contact>();
  const [menuOpen, setMenuOpen] = useState(false);

  function renderBanks() {
    if ((business || countryCode) && isPending) {
      return (
        <View className="px-5">
          <Skeleton width="100%" height={56} />
        </View>
      );
    }
    if (!providers) return null;
    return (
      <View>
        {Object.entries(providers).flatMap(([providerKey, provider]) => {
          if (!("off" in provider)) return [];
          return [
            ...provider.off.currencies
              .filter((item) => typeof item === "string")
              .map((currency) => (
                <RampButton
                  key={`${providerKey}-${currency}`}
                  currency={currency}
                  direction="offramp"
                  provider={providerKey as "bridge" | "manteca"}
                  status={provider.status}
                />
              )),
            ...("kycCurrencies" in provider ? (provider.kycCurrencies?.off ?? []) : []).map((currency) => (
              <RampButton
                key={`${providerKey}-${currency}-kyc`}
                currency={currency}
                direction="offramp"
                provider={providerKey as "bridge" | "manteca"}
                status="ONBOARDING"
                verification="needed"
              />
            )),
            ...("reviewCurrencies" in provider ? (provider.reviewCurrencies?.off ?? []) : []).map((currency) => (
              <RampButton
                key={`${providerKey}-${currency}-review`}
                currency={currency}
                direction="offramp"
                provider={providerKey as "bridge" | "manteca"}
                status="ONBOARDING"
                verification="review"
              />
            )),
          ];
        })}
      </View>
    );
  }

  const fresh = type === "new" || type === "fiat";
  const search = value.trim();

  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={fresh ? t("New account") : t("Send", { context: "home" })}
        trailing={
          fresh ? undefined : (
            <IconButton
              icon={QrCode}
              aria-label={t("Scan QR code")}
              onPress={() => {
                router.push("/send-funds/qr");
              }}
            />
          )
        }
        onBack={() => {
          if (router.canGoBack()) router.back();
          else if (fresh) router.replace("/send-funds");
          else router.dismissTo("/(main)/(tabs)");
        }}
      />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        {fresh ? (
          <>
            {business && transfers !== "completed" ? (
              <View className="px-5">
                <Transfers
                  step={transfers}
                  onPress={() => {
                    router.push("/business");
                  }}
                />
              </View>
            ) : (
              hasFiat !== false &&
              (business || chain.id !== base.id) && (
                <Section title={t("To a bank account")}>
                  {isKYCApproved || business ? (
                    renderBanks()
                  ) : (
                    <Row
                      icon={Landmark}
                      title={t("Verify your identity to send to a bank")}
                      onPress={() => {
                        router.push("/send-funds/welcome");
                      }}
                    />
                  )}
                </Section>
              )
            )}
            <Section title={t("To a wallet or exchange")}>
              <CryptoRow
                onPress={() => {
                  router.push("/send-funds/receiver");
                }}
              />
            </Section>
          </>
        ) : (
          <>
            <SearchInput
              className="mx-5"
              icon={false}
              aria-label={t("Name, alias, CVU, IBAN, PIX or 0x")}
              placeholder={t("Name, alias, CVU, IBAN, PIX or 0x")}
              value={value}
              onChangeText={setValue}
              trailing={
                <Pressable
                  role="button"
                  aria-label={t("Paste")}
                  className="size-12 items-center justify-center rounded-2xl active:opacity-70"
                  onPress={() => {
                    getStringAsync()
                      .then((text) => {
                        setValue(text.trim());
                      })
                      .catch(reportError);
                  }}
                >
                  <ClipboardPaste size={22} />
                </Pressable>
              }
            />
            {search ? (
              <Destinations search={search} />
            ) : (
              <>
                <Row
                  icon={Plus}
                  title={t("New account")}
                  onPress={() => {
                    router.push({ pathname: "/send-funds", params: { type: "new" } });
                  }}
                />
                {contacts.length > 0 && (
                  <Section title={t("Contacts")}>
                    {contacts.map((contact) => (
                      <Row
                        key={contact.id}
                        leading={<Avatar name={contact.name} currency={contact.currency} />}
                        title={contact.name}
                        subtitle={contact.detail}
                        trailing={
                          <Pressable
                            role="button"
                            aria-label={t("Options for {{name}}", { name: contact.name })}
                            className="-mr-2 size-11 items-center justify-center rounded-full active:bg-surface-secondary"
                            onPress={(event) => {
                              event.stopPropagation();
                              setMenu(contact);
                              setMenuOpen(true);
                            }}
                          >
                            <Ellipsis size={20} />
                          </Pressable>
                        }
                        onPress={contact.open}
                      />
                    ))}
                  </Section>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
      <InfoSheet
        open={menuOpen}
        title={menu?.name ?? ""}
        onClose={() => {
          setMenuOpen(false);
        }}
      >
        <View className="-mx-5">
          {menu?.edit && (
            <Row
              icon={PencilLine}
              title={t("Edit contact")}
              trailing={null}
              onPress={() => {
                setMenuOpen(false);
                menu.edit?.();
              }}
            />
          )}
          <Row
            icon={Trash2}
            title={t("Delete contact")}
            trailing={null}
            onPress={() => {
              setMenuOpen(false);
              menu?.remove();
            }}
          />
        </View>
      </InfoSheet>
    </SafeView>
  );
}

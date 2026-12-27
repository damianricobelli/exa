import cn from "../../utils/cn";
import AnimatedView from "../shared/AnimatedView";
import { FadeInUp, FadeOutUp } from "react-native-reanimated";
import React, { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Keyboard, Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { ChainType } from "@lifi/sdk";
import { useForm, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { safeParse } from "valibot";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";
import { Address } from "@exactly/common/validation";

import AdvancedSheet from "./AdvancedSheet";
import ContactSheet from "./ContactSheet";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { ArrowUp } from "../../generated/icons/ArrowUp";
import { Check } from "../../generated/icons/Check";
import { Contact as ContactIcon } from "../../generated/icons/Contact";
import { Pencil } from "../../generated/icons/Pencil";
import { Plus } from "../../generated/icons/Plus";
import { QrCode } from "../../generated/icons/QrCode";
import { Search } from "../../generated/icons/Search";
import { Settings } from "../../generated/icons/Settings";
import { Wallet } from "../../generated/icons/Wallet";
import { X } from "../../generated/icons/X";
import ensOptions, { ensName } from "../../utils/ensOptions";
import { chainTypeOf, lifiChainsOptions, receiverSchema } from "../../utils/lifi";
import queryClient, { migrateContacts } from "../../utils/queryClient";
import useAccount from "../../utils/useAccount";
import useDraft from "../../utils/useDraft";
import useInsets from "../../utils/useInsets";
import Blocky from "../shared/Blocky";
import ChainLogo from "../shared/ChainLogo";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Spotlight from "../shared/Spotlight";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TextInput from "../shared/TextInput";
import Spinner from "../shared/Spinner";

export default function ReceiverSelection() {
  const router = useRouter();
  const insets = useInsets();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { receiver, network, asset, fromChain } = useLocalSearchParams();

  const { data: advanced } = useQuery<boolean>({ queryKey: ["settings", "advanced-mode"] });
  const { data: spotlightSeen } = useQuery<boolean>({ queryKey: ["settings", "advanced-spotlight"] });
  const { data: chains } = useQuery(lifiChainsOptions);
  const [settings, setSettings] = useState(false);
  const cogRef = useRef<React.ComponentRef<typeof View>>(null);

  const { address: account } = useAccount();
  useEffect(() => migrateContacts(account), [account]);
  const { data: savedContacts } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "saved", account] });
  const { data: recentContacts } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "recent", account] });
  const [editing, setEditing] = useState<{ address: string; ens: string; list: "recent" | "saved" }>();
  const scannedRef = useRef(
    useDraft("send-funds/receiver/scan", (): undefined | { network: string; receiver: string } => scannedRef.current),
  );
  const selectionRef = useRef(0);

  function setAdvanced(enabled: boolean) {
    queryClient.setQueryData(["settings", "advanced-mode"], enabled);
    toast.success(enabled ? t("Advanced mode enabled") : t("Advanced mode disabled"));
  }

  const restored = useDraft("send-funds/receiver", (): string => value);
  const form = useForm({ defaultValues: { receiver: restored ?? "" } });
  useEffect(() => {
    if (typeof receiver !== "string") return;
    form.setFieldValue("receiver", receiver);
    selectionRef.current += 1;
    scannedRef.current = typeof network === "string" ? { network, receiver } : undefined;
    router.setParams({ receiver: undefined, network: undefined });
  }, [form, network, receiver, router]);
  const value = useStore(form.store, ({ values }) => values.receiver);
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 300);
    return () => clearTimeout(timer);
  }, [value]);
  const name = ensName(value);
  const { data: resolved, isPending: resolving } = useQuery(ensOptions(settled === value ? name : undefined, chain.id));

  const chainType = chainTypeOf(value);
  const incompatible = !advanced && !!chainType && chainType !== ChainType.EVM;
  const parsed = chainType && safeParse(receiverSchema(chainType), value);
  const target = resolved ?? (parsed?.success ? parsed.output : undefined);
  const ready = name ? !!resolved : !!chainType && !incompatible;

  function submit(to: string, type: ChainType, ens?: string) {
    selectionRef.current += 1;
    const preset = safeParse(Address, asset);
    const locked = scannedRef.current?.receiver === to ? scannedRef.current.network : undefined;
    router.push(
      preset.success && type === ChainType.EVM && (!locked || locked === fromChain)
        ? {
            pathname: "/send-funds/amount",
            params: {
              receiver: to,
              ens,
              chainType: type,
              network: locked,
              asset: preset.output,
              ...(typeof fromChain === "string" && { fromChain, toChain: fromChain }),
            },
          }
        : { pathname: "/send-funds/asset", params: { receiver: to, ens, chainType: type, network: locked } },
    );
  }

  return (
    <SafeView className="size-full pb-0" keyboard>
      <View className="gap-5 size-full p-4 pb-0">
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
            {t("Send to")}
          </Text>
          <View ref={cogRef}>
            <IconButton
              icon={Settings}
              aria-label={t("Send settings")}
              onPress={() => {
                setSettings(true);
              }}
            />
          </View>
        </View>
        <ScrollView
          contentContainerClassName="grow"
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 justify-between gap-6">
            <View className="gap-4">
              <View className="gap-6">
                <form.Field name="receiver">
                  {({ state: { meta }, handleBlur, handleChange }) => (
                    <View className="gap-1">
                      <View className="flex-row items-center gap-1 pl-3 border border-border rounded-xl overflow-hidden">
                        <Search size={20} className="text-subtle" />
                        <TextInput
                          className="flex-1 border-0"
                          placeholder={t("Enter ENS or wallet address")}

                          value={value}
                          onChangeText={handleChange}
                          onBlur={handleBlur}
                          autoCapitalize="none"
                        />
                        {name && resolving ? (
                          <View className="w-10 h-10 bg-background items-center justify-center">
                            <Spinner size="sm" className="text-link" />
                          </View>
                        ) : value ? (
                          <Pressable
                            className="p-2 bg-background active:opacity-70"
                            role="button"
                            aria-label={t("Clear")}
                            onPress={() => {
                              handleChange("");
                            }}
                          >
                            <X size={24} className="text-link" />
                          </Pressable>
                        ) : (
                          <Pressable
                            className="p-2 bg-background active:opacity-70"
                            role="button"
                            aria-label={t("Scan QR code")}
                            onPress={() => {
                              router.push("/send-funds/qr");
                            }}
                          >
                            <QrCode size={24} className="text-link" />
                          </Pressable>
                        )}
                      </View>
                      {name && !resolved && !resolving ? (
                        <Text className="p-2 text-danger" footnote>
                          {t("No address found for {{name}}", { name })}
                        </Text>
                      ) : !name && value && meta.isBlurred && !chainType ? (
                        <Text className="p-2 text-danger" footnote>
                          {t("Invalid receiver address")}
                        </Text>
                      ) : undefined}
                    </View>
                  )}
                </form.Field>
                {advanced && (
                  <AnimatedView
                    entering={FadeInUp.duration(180)}
                    exiting={FadeOutUp.duration(150)}
                    className="flex-row gap-1 self-center items-center px-3 py-2 rounded-xl bg-surface-secondary"
                  >
                    <Text caption2 className="text-muted">
                      {t("Advanced mode on.")}
                    </Text>
                    <Text
                      emphasized
                      caption2
                      className="text-link underline active:opacity-70"
                      role="button"
                      onPress={() => {
                        setAdvanced(false);
                      }}
                    >
                      {t("Turn off")}
                    </Text>
                  </AnimatedView>
                )}
                {incompatible && (
                  <View className="p-3 rounded-xl bg-danger-soft">
                    <Text caption2 className="text-danger">
                      {t("This is a {{network}} address. Turn on Advanced mode to send to other networks.", {
                        network: chains?.find((item) => item.chainType === chainType)?.name ?? "",
                      })}{" "}
                      <Text
                        emphasized
                        caption2
                        className="text-link underline active:opacity-70"
                        role="link"
                        onPress={() => {
                          setAdvanced(true);
                        }}
                      >
                        {t("Turn it on")}
                      </Text>
                    </Text>
                  </View>
                )}
              </View>
              {!!target && (
                <View className="gap-4">
                  <Pressable
                    className="flex-row gap-2 items-center active:opacity-70"
                    role="button"
                    aria-label={name ?? target}
                    onPress={() => {
                      submit(target, chainType ?? ChainType.EVM, name);
                    }}
                  >
                    <View className="p-2 rounded-xl bg-surface">
                      <Wallet size={20} className="text-foreground" />
                    </View>
                    <Text className={cn("flex-1", !name && "font-mono")} subHeadline numberOfLines={1}>
                      {name ?? shortenHex(target, 6, 6)}
                    </Text>
                    <Check size={16} className="text-success" />
                  </Pressable>
                  {!savedContacts?.some(({ address }) => address === target) && (
                    <Pressable
                      className="flex-row gap-2 items-center active:opacity-70"
                      role="button"
                      aria-label={t("Save contact")}
                      onPress={() => {
                        queryClient.setQueryData<Contact[] | undefined>(["contacts", "saved", account], (old) => [
                          { address: target, chainType: chainType ?? ChainType.EVM, ens: name ?? "" },
                          ...(old ?? []),
                        ]);
                        toast.success(t("Contact saved successfully"), { duration: 2000 });
                      }}
                    >
                      <View className="p-2 rounded-xl bg-surface">
                        <Plus size={20} className="text-accent-soft-foreground" />
                      </View>
                      <Text subHeadline>{t("Save contact")}</Text>
                    </Pressable>
                  )}
                </View>
              )}
              {!value && (
                <View className="gap-8">
                  {(
                    [
                      {
                        title: t("Contacts"),
                        contacts: savedContacts,
                        list: "saved",
                      },
                      {
                        title: t("Recent"),
                        contacts: recentContacts,
                        list: "recent",
                      },
                    ] as const
                  ).map(({ title, contacts, list }) =>
                    contacts?.length ? (
                      <View key={title} className="gap-6">
                        <View className="flex-row gap-2 items-center">
                          <ContactIcon size={16} className="text-muted" />
                          <Text className="flex-1 text-muted" subHeadline>
                            {title}
                          </Text>
                          {list === "recent" && (
                            <Pressable
                              className="flex-row gap-1 items-center active:opacity-70"
                              role="button"
                              aria-label={t("Clear all")}
                              onPress={() => {
                                queryClient.setQueryData<Contact[]>(["contacts", "recent", account], []);
                                toast.success(t("Recent contacts cleared"), { duration: 2000 });
                              }}
                            >
                              <Text emphasized footnote className="text-link">
                                {t("Clear all")}
                              </Text>
                              <X size={16} className="text-link" />
                            </Pressable>
                          )}
                        </View>
                        <View className="gap-6">
                          {contacts.map((contact) => (
                            <Pressable
                              key={contact.address}
                              className="flex-row gap-2 items-center active:opacity-70"
                              role="button"
                              aria-label={contact.ens || contact.address}
                              onPress={() => {
                                const type = contact.chainType ?? ChainType.EVM;
                                if (type !== ChainType.EVM && !advanced) setAdvanced(true);
                                if (contact.ens) {
                                  const current = ++selectionRef.current;
                                  queryClient
                                    .fetchQuery(ensOptions(contact.ens, chain.id))
                                    .then((address) => {
                                      if (current === selectionRef.current)
                                        submit(address ?? contact.address, type, contact.ens);
                                    })
                                    .catch(() => {
                                      if (current === selectionRef.current) submit(contact.address, type, contact.ens);
                                    });
                                } else {
                                  submit(contact.address, type);
                                }
                              }}
                            >
                              <View>
                                <View className="rounded-full overflow-hidden">
                                  <Blocky seed={contact.address} />
                                </View>
                                {!!contact.chainType && contact.chainType !== ChainType.EVM && (
                                  <View className="absolute -bottom-0.5 -right-0.5 border border-background rounded-full overflow-hidden">
                                    <ChainLogo
                                      chainId={chains?.find((item) => item.chainType === contact.chainType)?.id}
                                      size={16}
                                    />
                                  </View>
                                )}
                              </View>
                              <View className="gap-1 flex-1">
                                <Text subHeadline>{contact.ens || shortenHex(contact.address, 6, 6)}</Text>
                                {!!contact.date && (
                                  <Text caption className="text-muted" numberOfLines={1}>
                                    {t("Sent on {{date}}", {
                                      date: new Date(contact.date).toLocaleDateString(language, {
                                        month: "long",
                                        day: "numeric",
                                      }),
                                    })}
                                  </Text>
                                )}
                              </View>
                              {list === "recent" ? (
                                !savedContacts?.some(({ address }) => address === contact.address) && (
                                  <IconButton
                                    icon={Plus}
                                    size={16}
                                    className="text-link"
                                    aria-label={t("Save contact")}
                                    onPress={(event) => {
                                      event.stopPropagation();
                                      queryClient.setQueryData<Contact[] | undefined>(
                                        ["contacts", "saved", account],
                                        (old) => [
                                          { address: contact.address, chainType: contact.chainType, ens: contact.ens },
                                          ...(old ?? []),
                                        ],
                                      );
                                      toast.success(t("Contact saved successfully"), { duration: 2000 });
                                    }}
                                  />
                                )
                              ) : (
                                <IconButton
                                  icon={Pencil}
                                  size={16}
                                  className="text-link"
                                  aria-label={t("Edit contact")}
                                  onPress={(event) => {
                                    event.stopPropagation();
                                    Keyboard.dismiss();
                                    setEditing({ address: contact.address, ens: contact.ens, list });
                                  }}
                                />
                              )}
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    ) : undefined,
                  )}
                </View>
              )}
            </View>
            <Button
              disabled={!ready}
              onPress={() => {
                if (!chainType && !resolved) return;
                submit(
                  resolved ?? (parsed?.success ? parsed.output : value),
                  resolved ? ChainType.EVM : (chainType ?? ChainType.EVM),
                  resolved ? name : undefined,
                );
              }}
            >
              <Button.Label>{ready ? t("Continue") : t("Enter recipient's address")}</Button.Label>
            </Button>
          </View>
        </ScrollView>
      </View>
      <AdvancedSheet
        advanced={!!advanced}
        open={settings}
        onChange={setAdvanced}
        onClose={() => {
          setSettings(false);
        }}
      />
      {!spotlightSeen && (
        <Spotlight
          label={t("Turn on Advanced mode at any time")}
          targetRef={cogRef}
          onDismiss={() => {
            queryClient.setQueryData(["settings", "advanced-spotlight"], true);
          }}
          onPress={() => {
            setSettings(true);
          }}
        >
          <Text footnote className="text-center">
            <Trans
              i18nKey="Turn on <strong>Advanced mode</strong> at any time"
              components={{ strong: <Text emphasized footnote /> }}
            />
          </Text>
        </Spotlight>
      )}
      <ContactSheet
        contact={editing}
        onClose={() => {
          setEditing(undefined);
        }}
        onDelete={() => {
          if (!editing) return;
          queryClient.setQueryData<Contact[] | undefined>(["contacts", editing.list, account], (old) =>
            old?.filter(({ address }) => address !== editing.address),
          );
          setEditing(undefined);
        }}
      />
    </SafeView>
  );
}

type Contact = { address: string; chainType?: ChainType; date?: number; ens: string };

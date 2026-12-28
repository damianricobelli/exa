import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { ChainType } from "@lifi/sdk";
import { useQueries, useQuery } from "@tanstack/react-query";
import { isAddress, isAddressEqual } from "viem";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shorten-hex";

import ContactRow from "./contact-row";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { Landmark } from "../../generated/icons/landmark";
import { payeeSummary } from "../../utils/bank-details";
import { currencies } from "../../utils/currencies";
import ensOptions, { ensName } from "../../utils/ens-options";
import { lifiChainsOptions } from "../../utils/lifi";
import { holderQuery, type OfframpCurrency } from "../../utils/offramp";
import queryClient from "../../utils/query-client";
import recipient from "../../utils/recipient";
import reportError from "../../utils/report-error";
import { APIError } from "../../utils/server";
import useAccount from "../../utils/use-account";
import useBusiness from "../../utils/use-business";
import useContacts, { payeeId, type Contact } from "../../utils/use-contacts";
import useIsBusiness from "../../utils/use-is-business";
import useRampProviders from "../../utils/use-ramp-providers";
import useSendCrypto from "../../utils/use-send-crypto";
import useSettled from "../../utils/use-settled";
import exa from "../../utils/wagmi/exa";
import Transfers from "../business/transfers";
import RampButton from "../ramp/ramp-button";
import ContactSheet from "../send-funds/contact-sheet";
import Retry from "../send-funds/retry";
import Avatar from "../shared/avatar";
import ChainLogo from "../shared/chain-logo";
import CurrencyLogo from "../shared/currency-logo";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import Section from "../shared/section";
import Text from "../shared/text";

export default function Destinations({ search }: { search: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const sendCrypto = useSendCrypto();
  const { address: account } = useAccount({ config: exa });
  const { contacts } = useContacts(search);
  const { countryCode, isKYCApproved, isPending, providers } = useRampProviders("offramp");
  const business = useIsBusiness();
  const verified = isKYCApproved || business;
  const { locked, transfers } = useBusiness();
  const loading = (business || !!countryCode) && isPending;
  const { data: chains } = useQuery(lifiChainsOptions);
  const [chosen, setChosen] = useState<Contact>();
  const [choosing, setChoosing] = useState(false);
  const settled = useSettled(search) === search;

  const { banks = [], code: pix, crypto, form, hint, name, problem } = recipient(search, t);
  const code = business ? undefined : pix;
  const setup = business && (locked || transfers !== "completed") && (!!form || banks.length > 0);
  const accounts = new Set(contacts.flatMap((contact) => contact.accounts.map(({ id }) => id)));
  const manteca = providers?.manteca;
  const supported = manteca?.off.currencies ?? [];
  const reachable = banks.filter(
    (currency) => supported.includes(currency) && !accounts.has(payeeId(currency, search)),
  );
  const active = manteca?.status === "ACTIVE";
  const lookups = useQueries({
    queries: reachable.map((currency) => ({
      ...holderQuery(search, currency),
      enabled: settled && active,
      retry: false,
    })),
  });
  const holders = reachable.flatMap((currency, index) => {
    const lookup = lookups[index];
    return lookup ? [{ currency, data: lookup.data, error: lookup.error, refetch: lookup.refetch }] : [];
  });
  const searching = active && holders.some(({ data, error }) => !data && !error);
  const found = holders.flatMap(({ currency, data }) => (data ? [{ currency, ...data }] : []));
  const failed = holders.find(({ error }) => error && !(error instanceof APIError && error.text === "invalid key"));
  const ens = name && !searching && found.length === 0 && !failed ? ensName(name) : undefined;
  const { data: resolved, isLoading: resolving } = useQuery(ensOptions(settled ? ens : undefined, chain.id));

  const own = crypto && isAddress(crypto.address) && account && isAddressEqual(crypto.address, account);
  const known = crypto && accounts.has(crypto.address);
  const foreign = form && providers?.bridge.off.currencies.includes(form.currency);
  const pending = searching || resolving || (!!ens && !settled) || ((!!form || banks.length > 0) && loading);
  const matched = found.length > 0 || !!resolved || !!code || (!!crypto && !own && !known) || !!foreign;
  const gated = !active && reachable.length > 0;
  const unverified = !verified && (!!form || banks.length > 0) && contacts.length === 0;
  const missing =
    settled && !pending && !matched && !gated && !unverified && !setup && !failed && contacts.length === 0;
  const message = own
    ? t("This is your own account's address.")
    : (problem ??
      (missing && form && !loading
        ? t("Sending to {{currency}} accounts isn't available for you yet.", {
            currency: t(currencies[form.currency].shortName),
          })
        : missing && banks.length > 0 && reachable.length === 0 && !loading && !ens
          ? banks[0] && banks.length === 1
            ? t("Sending to {{currency}} accounts isn't available for you yet.", {
                currency: t(currencies[banks[0]].shortName),
              })
            : t("We couldn't find that account. Check how it's written.")
          : pix && business
            ? t("Paying with PIX codes isn't available for businesses yet.")
            : missing && reachable.length > 0
              ? t("We couldn't find that account. Check how it's written.")
              : missing && ens
                ? t("No address found for {{name}}", { name: ens })
                : undefined));

  function choose(currency: OfframpCurrency) {
    queryClient.setQueryData(["offramp", "destination"], search);
    router.navigate({ pathname: "/send-funds/offramp-amount", params: { currency } });
  }

  return (
    <View className="gap-5">
      {(matched || pending || gated || unverified || setup || !!failed) && (
        <View role="status" aria-busy={pending}>
          {crypto && !own && !known && (
            <Row
              leading={
                crypto.chainType === ChainType.EVM ? (
                  <Avatar name={crypto.address} currency="USDC" />
                ) : (
                  <View className="overflow-hidden rounded-full">
                    <ChainLogo chainId={chains?.find((item) => item.chainType === crypto.chainType)?.id} size={40} />
                  </View>
                )
              }
              title={shortenHex(crypto.address, 6, 6)}
              subtitle={
                crypto.chainType === ChainType.EVM
                  ? t("Crypto address")
                  : (chains?.find((item) => item.chainType === crypto.chainType)?.name ?? t("Crypto address"))
              }
              onPress={() => {
                sendCrypto(crypto.address, crypto.chainType);
              }}
            />
          )}
          {!!resolved && ens && (
            <Row
              leading={<Avatar name={ens} currency="USDC" />}
              title={ens}
              subtitle={shortenHex(resolved, 6, 6)}
              onPress={() => {
                sendCrypto(resolved, ChainType.EVM, ens);
              }}
            />
          )}
          {code && (
            <Row
              leading={<CurrencyLogo currency="BRL" />}
              title={code.ownerName}
              subtitle={t("PIX code")}
              onPress={() => {
                router.navigate({ pathname: "/qr/pay", params: { qr: search } });
              }}
            />
          )}
          {foreign && (
            <Row
              leading={<CurrencyLogo currency={form.currency} />}
              title={form.value}
              subtitle={t(currencies[form.currency].name)}
              onPress={() => {
                queryClient.setQueryData(["offramp", "account"], form.value);
                router.navigate({
                  pathname: "/send-funds/new-recipient",
                  params: { currency: form.currency, provider: "bridge", found: "1" },
                });
              }}
            />
          )}
          {found.map(({ account: number, currency, legalId, name: holder }) => (
            <Row
              key={currency}
              leading={<Avatar name={holder} currency={currency} />}
              title={holder}
              subtitle={`${payeeSummary({ account: number, destination: search }, t)}\n${legalId}`}
              onPress={() => {
                choose(currency);
              }}
            />
          ))}
          {gated &&
            reachable.map((currency) => (
              <RampButton
                key={currency}
                currency={currency}
                destination={search}
                direction="offramp"
                provider="manteca"
                status={manteca?.status ?? "NOT_STARTED"}
              />
            ))}
          {unverified && (
            <Row
              icon={Landmark}
              title={t("Verify your identity to send to a bank")}
              onPress={() => {
                router.navigate("/identity");
              }}
            />
          )}
          {setup && <Transfers />}
          {pending && !setup && <RowSkeleton trailing={false} />}
          {failed && !pending && (
            <View className="px-5">
              <Retry
                message={t("Couldn't search this account. Please try again.")}
                onRetry={() => {
                  failed.refetch().catch(reportError);
                }}
              />
            </View>
          )}
        </View>
      )}
      {contacts.length > 0 && (
        <Section title={t("Matches")}>
          {contacts.map((contact) => (
            <ContactRow
              key={contact.id}
              contact={contact}
              onChoose={() => {
                setChosen(contact);
                setChoosing(true);
              }}
            />
          ))}
        </Section>
      )}
      {message ? (
        <View role="alert" className="flex-row items-start gap-2 px-5">
          <CircleAlert size={18} className="text-danger" />
          <Text footnote className="flex-1 text-danger">
            {message}
          </Text>
        </View>
      ) : (
        !matched &&
        !pending &&
        !gated &&
        !unverified &&
        !setup &&
        !failed &&
        contacts.length === 0 && (
          <Text footnote role="status" className="px-5 py-6 text-center text-muted">
            {hint ?? t("Keep typing.")}
          </Text>
        )
      )}
      <ContactSheet
        open={choosing}
        contact={chosen}
        onClose={() => {
          setChoosing(false);
        }}
      />
    </View>
  );
}

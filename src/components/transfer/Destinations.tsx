import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { isAddress } from "viem";
import { normalize } from "viem/ens";

import shortenHex from "@exactly/common/shortenHex";

import { currencies } from "../../utils/currencies";
import { isDestination, offrampCurrencies } from "../../utils/offramp";
import useContacts from "../../utils/useContacts";
import Avatar from "../shared/Avatar";
import CurrencyLogo from "../shared/CurrencyLogo";
import Row from "../shared/Row";
import Text from "../shared/Text";

export default function Destinations({ search }: { search: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const contacts = useContacts(search);
  const crypto = isAddress(search) || named(search);
  const matches = crypto ? [] : offrampCurrencies.filter((currency) => isDestination(search, currency));
  if (!crypto && contacts.length + matches.length === 0) {
    return (
      <Text footnote role="status" className="px-5 text-muted">
        {t("Nobody matches. Write the full alias, CBU, CVU, key or address to send to a new account.")}
      </Text>
    );
  }
  return (
    <View>
      {contacts.map(({ currency, detail, id, name, open }) => (
        <Row
          key={id}
          leading={<Avatar name={name} currency={currency} />}
          title={name}
          subtitle={detail}
          onPress={open}
        />
      ))}
      {crypto && !contacts.some(({ id, name }) => id === search || name === search) && (
        <Row
          leading={<CurrencyLogo currency="USDC" />}
          title={isAddress(search) ? shortenHex(search, 6, 6) : search}
          subtitle={t("Digital assets")}
          onPress={() => {
            router.push({ pathname: "/send-funds/receiver", params: { receiver: search } });
          }}
        />
      )}
      {matches
        .filter((currency) => !contacts.some(({ id }) => id === `${currency}:${search}`))
        .map((currency) => (
          <Row
            key={currency}
            leading={<CurrencyLogo currency={currency} />}
            title={search}
            subtitle={t(currencies[currency].name)}
            onPress={() => {
              router.push({ pathname: "/send-funds/destination", params: { currency, destination: search } });
            }}
          />
        ))}
    </View>
  );
}

function named(text: string) {
  if (!/\.eth$/i.test(text)) return false;
  try {
    return !!normalize(text);
  } catch {
    return false;
  }
}

import React, { use } from "react";
import { useTranslation } from "react-i18next";

import { usePathname, useRouter } from "expo-router";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";
import MAX_INSTALLMENTS from "@exactly/common/max-installments";

import InfoSheet from "./info-sheet";
import Button from "./styled-button";
import Text from "./text";
import TextButton from "./text-button";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/report-error";
import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import useMarkets from "../../utils/use-markets";
import PaneContext from "../context/pane-context";

export default function TopicSheet({ onClose, open, topic }: { onClose: () => void; open: boolean; topic?: Topic }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const pane = use(PaneContext) === "pane";
  const topics = useTopics();
  const content = topic && topics[topic];
  const article = content?.article;
  return (
    <InfoSheet popover open={open} title={content?.title ?? ""} onClose={onClose}>
      {content?.paragraphs.map((paragraph) => (
        <Text key={paragraph} subHeadline>
          {paragraph}
        </Text>
      ))}
      {!!article && (
        <TextButton
          footnote
          align="start"
          onPress={() => {
            presentArticle(article).catch(reportError);
          }}
        >
          {t("Read more in the help center")}
        </TextButton>
      )}
      {topic === "liquidation" && (
        <Button
          onPress={() => {
            onClose();
            router.navigate("/add-funds");
          }}
        >
          <Button.Label>{t("Add assets")}</Button.Label>
        </Button>
      )}
      {topic === "installments" && pathname !== "/next-purchases" && (
        <Button
          onPress={() => {
            onClose();
            router.navigate("/next-purchases");
          }}
        >
          <Button.Label>{t("Compare costs")}</Button.Label>
        </Button>
      )}
      {!pane && (
        <Button variant="secondary" onPress={onClose}>
          <Button.Label>{t("Got it")}</Button.Label>
        </Button>
      )}
    </InfoSheet>
  );
}

export function useTopics(): Record<Topic, { article?: string; paragraphs: string[]; title: string }> {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { markets } = useMarkets();
  const business = useIsBusiness();
  const desktop = useDesktop();
  const penaltyRate = markets?.find(({ market }) => market === marketUSDCAddress)?.penaltyRate;
  const late = penaltyRate
    ? [
        t("Each installment is due every 4 weeks and you pay it yourself. If you're late, {{rate}} is added per day.", {
          rate: (Number(penaltyRate * 86_400n) / 1e18).toLocaleString(language, {
            style: "percent",
            maximumFractionDigits: 2,
          }),
        }),
      ]
    : [];
  return {
    networks: {
      article: business ? "18925786" : "9056481",
      title: t("Supported networks"),
      paragraphs: [
        t("The card uses assets on OP Mainnet."),
        t(
          "You can also receive on Base, Ethereum, Arbitrum, Polygon and BNB Chain, but you have to move them to OP Mainnet before spending.",
        ),
        t("Solana, Tron and Stellar have their own address. You'll find it in Deposit, Crypto."),
      ],
    },
    deposits: {
      article: business ? "18925772" : "8950801",
      title: t("How deposits work"),
      paragraphs: [
        t("Bank transfers arrive as USDC on OP Mainnet, ready to spend."),
        t(
          "Banks only accept transfers from allowed accounts or names. Each currency shows where you can receive from.",
        ),
        t("Crypto arrives as is, on the network you choose. On OP Mainnet it earns and backs your card."),
      ],
    },
    yield: {
      article: "12633694",
      title: t("Annual yield (APR)"),
      paragraphs: [
        t("It's the average of what your collateral assets earn. The one you hold the most of weighs more."),
        t("Stocks and assets that don't work as collateral aren't counted."),
        t(
          "It comes from the interest paid by people who borrow on Exactly Protocol. It changes all the time and isn't guaranteed.",
        ),
      ],
    },
    fees: {
      article: "8950801",
      title: t("Account costs"),
      paragraphs: [
        t("In pesos, the exchange cost is already in the quote."),
        t("In other currencies, the cost of receiving is shown next to your account details."),
        t("Before you confirm a send you see the exact cost."),
      ],
    },
    installments: {
      article: "9465994",
      title: t("Pay now or in installments"),
      paragraphs: [
        t("Pay now takes each purchase from your dollars on OP Mainnet."),
        t(
          "In installments you don't sell your crypto: it stays as collateral and you pay in 1 to {{max}} installments at a fixed rate.",
          {
            max: MAX_INSTALLMENTS,
          },
        ),
        t("With pay now you can spend your USDC on OP Mainnet. In installments, the limit depends on your collateral."),
        t("You can change it before each purchase. It doesn't change the ones you already made."),
        ...late,
      ],
    },
    collateral: {
      article: "8950805",
      title: t("What collateral is"),
      paragraphs: [
        t("It's the assets that back your installments and loans. Meanwhile they're still yours and keep earning."),
        t("If their value drops too much against your debt, part of them can be sold to cover it."),
        t("The yield is variable and isn't guaranteed."),
      ],
    },
    credit: {
      title: t("Credit limit"),
      paragraphs: [
        t("It adds up what each collateral asset on {{chain}} backs, minus what you already owe.", {
          chain: chain.name,
        }),
        t("Each asset backs a different share: $100 in USDC gives you more limit than $100 in OP."),
        t("It changes with the value of your assets."),
      ],
    },
    loan: {
      article: "11541409",
      title: t("How the loan works"),
      paragraphs: [
        t("You receive USDC at a fixed rate and your assets stay as collateral. There's no credit check."),
        t("The funding comes from Exactly Protocol, a decentralized protocol. Exa doesn't lend the money."),
        ...late,
      ],
    },
    liquidation: {
      article: "9975910",
      title: t("Liquidation risk"),
      paragraphs: [
        t("The value of your collateral is close to the minimum your debt requires."),
        t("If it keeps dropping, part of your assets can be sold automatically."),
        t("To avoid it, pay installments or add assets on OP Mainnet."),
      ],
    },
    stocks: {
      article: "17155255",
      title: t("Tokenized stocks"),
      paragraphs: [
        t("They're tokens that follow the price of a stock. You can buy and sell them all day, every day."),
        t("With the stock market closed, the price can differ from the last close."),
        t("They don't back installments or loans."),
      ],
    },
    "local-currency": {
      title: t("Pay in local currency"),
      paragraphs: [
        t(
          "If a terminal asks, choose the local currency. In dollars, the merchant's bank sets its own exchange rate and it can cost up to 18% more.",
        ),
      ],
    },
    passkey: {
      title: t("How your passkey works"),
      paragraphs: [
        t(
          desktop
            ? "You sign in and confirm with your fingerprint, your face or the code of your computer or phone. There's no password to remember."
            : "You sign in and confirm with your face, your fingerprint or your phone's code. There's no password to remember.",
        ),
        t("It only works in Exa, so no fake site can ask you for it."),
        t(
          desktop
            ? "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single device and you lose it, you lose your access."
            : "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single phone and you lose it, you lose your access.",
        ),
      ],
    },
  };
}

export type Topic =
  | "collateral"
  | "credit"
  | "deposits"
  | "fees"
  | "installments"
  | "liquidation"
  | "loan"
  | "local-currency"
  | "networks"
  | "passkey"
  | "stocks"
  | "yield";

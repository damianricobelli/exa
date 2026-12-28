import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { presentArticle, presentCollection } from "../../utils/intercom";
import reportError from "../../utils/report-error";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Section from "../shared/section";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Questions() {
  const { t } = useTranslation();
  const questions = useQuestions();
  const [selected, setSelected] = useState<Question>("documents");
  const [open, setOpen] = useState(false);
  return (
    <Section title={t("Frequently asked questions")}>
      {(["documents", "card", "accounts", "duration"] as const).map((question) => (
        <Row
          key={question}
          title={questions[question].title}
          onPress={() => {
            setSelected(question);
            setOpen(true);
          }}
        />
      ))}
      <Row
        title={t("See the business help center")}
        onPress={() => {
          presentCollection("19829680").catch(reportError);
        }}
      />
      <QuestionSheet
        open={open}
        question={selected}
        onClose={() => {
          setOpen(false);
        }}
      />
    </Section>
  );
}

export function QuestionSheet({ onClose, open, question }: { onClose: () => void; open: boolean; question: Question }) {
  const { t } = useTranslation();
  const { article, paragraphs, title } = useQuestions()[question];
  return (
    <InfoSheet open={open} title={title} onClose={onClose}>
      {paragraphs.map((paragraph) => (
        <Text key={paragraph} subHeadline>
          {paragraph}
        </Text>
      ))}
      <TextButton
        footnote
        align="start"
        onPress={() => {
          presentArticle(article).catch(reportError);
        }}
      >
        {t("Read more in the help center")}
      </TextButton>
      <Button variant="secondary" onPress={onClose}>
        <Button.Label>{t("Got it")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}

function useQuestions(): Record<Question, { article: string; paragraphs: string[]; title: string }> {
  const { t } = useTranslation();
  return {
    documents: {
      article: "18925751",
      title: t("Which documents do I need?"),
      paragraphs: [
        t("The company's formation document, such as the certificate of incorporation, and its tax ID."),
        t("A document that shows who owns 25% or more: shareholder register, operating agreement or signed cap table."),
        t("Proof of the business address from the last 90 days."),
        t("Each owner with 25% or more also completes an ID check with a selfie."),
      ],
    },
    card: {
      article: "18925766",
      title: t("How do I get the company card?"),
      paragraphs: [
        t("Verify your company for the card and accept its terms once it's approved."),
        t("Then add the name and email of the person who will use it. After a short review, the card is issued here."),
      ],
    },
    accounts: {
      article: "18925772",
      title: t("Which accounts can I open?"),
      paragraphs: [
        t("One in dollars, with account and routing number, for ACH and wires. One in euros, with IBAN, for SEPA."),
        t("What you receive becomes USDC. You can withdraw to your company's bank account in dollars or euros."),
      ],
    },
    duration: {
      article: "18925762",
      title: t("How long does the review take?"),
      paragraphs: [
        t("Usually 3 to 5 business days once you've submitted everything."),
        t("The card and the transfers are reviewed separately, so one can be approved before the other."),
      ],
    },
  };
}

type Question = "accounts" | "card" | "documents" | "duration";

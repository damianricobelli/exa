import { useTranslation } from "react-i18next";

import useBusiness, { type Step } from "../../utils/use-business";

export default function useSetupSteps(): SetupStep[] {
  const { t } = useTranslation();
  const { approved, card, locked, profile, requirement, transfers } = useBusiness();
  const status = (step: Step | undefined, pending: string, review = t("Review takes 3 to 5 business days.")) =>
    step === "action"
      ? t("We need more information before we can continue.")
      : step === "review"
        ? review
        : step === "failed"
          ? t("It wasn't approved. Contact support to continue.")
          : step === "unavailable"
            ? t("Not available for your business yet. Contact support to continue.")
            : pending;
  return [
    {
      id: "profile",
      locked: false,
      step: profile,
      subtitle: status(profile, t("Your company's details and owners.")),
      title: profile === "completed" ? t("Business verified") : t("Verify your business"),
    },
    {
      id: "card",
      locked,
      step: card,
      subtitle: status(
        card,
        requirement === "terms"
          ? t("Your business is approved. Accept the terms to continue.")
          : requirement === "representative"
            ? t("Add the details of the person who will use the card.")
            : t("To pay for ads, software and vendors."),
        approved ? t("We’re reviewing the card user. Your card will be issued once approved.") : undefined,
      ),
      title: card === "completed" && !locked ? t("Company card") : t("Get the company card"),
    },
    {
      id: "transfers",
      locked,
      step: transfers,
      subtitle: status(transfers, t("To receive and send bank transfers.")),
      title: transfers === "completed" && !locked ? t("USD and EUR accounts") : t("Open USD and EUR accounts"),
    },
  ];
}

export type SetupStep = {
  id: "card" | "profile" | "transfers";
  locked: boolean;
  step?: Step;
  subtitle: string;
  title: string;
};

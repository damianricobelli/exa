import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";

import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useRolloverCheck from "../../utils/useRolloverCheck";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function RolloverIntroSheet({
  payment,
  onClose,
}: {
  onClose: () => void;
  payment?: { chainId: number; maturity: string };
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [displayPayment, setDisplayPayment] = useState(payment);
  const { checking, check, cancel } = useRolloverCheck(displayPayment?.chainId ?? chain.id);

  if (payment) {
    if (payment !== displayPayment) setDisplayPayment(payment);
    if (!open) setOpen(true);
  }

  const close = useCallback(() => {
    cancel();
    setOpen(false);
    onClose();
  }, [cancel, onClose]);

  useEffect(() => cancel, [cancel, displayPayment]);

  const navigate = useCallback(() => {
    check()
      .then((ok) => {
        if (!ok) return;
        queryClient.setQueryData<boolean>(["settings", "rollover-intro-shown"], true);
        close();
        router.navigate({
          pathname: "/roll-debt",
          params: { maturity: displayPayment?.maturity, chainId: displayPayment && String(displayPayment.chainId) },
        });
      })
      .catch(reportError);
  }, [check, close, router, displayPayment]);

  return (
    <InfoSheet open={open} onClose={close} title={t("Move to the next date")}>
      <Text subHeadline className="text-muted">
        {t(
          "Your installment moves 4 weeks forward. You avoid the late payment fee and pay interest for the extra time.",
        )}
      </Text>
      <Text footnote className="text-muted">
        {t("You'll see the new total before confirming.")}
      </Text>
      <Button className="mt-1" loading={checking} onPress={navigate}>
        <Button.Label>{t("See the new total")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}

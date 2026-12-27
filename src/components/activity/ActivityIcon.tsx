import React from "react";
import { View } from "react-native";

import CategoryIcon from "./CategoryIcon";
import PayIcon from "./PayIcon";
import { ArrowDownToLine } from "../../generated/icons/ArrowDownToLine";
import { ArrowUpFromLine } from "../../generated/icons/ArrowUpFromLine";
import { CircleDollarSign } from "../../generated/icons/CircleDollarSign";
import { ClockAlert } from "../../generated/icons/ClockAlert";
import { Import } from "../../generated/icons/Import";
import { ShoppingCart } from "../../generated/icons/ShoppingCart";
import { SquareDashed } from "../../generated/icons/SquareDashed";
import Image from "../shared/Image";
import cn from "../../utils/cn";

import type payState from "./payState";
import type { ActivityItem } from "../../utils/queryClient";

export default function ActivityIcon({
  item,
  pay,
  processing = false,
  refund = false,
  variant,
}: {
  item: Pick<ActivityItem, "type"> & {
    merchant?: { icon?: string | undefined; mcc?: string | undefined; name: string };
  };
  pay?: ReturnType<typeof payState>;
  processing?: boolean;
  refund?: boolean;
  variant: keyof typeof variants;
}) {
  const size = variants[variant];
  const card = item.type === "panda" || (item.type === "card" && variant === "details");
  const uri = card && !refund && !processing ? item.merchant?.icon : undefined;
  return (
    <View
      className={cn("items-center justify-center", uri ? "bg-white" : "bg-surface-secondary")}
      style={{ width: size.frame, height: size.frame, borderRadius: size.radius }}
    >
      {pay ? (
        <PayIcon state={pay} size={size.pay} />
      ) : uri ? (
        <Image
          source={{ uri }}
          recyclingKey={uri}
          style={{ width: size.logo, height: size.logo }}
          contentFit="contain"
        />
      ) : refund ? (
        <Import {...size.icon} className="text-success" />
      ) : processing ? (
        <ClockAlert {...size.icon} className="text-warning-soft-foreground" />
      ) : card ? (
        <CategoryIcon {...size.icon} mcc={item.merchant?.mcc} />
      ) : item.type === "card" ? (
        <ShoppingCart {...size.icon} className="text-foreground" />
      ) : item.type === "received" ? (
        <ArrowDownToLine {...size.icon} className="text-success-soft-foreground" />
      ) : item.type === "sent" ? (
        <ArrowUpFromLine {...size.icon} className="text-danger-soft-foreground" />
      ) : item.type === "repay" ? (
        <CircleDollarSign {...size.icon} className="text-danger-soft-foreground" />
      ) : (
        <SquareDashed {...size.icon} className="text-foreground" />
      )}
    </View>
  );
}

const variants = {
  row: { frame: 40, radius: 12, logo: 26, pay: 20, icon: {} },
  details: { frame: 80, radius: 20, logo: 52, pay: 40, icon: { size: 48, strokeWidth: 2 } },
} as const;

import React from "react";
import { View } from "react-native";

import CategoryIcon from "./category-icon";
import PayIcon from "./pay-icon";
import { ArrowDownToLine } from "../../generated/icons/arrow-down-to-line";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { CircleDollarSign } from "../../generated/icons/circle-dollar-sign";
import { ClockAlert } from "../../generated/icons/clock-alert";
import { Import } from "../../generated/icons/import";
import { Repeat } from "../../generated/icons/repeat";
import { ShoppingCart } from "../../generated/icons/shopping-cart";
import { SquareDashed } from "../../generated/icons/square-dashed";
import cn from "../../utils/cn";
import Image from "../shared/image";

import type payState from "./pay-state";
import type { ActivityItem } from "../../utils/query-client";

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
      className={cn("items-center justify-center", uri ? "bg-white" : "bg-surface")}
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
      ) : item.type === "deposit" || item.type === "received" ? (
        <ArrowDownToLine {...size.icon} />
      ) : item.type === "sent" ? (
        <ArrowUpRight {...size.icon} />
      ) : item.type === "convert" ? (
        <Repeat {...size.icon} />
      ) : item.type === "repay" ? (
        <CircleDollarSign {...size.icon} />
      ) : (
        <SquareDashed {...size.icon} className="text-foreground" />
      )}
    </View>
  );
}

const variants = {
  row: { frame: 40, radius: 20, logo: 26, pay: 20, icon: { size: 20 } },
  details: { frame: 72, radius: 36, logo: 44, pay: 32, icon: { size: 32 } },
} as const;

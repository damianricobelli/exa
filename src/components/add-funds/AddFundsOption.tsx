import React from "react";
import { View } from "react-native";

import Chip from "../shared/Chip";
import Row from "../shared/Row";
import Spinner from "../shared/Spinner";

export default function AddFundsOption({
  badge,
  icon,
  title,
  subtitle,
  disabled,
  loading,
  onPress,
}: {
  badge?: string;
  disabled?: boolean;
  icon: React.ReactElement;
  loading?: boolean;
  onPress: () => void;
  subtitle?: string;
  title: string;
}) {
  return (
    <Row
      className="-mx-5"
      leading={<View className="size-10 items-center justify-center rounded-full bg-surface">{icon}</View>}
      title={title}
      subtitle={subtitle}
      disabled={disabled}
      loading={loading}
      trailing={loading ? <Spinner className="text-muted" /> : badge ? <Chip label={badge} selected /> : undefined}
      onPress={onPress}
    />
  );
}

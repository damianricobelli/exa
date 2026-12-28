import React from "react";

import ExaCard from "./exa-card/exa-card";

export default function CardPreview({ frozen, onPress }: { frozen: boolean; onPress: () => void }) {
  return (
    <ExaCard
      className="aspect-[1.7] web:desktop:aspect-[1.5] web:wide:aspect-[1.586] rounded-2xl"
      revealing={false}
      frozen={frozen}
      onPress={onPress}
    />
  );
}

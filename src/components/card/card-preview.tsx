import React from "react";

import ExaCard from "./exa-card/exa-card";

export default function CardPreview({ frozen, onPress }: { frozen: boolean; onPress: () => void }) {
  return <ExaCard className="aspect-[1.7] rounded-2xl" revealing={false} frozen={frozen} onPress={onPress} />;
}

import { useEffect, useEffectEvent, useState } from "react";

import { useNavigation } from "expo-router";

import queryClient from "./query-client";
import { draft } from "./update";

export default function useDraft<T>(key: string, snapshot: () => T) {
  const [restored] = useState(() => queryClient.getQueryData<T>(["draft", key]));
  const navigation = useNavigation();
  const latest = useEffectEvent(snapshot);
  useEffect(() => {
    queryClient.removeQueries({ queryKey: ["draft", key], exact: true });
    return draft(key, () => (navigation.isFocused() ? latest() : undefined));
  }, [key, navigation]);
  return restored;
}

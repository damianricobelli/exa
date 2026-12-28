import { useEffect } from "react";

import { useNavigation } from "expo-router";
import { setBackgroundColorAsync } from "expo-system-ui";

import reportError from "./report-error";
import useColor from "./use-color";

export default function useBackgroundColor() {
  const navigation = useNavigation();
  const backgroundColor = useColor("background");
  useEffect(() => {
    navigation.setOptions({ contentStyle: { backgroundColor } });
    setBackgroundColorAsync(backgroundColor).catch(reportError);
  }, [navigation, backgroundColor]);
}

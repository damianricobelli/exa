import { useEffect } from "react";

import { useToast } from "heroui-native/toast";

import { register } from "../../utils/toast";

export default function Toaster() {
  const { toast } = useToast();
  useEffect(() => register(toast), [toast]);
  return null;
}

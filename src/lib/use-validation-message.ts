"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { parseVmsg, type ValidationKey } from "./validation";

/** Translate a message produced by `vmsg()`; unknown messages become "Invalid value". */
export function useValidationMessage() {
  const t = useTranslations("validation");
  return useCallback(
    (message: string | undefined): string | undefined => {
      if (!message) return undefined;
      const { key, values } = parseVmsg(message);
      return t.has(key as ValidationKey) ? t(key as ValidationKey, values as never) : t("invalid");
    },
    [t],
  );
}

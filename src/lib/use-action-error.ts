"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import type { ActionError } from "./action-result";

/**
 * Text for a failed action. Domain errors ("hasVehicles", …) come from `messages`
 * passed by the caller; generic ones from the `common` namespace.
 */
export function useActionErrorMessage() {
  const t = useTranslations("common");
  return useCallback(
    (error: ActionError, messages?: Partial<Record<string, string>>) => {
      const specific = messages?.[error];
      if (specific) return specific;
      switch (error) {
        case "session":
          return t("errorSession");
        case "notFound":
          return t("errorNotFound");
        case "notAllowed":
          return t("errorNotAllowed");
        default:
          return t("errorUnknown");
      }
    },
    [t],
  );
}

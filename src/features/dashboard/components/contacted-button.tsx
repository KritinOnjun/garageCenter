"use client";

import { PhoneCallIcon, Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { setReminderContacted } from "../actions";

export function ContactedButton({ jobId, contacted }: { jobId: string; contacted: boolean }) {
  const t = useTranslations("dashboard.serviceDue");
  const errorMessage = useActionErrorMessage();
  const [isPending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setReminderContacted({ job_id: jobId, contacted: !contacted });
      if (!result.ok) toast.error(errorMessage(result.error));
      else toast.success(t(contacted ? "unmarked" : "marked"));
    });
  }

  return contacted ? (
    <Button variant="ghost" size="sm" onClick={toggle} disabled={isPending}>
      <Undo2Icon data-icon="inline-start" aria-hidden />
      {t("undo")}
    </Button>
  ) : (
    <Button variant="outline" size="sm" onClick={toggle} disabled={isPending}>
      <PhoneCallIcon data-icon="inline-start" aria-hidden />
      {t("markContacted")}
    </Button>
  );
}

import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("customers") };
}

export default function Page() {
  const t = useTranslations("nav");
  return (
    <>
      <PageHeader title={t("customers")} />
      <ComingSoon />
    </>
  );
}

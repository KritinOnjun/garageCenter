import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { CustomerForm } from "@/features/customers/components/customer-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("newTitle") };
}

export default function NewCustomerPage() {
  const t = useTranslations("customers");
  return (
    <>
      <PageHeader back={{ href: "/customers", label: t("title") }} title={t("newTitle")} />
      <CustomerForm mode="create" />
    </>
  );
}

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { getCustomerForEdit } from "@/features/customers/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("editTitle") };
}

export default function EditCustomerPage({ params }: PageProps<"/[locale]/customers/[id]/edit">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditCustomerContent params={params} />
    </Suspense>
  );
}

async function EditCustomerContent({
  params,
}: Pick<PageProps<"/[locale]/customers/[id]/edit">, "params">) {
  await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [customer, t] = await Promise.all([getCustomerForEdit(id), getTranslations("customers")]);
  if (!customer) notFound();
  return (
    <>
      <PageHeader
        back={{ href: `/customers/${id}`, label: customer.full_name }}
        title={t("editTitle")}
      />
      <CustomerForm
        mode="edit"
        customerId={id}
        defaultValues={{
          full_name: customer.full_name,
          phone_1: customer.phone_1,
          phone_2: customer.phone_2 ?? "",
          address: customer.address ?? "",
          tax_id: customer.tax_id ?? "",
          tax_branch: customer.tax_branch ?? "",
          note: customer.note ?? "",
        }}
      />
    </>
  );
}

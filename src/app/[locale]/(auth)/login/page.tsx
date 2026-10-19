import type { Metadata } from "next";
import { WrenchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/features/auth/login-form";
import { RedirectIfSignedIn } from "@/features/auth/redirect-if-signed-in";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.login");
  return { title: t("title") };
}

export default function LoginPage() {
  const t = useTranslations();
  return (
    <main className="flex min-h-dvh flex-col bg-brand-50">
      <header className="flex h-16 items-center justify-between bg-brand-500 px-4 text-slate-900">
        <span className="flex items-center gap-2 text-lg font-semibold">
          <WrenchIcon className="size-6" aria-hidden />
          {t("common.appName")}
        </span>
        <LanguageSwitcher />
      </header>
      <div className="flex flex-1 items-start justify-center px-4 py-12 sm:items-center">
        <Card className="w-full max-w-md gap-6 py-8 shadow-sm">
          <CardHeader className="px-8">
            <CardTitle className="text-2xl font-semibold">{t("auth.login.title")}</CardTitle>
            <CardDescription className="text-base">{t("auth.login.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="px-8">
            <Suspense fallback={<LoginFormSkeleton />}>
              <RedirectIfSignedIn />
              <LoginForm />
            </Suspense>
            <p className="mt-6 text-sm text-muted-foreground">{t("auth.login.help")}</p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function LoginFormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden>
      <Skeleton className="h-[4.5rem] w-full" />
      <Skeleton className="h-[4.5rem] w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

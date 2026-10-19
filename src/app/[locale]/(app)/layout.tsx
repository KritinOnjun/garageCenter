import { useTranslations } from "next-intl";
import { Sidebar, TopBar } from "@/components/layout/app-chrome";

// Signed-in area. The proxy redirects anonymous visitors early; every data read
// still goes through requireUser() and Row Level Security.
export default function AppLayout({ children }: LayoutProps<"/[locale]">) {
  const t = useTranslations("common");
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:ring-3 focus:ring-ring"
      >
        {t("skipToContent")}
      </a>
      <TopBar />
      <div className="flex flex-1">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 overflow-y-auto border-r bg-sidebar lg:block">
          <Sidebar />
        </aside>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 outline-none lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

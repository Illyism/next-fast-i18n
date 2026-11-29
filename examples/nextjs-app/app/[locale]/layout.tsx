import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-fast-i18n";
import { I18nProvider } from "next-fast-i18n/client";
import type { ReactNode } from "react";
import { DEFAULT_LOCALE, LOCALES, TRAILING_SLASH } from "@/lib/config";
import { getClientMessages, getT, setRequestLocale } from "@/lib/i18n";
import "../globals.css";
import { LocaleSwitcher } from "./_components/locale-switcher";

export const metadata: Metadata = {
  title: "next-fast-i18n Next.js 16 Example",
  description: "Zero-dependency, server-first i18n for Next.js App Router.",
  formatDetection: {
    telephone: false,
  },
};

export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(LOCALES, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  // Only ship tiny shell namespaces ("nav", "locale") to the root client provider.
  const [shellMessages, tFooter] = await Promise.all([
    getClientMessages(locale, ["nav", "locale"]),
    getT({ locale, namespace: "footer" }),
  ]);

  return (
    <html lang={locale} translate="no">
      <body>
        <I18nProvider
          defaultLocale={DEFAULT_LOCALE}
          locale={locale}
          locales={LOCALES}
          messages={shellMessages}
          trailingSlash={TRAILING_SLASH}
        >
          <header className="header">
            <div className="header-inner container">
              <span className="brand">next-fast-i18n</span>
              <LocaleSwitcher />
            </div>
          </header>
          {children}
          <footer className="footer">
            <div className="container">{tFooter("note")}</div>
          </footer>
        </I18nProvider>
      </body>
    </html>
  );
}

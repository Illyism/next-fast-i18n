"use client";

import { useLocale } from "next-fast-i18n/client";
import { LOCALES } from "@/lib/config";
import { Link, usePathname, useTranslations } from "@/lib/navigation";

export function LocaleSwitcher() {
  const activeLocale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("locale");

  return (
    <nav aria-label={t("label")} className="locale-switcher">
      {LOCALES.map(loc => (
        <Link
          key={loc}
          href={pathname || "/"}
          locale={loc}
          className="locale-pill"
          aria-current={loc === activeLocale ? "page" : undefined}
        >
          {t(loc)}
        </Link>
      ))}
    </nav>
  );
}

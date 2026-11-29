import { createLocaleProxy } from "next-fast-i18n/proxy";
import { DEFAULT_LOCALE, LOCALES, TRAILING_SLASH } from "./lib/config";

export const config = {
  matcher: [
    "/((?!api|_next|_vercel|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|css|js|map|txt|xml)$).*)",
  ],
};

export default createLocaleProxy({
  defaultLocale: DEFAULT_LOCALE,
  locales: LOCALES,
  trailingSlash: TRAILING_SLASH,
});

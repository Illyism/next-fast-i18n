import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { createPathnameHelper, localizeHref, stripLocalePrefix } from "../src/index.js";
import { createLocaleProxy, DEFAULT_LOCALE_HEADER } from "../src/proxy.js";

const LOCALES = ["en", "de", "fr"] as const;

describe("routing helpers (trailingSlash: false and true)", () => {
  test("localizeHref and stripLocalePrefix handle trailingSlash: false, query, hash, and security", () => {
    expect(localizeHref("/", "de", "de", false)).toBe("/");
    expect(localizeHref("/", "en", "de", false)).toBe("/en");
    expect(localizeHref("/", "fr", "de", false)).toBe("/fr");
    expect(localizeHref("/?q=seo", "en", "de", false)).toBe("/en?q=seo");
    expect(localizeHref("/#faq", "fr", "de", false)).toBe("/fr#faq");
    expect(localizeHref("/pricing", "de", "de", false)).toBe("/pricing");
    expect(localizeHref("/pricing", "en", "de", false)).toBe("/en/pricing");
    expect(localizeHref("/pricing?plan=pro#top", "fr", "de", false)).toBe(
      "/fr/pricing?plan=pro#top",
    );

    // Idempotency when already prefixed
    expect(localizeHref("/en/pricing", "en", "de", false)).toBe("/en/pricing");
    expect(localizeHref("/en", "en", "de", false)).toBe("/en");

    // External and protocol-relative URLs are never rewritten
    expect(localizeHref("https://example.com/docs", "en", "de", false)).toBe(
      "https://example.com/docs",
    );
    expect(localizeHref("mailto:hi@example.com", "en", "de", false)).toBe("mailto:hi@example.com");
    expect(localizeHref("//evil.com/path", "en", "de", false)).toBe("//evil.com/path");
    expect(localizeHref("/\\evil.com/path", "en", "de", false)).toBe("/\\evil.com/path");

    // Path boundary safety
    expect(stripLocalePrefix("/deutsch", LOCALES)).toBe("/deutsch");
    expect(stripLocalePrefix("/english", LOCALES)).toBe("/english");
    expect(stripLocalePrefix("/france", LOCALES)).toBe("/france");
    expect(stripLocalePrefix("/de", LOCALES)).toBe("/");
    expect(stripLocalePrefix("/de/products", LOCALES)).toBe("/products");
    expect(stripLocalePrefix("/en?q=web", LOCALES)).toBe("/?q=web");
    expect(stripLocalePrefix("/fr#top", LOCALES)).toBe("/#top");
    expect(stripLocalePrefix("//evil.com/en", LOCALES)).toBe("//evil.com/en");
    expect(stripLocalePrefix("/\\evil.com/en", LOCALES)).toBe("/\\evil.com/en");

    // Stripping a locale prefix must never produce a protocol-relative URL
    expect(stripLocalePrefix("/de//evil.com", LOCALES)).toBe("/evil.com");
    expect(stripLocalePrefix("/en///evil.com", LOCALES)).toBe("/evil.com");
    expect(stripLocalePrefix("/de/\\evil.com", LOCALES)).toBe("/evil.com");
    expect(stripLocalePrefix("/en//", LOCALES)).toBe("/");

    const getPathname = createPathnameHelper({
      defaultLocale: "de",
      locales: LOCALES,
      trailingSlash: false,
    });
    expect(getPathname({ href: "/", locale: "de" })).toBe("/");
    expect(getPathname({ href: "/", locale: "en" })).toBe("/en");
    expect(getPathname({ href: "/en/products", locale: "fr" })).toBe("/fr/products");
    expect(getPathname({ href: "/en?q=web", locale: "fr" })).toBe("/fr?q=web");
    expect(getPathname({ href: "/de/products", locale: "de" })).toBe("/products");
    expect(getPathname({ href: "/de//evil.com", locale: "en" })).toBe("/en/evil.com");
    expect(getPathname({ href: "/en//evil.com", locale: "de" })).toBe("/evil.com");
    expect(getPathname({ href: "/en/\\evil.com", locale: "de" })).toBe("/evil.com");
    expect(getPathname({ href: "/de/\\evil.com", locale: "fr" })).toBe("/fr/evil.com");
  });

  test("localizeHref handles trailingSlash: true cleanly", () => {
    expect(localizeHref("/", "en", "en", true)).toBe("/");
    expect(localizeHref("/", "de", "en", true)).toBe("/de/");
    expect(localizeHref("/?q=1", "de", "en", true)).toBe("/de/?q=1");
    expect(localizeHref("/#faq", "fr", "en", true)).toBe("/fr/#faq");
    expect(localizeHref("/docs/", "fr", "en", true)).toBe("/fr/docs/");
    expect(localizeHref("//evil.com/phish", "de", "en", true)).toBe("//evil.com/phish");
  });
});

describe("fast-i18n/proxy createLocaleProxy", () => {
  test("resolve() enforces canonical 308 redirects and boundary-safe rewrites (trailingSlash: false)", () => {
    const proxy = createLocaleProxy({
      defaultLocale: "de",
      locales: LOCALES,
      trailingSlash: false,
    });

    expect(proxy.resolve("/")).toEqual({ locale: "de", pathname: "/de", type: "rewrite" });
    expect(proxy.resolve("/products", "?page=2")).toEqual({
      locale: "de",
      pathname: "/de/products",
      type: "rewrite",
    });

    // Boundary safety: /deutsch, /english, /france are NOT locale prefixes
    expect(proxy.resolve("/deutsch")).toEqual({
      locale: "de",
      pathname: "/de/deutsch",
      type: "rewrite",
    });
    expect(proxy.resolve("/english")).toEqual({
      locale: "de",
      pathname: "/de/english",
      type: "rewrite",
    });
    expect(proxy.resolve("/france")).toEqual({
      locale: "de",
      pathname: "/de/france",
      type: "rewrite",
    });

    // Default locale stripping via single 308
    expect(proxy.resolve("/de")).toEqual({
      location: "/",
      pathname: "/",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/de/")).toEqual({
      location: "/",
      pathname: "/",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/de/products/", "?sort=name")).toEqual({
      location: "/products?sort=name",
      pathname: "/products",
      status: 308,
      type: "redirect",
    });

    // Protocol-relative open redirect guard (both // and /\)
    expect(proxy.resolve("/de//evil.com")).toEqual({
      location: "/evil.com",
      pathname: "/evil.com",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("//evil.com")).toEqual({
      location: "/evil.com",
      pathname: "/evil.com",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/de/\\evil.com")).toEqual({
      location: "/evil.com",
      pathname: "/evil.com",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/\\evil.com")).toEqual({
      location: "/evil.com",
      pathname: "/evil.com",
      status: 308,
      type: "redirect",
    });

    // Non-default locales pass through
    expect(proxy.resolve("/en")).toEqual({ locale: "en", type: "next" });
    expect(proxy.resolve("/en/products")).toEqual({ locale: "en", type: "next" });
    expect(proxy.resolve("/fr/regions/west")).toEqual({ locale: "fr", type: "next" });
  });

  test("resolve() supports trailingSlash: true canonicalization", () => {
    const proxy = createLocaleProxy({
      defaultLocale: "en",
      locales: ["en", "de", "fr", "it"] as const,
      trailingSlash: true,
    });

    expect(proxy.resolve("/en")).toEqual({
      location: "/",
      pathname: "/",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/en/blog", "?sort=recent")).toEqual({
      location: "/blog/?sort=recent",
      pathname: "/blog/",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/de/blog")).toEqual({
      location: "/de/blog/",
      pathname: "/de/blog/",
      status: 308,
      type: "redirect",
    });
    expect(proxy.resolve("/english/")).toEqual({
      locale: "en",
      pathname: "/en/english/",
      type: "rewrite",
    });
    expect(proxy.resolve("/")).toEqual({
      locale: "en",
      pathname: "/en/",
      type: "rewrite",
    });
    expect(proxy.resolve("/de/blog/")).toEqual({ locale: "de", type: "next" });
  });

  test("NextRequest handler unconditionally overwrites spoofed x-locale headers and clones req.nextUrl", () => {
    const proxy = createLocaleProxy({
      defaultLocale: "en",
      locales: LOCALES,
      origin: "https://acme.dev",
      trailingSlash: false,
    });

    // 1. Default-locale rewrite blocks spoofed x-locale: fr
    const spoofedDefaultReq = new NextRequest("http://localhost:3000/pricing?tier=pro", {
      headers: { [DEFAULT_LOCALE_HEADER]: "fr" },
    });
    const rewriteRes = proxy(spoofedDefaultReq);
    expect(rewriteRes.status).toBe(200);
    expect(rewriteRes.headers.get("x-middleware-rewrite")).toBe(
      "http://localhost:3000/en/pricing?tier=pro",
    );
    expect(rewriteRes.headers.get(`x-middleware-request-${DEFAULT_LOCALE_HEADER}`)).toBe("en");

    // 2. Non-default locale pass-through blocks spoofed x-locale: en
    const spoofedDeReq = new NextRequest("http://localhost:3000/de/pricing", {
      headers: { [DEFAULT_LOCALE_HEADER]: "en" },
    });
    const nextRes = proxy(spoofedDeReq);
    expect(nextRes.status).toBe(200);
    expect(nextRes.headers.get(`x-middleware-request-${DEFAULT_LOCALE_HEADER}`)).toBe("de");

    // 3. Explicit default-locale prefix issues 308 redirect using configured canonical origin
    const redirectReq = new NextRequest("http://localhost:3000/en/pricing?tier=pro");
    const redirectRes = proxy(redirectReq);
    expect(redirectRes.status).toBe(308);
    expect(redirectRes.headers.get("location")).toBe("https://acme.dev/pricing?tier=pro");

    // 4. Protocol-relative path under default locale cannot escape canonical origin
    const evilReq = new NextRequest("http://localhost:3000/en//evil.com/phish");
    const evilRes = proxy(evilReq);
    expect(evilRes.status).toBe(308);
    expect(evilRes.headers.get("location")).toBe("https://acme.dev/evil.com/phish");
  });
});

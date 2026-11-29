import type { MessageDictionary } from "../src/index.js";

export const BENCH_LOCALES = ["en", "de", "fr", "it"] as const;
export type BenchLocale = (typeof BENCH_LOCALES)[number];

const LOCALE_COPY: Record<
  BenchLocale,
  {
    allItems: string;
    resultsCount: string;
    updated: string;
    offer: string;
    note: string;
    summary: string;
    breakdown: string;
    total: string;
    seats: string;
    moreMethods: string;
    visit: string;
    licenseLabel: string;
    caption: string;
    corrections: string;
    sourcesCount: string;
    calcSummary: string;
    explorerSummary: string;
    explorerTotal: string;
    proofLimits: string;
    checkoutP3: string;
    wordPrefix: string;
    faqQ: string;
    faqA: string;
  }
> = {
  en: {
    allItems: "All {count} verified providers ranked",
    resultsCount:
      "{count, plural, =0 {No providers match} one {# provider matches} other {# providers match}}",
    updated: "Last verified {date}",
    offer: "Up to USD {amount} credit plus {credits} free builds",
    note: "Verified in {month} {year} against published pricing tables.",
    summary: "Estimated annual total: USD {total}",
    breakdown: "USD {base} base plan + USD {usage} metered usage",
    total: "Total: USD {total}",
    seats: "{seats} included seats",
    moreMethods: "+{count} more",
    visit: "Visit {name}",
    licenseLabel: "SLA {sla} (Tier {tier})",
    caption: "{name} dashboard: {tab} view",
    corrections: "Spotted an outdated rate? Write to {email} with a reference link.",
    sourcesCount: "{count, plural, =0 {No sources} one {# source} other {# sources}}",
    calcSummary:
      "{count, plural, =0 {No plans matched} one {# plan matched} other {# plans matched}} for {spend}: lowest {minName} ({min}), highest {maxName} ({max}), spread {gap}.",
    explorerSummary:
      "{count, plural, one {# provider} other {# providers}}: {revenue} revenue, {cost} cost ({share} share).",
    explorerTotal: "{count, plural, one {# record} other {# records}} audited",
    proofLimits: "See our <link>verified rate limits</link> for full methodology.",
    checkoutP3:
      "Compare <directory>provider rankings</directory>, <reports>annual reports</reports>, and <payments>billing guides</payments>.",
    wordPrefix: "Operational benchmark copy for section",
    faqQ: "How is benchmark metric {n} verified across production regions?",
    faqA: "Every metric in group {n} is sampled daily from public endpoints, normalized to UTC, and audited before publication.",
  },
  de: {
    allItems: "Alle {count} geprüften Anbieter im Vergleich",
    resultsCount:
      "{count, plural, =0 {Keine Treffer} one {# Anbieter gefunden} other {# Anbieter gefunden}}",
    updated: "Zuletzt geprüft {date}",
    offer: "Bis zu {amount} EUR Guthaben plus {credits} freie Builds",
    note: "Geprüft im {month} {year} anhand der offiziellen Preislisten.",
    summary: "Geschätzte Jahreskosten: {total} EUR",
    breakdown: "{base} EUR Basis + {usage} EUR Nutzung",
    total: "Gesamt: {total} EUR",
    seats: "{seats} Plätze inklusive",
    moreMethods: "+{count} weitere",
    visit: "{name} öffnen",
    licenseLabel: "SLA {sla} (Stufe {tier})",
    caption: "{name} Ansicht: {tab}",
    corrections: "Veraltete Angabe entdeckt? Schreib an {email} mit Quellenlink.",
    sourcesCount: "{count, plural, =0 {Keine Quellen} one {# Quelle} other {# Quellen}}",
    calcSummary:
      "{count, plural, =0 {Kein Tarif} one {# Tarif} other {# Tarife}} für {spend}: günstigster {minName} ({min}), teuerster {maxName} ({max}), Differenz {gap}.",
    explorerSummary:
      "{count, plural, one {# Anbieter} other {# Anbieter}}: {revenue} Umsatz, {cost} Kosten ({share} Anteil).",
    explorerTotal: "{count, plural, one {# Eintrag} other {# Einträge}} geprüft",
    proofLimits: "Siehe unsere <link>geprüften Limits</link> für die vollständige Methodik.",
    checkoutP3:
      "Vergleiche <directory>Anbieter-Rankings</directory>, <reports>Jahresberichte</reports> und <payments>Abrechnungsguides</payments>.",
    wordPrefix: "Redaktioneller Benchmark-Text für Abschnitt",
    faqQ: "Wie wird Kennzahl {n} über alle Produktionsregionen hinweg geprüft?",
    faqA: "Jede Kennzahl der Gruppe {n} wird täglich über öffentliche Endpunkte erhoben, auf UTC normalisiert und vor der Veröffentlichung auditiert.",
  },
  fr: {
    allItems: "Tous les {count} fournisseurs vérifiés classés",
    resultsCount:
      "{count, plural, =0 {Aucun résultat} one {# fournisseur trouvé} other {# fournisseurs trouvés}}",
    updated: "Vérifié le {date}",
    offer: "Jusqu'à {amount} EUR de crédit et {credits} builds gratuits",
    note: "Vérifié en {month} {year} sur la base des grilles tarifaires publiques.",
    summary: "Coût annuel estimé : {total} EUR",
    breakdown: "{base} EUR forfait + {usage} EUR consommation",
    total: "Total : {total} EUR",
    seats: "{seats} sièges inclus",
    moreMethods: "+{count} autres",
    visit: "Visiter {name}",
    licenseLabel: "SLA {sla} (Niveau {tier})",
    caption: "Tableau de bord {name} : vue {tab}",
    corrections: "Une donnée obsolète ? Écrivez à {email} avec un lien de référence.",
    sourcesCount: "{count, plural, one {# source} other {# sources}}",
    calcSummary:
      "{count, plural, =0 {Aucune offre} one {# offre} other {# offres}} pour {spend} : minimum {minName} ({min}), maximum {maxName} ({max}), écart {gap}.",
    explorerSummary:
      "{count, plural, one {# fournisseur} other {# fournisseurs}} : {revenue} de revenus, {cost} de coût ({share}).",
    explorerTotal: "{count, plural, one {# dossier} other {# dossiers}} vérifiés",
    proofLimits: "Consultez nos <link>limites vérifiées</link> pour la méthodologie complète.",
    checkoutP3:
      "Comparez <directory>les classements</directory>, <reports>les rapports annuels</reports> et <payments>les guides de facturation</payments>.",
    wordPrefix: "Contenu éditorial vérifié pour la section",
    faqQ: "Comment l'indicateur {n} est-il vérifié dans chaque région de production ?",
    faqA: "Chaque indicateur du groupe {n} est collecté quotidiennement depuis des points d'accès publics, normalisé en UTC et audité avant publication.",
  },
  it: {
    allItems: "Tutti i {count} fornitori verificati in classifica",
    resultsCount:
      "{count, plural, =0 {Nessun risultato} one {# fornitore trovato} other {# fornitori trovati}}",
    updated: "Verificato il {date}",
    offer: "Fino a {amount} EUR di credito e {credits} build gratuite",
    note: "Verificato in {month} {year} sui listini pubblici ufficiali.",
    summary: "Totale annuo stimato: {total} EUR",
    breakdown: "{base} EUR piano base + {usage} EUR consumo",
    total: "Totale: {total} EUR",
    seats: "{seats} posti inclusi",
    moreMethods: "+{count} altri",
    visit: "Visita {name}",
    licenseLabel: "SLA {sla} (Livello {tier})",
    caption: "Pannello {name}: vista {tab}",
    corrections: "Hai notato un dato superato? Scrivi a {email} con un link di verifica.",
    sourcesCount: "{count, plural, =0 {Nessuna fonte} one {# fonte} other {# fonti}}",
    calcSummary:
      "{count, plural, =0 {Nessun piano} one {# piano} other {# piani}} per {spend}: minimo {minName} ({min}), massimo {maxName} ({max}), differenza {gap}.",
    explorerSummary:
      "{count, plural, one {# fornitore} other {# fornitori}}: {revenue} ricavi, {cost} costo ({share}).",
    explorerTotal: "{count, plural, one {# voce} other {# voci}} verificate",
    proofLimits: "Consulta i nostri <link>limiti verificati</link> per la metodologia completa.",
    checkoutP3:
      "Confronta <directory>classifiche fornitori</directory>, <reports>report annuali</reports> e <payments>guide di fatturazione</payments>.",
    wordPrefix: "Testo di riferimento verificato per la sezione",
    faqQ: "Come viene verificato l'indicatore {n} nelle regioni di produzione?",
    faqA: "Ogni indicatore del gruppo {n} viene rilevato quotidianamente da endpoint pubblici, normalizzato in UTC e verificato prima della pubblicazione.",
  },
};

function buildFillerSection(
  prefix: string,
  count: number,
  localePrefix: string,
  extraBytes = "",
): MessageDictionary {
  const out: MessageDictionary = {};
  for (let i = 1; i <= count; i += 1) {
    const id = String(i).padStart(3, "0");
    out[`k${id}`] = `${localePrefix} ${prefix} #${id}${extraBytes}`;
  }
  return out;
}

export function buildBenchmarkMessages(locale: BenchLocale): MessageDictionary {
  const c = LOCALE_COPY[locale];

  const plainCatalog: MessageDictionary = {};
  for (let g = 1; g <= 19; g += 1) {
    const group: MessageDictionary = {};
    for (let i = 1; i <= 30; i += 1) {
      const id = String(i).padStart(2, "0");
      group[`item${id}`] = `${c.wordPrefix} G${g}-${id} (${locale.toUpperCase()})`;
    }
    plainCatalog[`group${String(g).padStart(2, "0")}`] = group;
  }

  const faq: MessageDictionary = {};
  for (let i = 1; i <= 8; i += 1) {
    faq[`q${i}`] = c.faqQ.replace("{n}", String(i));
    faq[`a${i}`] = c.faqA.replace("{n}", String(i));
  }

  return {
    nav: {
      home:
        locale === "de"
          ? "Startseite"
          : locale === "fr"
            ? "Accueil"
            : locale === "it"
              ? "Home"
              : "Home",
      directory: "Directory",
      pricing:
        locale === "de"
          ? "Preise"
          : locale === "fr"
            ? "Tarifs"
            : locale === "it"
              ? "Prezzi"
              : "Pricing",
      reports:
        locale === "de"
          ? "Berichte"
          : locale === "fr"
            ? "Rapports"
            : locale === "it"
              ? "Report"
              : "Reports",
      docs: "Docs",
      changelog: "Changelog",
    },
    locale: {
      label: locale.toUpperCase(),
      en: "English",
      de: "Deutsch",
      fr: "Français",
      it: "Italiano",
    },
    search: {
      placeholder: `${c.wordPrefix} search`,
      empty: `${c.wordPrefix} empty`,
      shortcut: "Cmd+K",
    },
    common: {
      backToHome: `${c.wordPrefix} back`,
      loading: `${c.wordPrefix} loading`,
      retry: `${c.wordPrefix} retry`,
      close: `${c.wordPrefix} close`,
      copy: `${c.wordPrefix} copy`,
      copied: `${c.wordPrefix} copied`,
    },
    directory: {
      badge: "2026 Verified Index",
      navLabel: "Cloud Index",
      backToIndex: "Back to overview",
      rankingsTitle: c.allItems,
      resultsCount: c.resultsCount,
      noMatches: "No matching providers found for the active filters.",
      briefing: {
        updated: c.updated,
      },
      licensed: {
        offer: c.offer,
        note: c.note,
      },
      podium: {
        summary: c.summary,
        breakdown: c.breakdown,
        total: c.total,
        seats: c.seats,
      },
      card: {
        moreMethods: c.moreMethods,
      },
      reviews: {
        updated: c.updated,
        visit: c.visit,
        licenseLabel: c.licenseLabel,
        caption: c.caption,
      },
      corrections: {
        body: c.corrections,
      },
      filters: {
        all: "All regions",
        eu: "EU",
        us: "US",
        ap: "APAC",
        reset: "Reset filters",
      },
      sort: {
        label: "Sort by",
        rating: "Highest score",
        latency: "Lowest latency",
        price: "Lowest cost",
      },
      table: {
        provider: "Provider",
        region: "Region",
        price: "Monthly price",
        uptime: "Uptime SLA",
      },
      faq,
      catalog: plainCatalog,
    },
    news: {
      sourcesCount: c.sourcesCount,
      ...buildFillerSection("news", 30, c.wordPrefix, " - verified editorial feed entry."),
    },
    analytics: {
      calculator: {
        summary: c.calcSummary,
      },
      checkout: {
        p3: c.checkoutP3,
      },
      ...buildFillerSection("analytics", 35, c.wordPrefix, " - quarterly plan comparison row."),
    },
    usageReport: {
      explorer: {
        summary: c.explorerSummary,
        total: c.explorerTotal,
      },
      ...buildFillerSection("report", 35, c.wordPrefix, " - annual audit breakdown line."),
    },
    payments: {
      proof: {
        limits: c.proofLimits,
      },
      ...buildFillerSection("payments", 25, c.wordPrefix, " - settlement limit reference."),
    },
    auth: buildFillerSection("auth", 24, c.wordPrefix, " - authentication flow prompt."),
    dashboard: buildFillerSection("dashboard", 40, c.wordPrefix, " - account workspace label."),
    billing: buildFillerSection("billing", 30, c.wordPrefix, " - invoice and seat management."),
    legal: buildFillerSection("legal", 35, c.wordPrefix, " - compliance and privacy clause."),
    marketing: buildFillerSection(
      "marketing",
      40,
      c.wordPrefix,
      " - landing page narrative block.",
    ),
    changelog: buildFillerSection("changelog", 25, c.wordPrefix, " - release note entry."),
  };
}

export const DIRECTORY_DYNAMIC_CALLS: ReadonlyArray<
  readonly [string, Record<string, string | number>]
> = [
  ["rankingsTitle", { count: 9 }],
  ["resultsCount", { count: 9 }],
  ["resultsCount", { count: 4 }],
  ["resultsCount", { count: 1 }],
  ["resultsCount", { count: 0 }],
  ["briefing.updated", { date: "Nov 2026" }],
  ["licensed.offer", { amount: "1,000", credits: 200 }],
  ["licensed.offer", { amount: "250", credits: 100 }],
  ["licensed.offer", { amount: "1,000", credits: 350 }],
  ["licensed.offer", { amount: "300", credits: 200 }],
  ["licensed.offer", { amount: "777", credits: 100 }],
  ["licensed.offer", { amount: "1,000", credits: 100 }],
  ["licensed.offer", { amount: "1,007", credits: 50 }],
  ["licensed.offer", { amount: "500", credits: 500 }],
  ["licensed.offer", { amount: "900", credits: 250 }],
  ["licensed.note", { month: "November", year: 2026 }],
  ["podium.summary", { total: 1200 }],
  ["podium.breakdown", { base: 1000, usage: 1000 }],
  ["podium.breakdown", { base: 500, usage: 500 }],
  ["podium.breakdown", { base: 200, usage: 200 }],
  ["podium.total", { total: 2000 }],
  ["podium.total", { total: 1000 }],
  ["podium.total", { total: 400 }],
  ["podium.seats", { seats: 200 }],
  ["podium.seats", { seats: 100 }],
  ["podium.seats", { seats: 50 }],
  ["podium.seats", { seats: 250 }],
  ["card.moreMethods", { count: 2 }],
  ["card.moreMethods", { count: 3 }],
  ["card.moreMethods", { count: 2 }],
  ["card.moreMethods", { count: 3 }],
  ["card.moreMethods", { count: 2 }],
  ["card.moreMethods", { count: 2 }],
  ["card.moreMethods", { count: 2 }],
  ["reviews.updated", { date: "Nov 2026" }],
  ["reviews.visit", { name: "CloudAlpha" }],
  ["reviews.visit", { name: "CloudBeta" }],
  ["reviews.visit", { name: "NordicEdge" }],
  ["reviews.visit", { name: "MetroGrid" }],
  ["reviews.visit", { name: "PeakStack" }],
  ["reviews.visit", { name: "EuroCompute" }],
  ["reviews.licenseLabel", { sla: "99.99%", tier: "A1" }],
  ["reviews.licenseLabel", { sla: "99.95%", tier: "A2" }],
  ["reviews.licenseLabel", { sla: "99.90%", tier: "B1" }],
  ["reviews.licenseLabel", { sla: "99.99%", tier: "A1" }],
  ["reviews.licenseLabel", { sla: "99.95%", tier: "A2" }],
  ["reviews.licenseLabel", { sla: "99.90%", tier: "B2" }],
  ["reviews.caption", { name: "CloudAlpha", tab: "Billing" }],
  ["reviews.caption", { name: "CloudAlpha", tab: "Overview" }],
  ["reviews.caption", { name: "CloudBeta", tab: "Billing" }],
  ["reviews.caption", { name: "CloudBeta", tab: "Overview" }],
  ["reviews.caption", { name: "NordicEdge", tab: "Billing" }],
  ["reviews.caption", { name: "NordicEdge", tab: "Overview" }],
  ["reviews.caption", { name: "MetroGrid", tab: "Billing" }],
  ["reviews.caption", { name: "MetroGrid", tab: "Overview" }],
  ["reviews.caption", { name: "PeakStack", tab: "Billing" }],
  ["reviews.caption", { name: "PeakStack", tab: "Overview" }],
  ["reviews.caption", { name: "EuroCompute", tab: "Billing" }],
  ["reviews.caption", { name: "EuroCompute", tab: "Overview" }],
  ["corrections.body", { email: "benchmarks@example.com" }],
];

export const CROSS_NAMESPACES = ["news", "analytics", "usageReport", "payments"] as const;

export const CROSS_SITE_CALLS: ReadonlyArray<{
  key: string;
  ns: (typeof CROSS_NAMESPACES)[number];
  type: "t" | "rich" | "raw";
  values?: Record<string, unknown>;
}> = [
  { key: "sourcesCount", ns: "news", type: "t", values: { count: 0 } },
  { key: "sourcesCount", ns: "news", type: "t", values: { count: 1 } },
  { key: "sourcesCount", ns: "news", type: "t", values: { count: 5 } },
  { key: "sourcesCount", ns: "news", type: "t", values: { count: 1000 } },
  {
    key: "calculator.summary",
    ns: "analytics",
    type: "t",
    values: {
      count: 0,
      gap: "EUR 120",
      max: "EUR 120",
      maxName: "Enterprise",
      min: "EUR 0",
      minName: "Starter",
      spend: "EUR 1,000",
    },
  },
  {
    key: "calculator.summary",
    ns: "analytics",
    type: "t",
    values: {
      count: 1,
      gap: "EUR 120",
      max: "EUR 120",
      maxName: "Enterprise",
      min: "EUR 0",
      minName: "Starter",
      spend: "EUR 1,000",
    },
  },
  {
    key: "calculator.summary",
    ns: "analytics",
    type: "t",
    values: {
      count: 4,
      gap: "EUR 120",
      max: "EUR 120",
      maxName: "Enterprise",
      min: "EUR 0",
      minName: "Starter",
      spend: "EUR 1,000",
    },
  },
  {
    key: "explorer.summary",
    ns: "usageReport",
    type: "t",
    values: { count: 1, cost: "EUR 31.2M", revenue: "EUR 64.5M", share: "22%" },
  },
  {
    key: "explorer.summary",
    ns: "usageReport",
    type: "t",
    values: { count: 9, cost: "EUR 140.1M", revenue: "EUR 289.4M", share: "100%" },
  },
  { key: "explorer.total", ns: "usageReport", type: "t", values: { count: 1 } },
  { key: "explorer.total", ns: "usageReport", type: "t", values: { count: 9 } },
  {
    key: "proof.limits",
    ns: "payments",
    type: "rich",
    values: {
      link: (chunks: string[]) =>
        `[LINK:${Array.isArray(chunks) ? chunks.join("") : String(chunks)}]`,
    },
  },
  {
    key: "checkout.p3",
    ns: "analytics",
    type: "rich",
    values: {
      directory: (chunks: string[]) =>
        `[DIR:${Array.isArray(chunks) ? chunks.join("") : String(chunks)}]`,
      payments: (chunks: string[]) =>
        `[PAY:${Array.isArray(chunks) ? chunks.join("") : String(chunks)}]`,
      reports: (chunks: string[]) =>
        `[REP:${Array.isArray(chunks) ? chunks.join("") : String(chunks)}]`,
    },
  },
  { key: "proof.limits", ns: "payments", type: "raw" },
];

import type { MessageDictionary } from "../src/index.js";

export const BENCH_LOCALES = ["en", "de", "fr", "it"] as const;
export type BenchLocale = (typeof BENCH_LOCALES)[number];

export const PARITY_LOCALES = ["en", "de", "fr", "it", "es", "pl", "ru", "ar", "ja", "zh"] as const;
export type ParityLocale = (typeof PARITY_LOCALES)[number];

export const FULL_ICU_MESSAGES: Record<ParityLocale, MessageDictionary> = {
  ar: {
    items:
      "{count, plural, zero {لا توجد عناصر} one {عنصر واحد} two {عنصران} few {# عناصر} many {# عنصراً} other {# عنصر}}",
    role: "{gender, select, male {هو} female {هي} other {هم}} انضم للفريق",
    rank: "المركز {n, selectordinal, other {#}}",
    price: "السعر: {amount, number, ::currency/EUR}",
    share: "النسبة: {ratio, number, percent}",
    views: "المشاهدات: {n, number, ::compact-short}",
    updated: "التحديث: {d, date, medium} الساعة {d, time, short}",
    escaped: "'{literal}' جاهز",
    nestedRich: "راجع <bold>وثائق <link>{label}</link></bold> الآن",
    richPlural:
      "{count, plural, zero {لا ملفات} one {<bold>#</bold> ملف} other {<bold>#</bold> ملفات}}",
  },
  de: {
    items: "{count, plural, =0 {Keine Einträge} one {# Eintrag} other {# Einträge}}",
    role: "{gender, select, male {Er} female {Sie} other {Sie}} ist beigetreten",
    rank: "{n, selectordinal, other {#.}} Platz",
    price: "Preis: {amount, number, ::currency/EUR}",
    share: "Anteil: {ratio, number, percent}",
    views: "Aufrufe: {n, number, ::compact-short}",
    updated: "Stand: {d, date, medium} um {d, time, short}",
    escaped: "'{literal}' bereit",
    nestedRich: "Siehe <bold>unsere <link>{label}</link></bold> jetzt",
    richPlural: "{count, plural, one {<bold>#</bold> Datei} other {<bold>#</bold> Dateien}}",
  },
  en: {
    items: "{count, plural, =0 {No items} one {# item} other {# items}}",
    role: "{gender, select, male {He} female {She} other {They}} joined",
    rank: "{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} place",
    price: "Price: {amount, number, ::currency/EUR}",
    share: "Share: {ratio, number, percent}",
    views: "Views: {n, number, ::compact-short}",
    updated: "Updated {d, date, medium} at {d, time, short}",
    escaped: "'{literal}' ready",
    nestedRich: "Read <bold>our <link>{label}</link></bold> now",
    richPlural: "{count, plural, one {<bold>#</bold> file} other {<bold>#</bold> files}}",
  },
  es: {
    items: "{count, plural, =0 {Sin elementos} one {# elemento} other {# elementos}}",
    role: "{gender, select, male {Él} female {Ella} other {Elle}} se unió",
    rank: "{n, selectordinal, other {#.º}} puesto",
    price: "Precio: {amount, number, ::currency/EUR}",
    share: "Cuota: {ratio, number, percent}",
    views: "Vistas: {n, number, ::compact-short}",
    updated: "Actualizado {d, date, medium} a las {d, time, short}",
    escaped: "'{literal}' listo",
    nestedRich: "Lee <bold>nuestra <link>{label}</link></bold> ahora",
    richPlural: "{count, plural, one {<bold>#</bold> archivo} other {<bold>#</bold> archivos}}",
  },
  fr: {
    items:
      "{count, plural, =0 {Aucun élément} one {# élément} many {# d''éléments} other {# éléments}}",
    role: "{gender, select, male {Il} female {Elle} other {Iel}} a rejoint",
    rank: "{n, selectordinal, one {#er} other {#e}} rang",
    price: "Prix : {amount, number, ::currency/EUR}",
    share: "Part : {ratio, number, percent}",
    views: "Vues : {n, number, ::compact-short}",
    updated: "Mis à jour le {d, date, medium} à {d, time, short}",
    escaped: "'{literal}' prêt",
    nestedRich: "Lisez <bold>notre <link>{label}</link></bold> maintenant",
    richPlural: "{count, plural, one {<bold>#</bold> fichier} other {<bold>#</bold> fichiers}}",
  },
  it: {
    items: "{count, plural, =0 {Nessun elemento} one {# elemento} other {# elementi}}",
    role: "{gender, select, male {Lui} female {Lei} other {Loro}} ha aderito",
    rank: "{n, selectordinal, many {#º} other {#°}} posto",
    price: "Prezzo: {amount, number, ::currency/EUR}",
    share: "Quota: {ratio, number, percent}",
    views: "Visite: {n, number, ::compact-short}",
    updated: "Aggiornato {d, date, medium} alle {d, time, short}",
    escaped: "'{literal}' pronto",
    nestedRich: "Leggi <bold>la nostra <link>{label}</link></bold> ora",
    richPlural: "{count, plural, one {<bold>#</bold> file} other {<bold>#</bold> file}}",
  },
  ja: {
    items: "{count, plural, other {#件のアイテム}}",
    role: "{gender, select, male {彼} female {彼女} other {メンバー}}が参加しました",
    rank: "第{n, selectordinal, other {#}}位",
    price: "価格: {amount, number, ::currency/EUR}",
    share: "割合: {ratio, number, percent}",
    views: "閲覧数: {n, number, ::compact-short}",
    updated: "更新: {d, date, medium} {d, time, short}",
    escaped: "'{literal}' 準備完了",
    nestedRich: "<bold>公式<link>{label}</link></bold>を確認",
    richPlural: "{count, plural, other {<bold>#</bold>件のファイル}}",
  },
  pl: {
    items: "{count, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}",
    role: "{gender, select, male {Dołączył} female {Dołączyła} other {Dołączono}}",
    rank: "{n, selectordinal, other {#.}} miejsce",
    price: "Cena: {amount, number, ::currency/EUR}",
    share: "Udział: {ratio, number, percent}",
    views: "Wyświetlenia: {n, number, ::compact-short}",
    updated: "Zaktualizowano {d, date, medium} o {d, time, short}",
    escaped: "'{literal}' gotowe",
    nestedRich: "Zobacz <bold>naszą <link>{label}</link></bold> teraz",
    richPlural:
      "{count, plural, one {<bold>#</bold> plik} few {<bold>#</bold> pliki} many {<bold>#</bold> plików} other {<bold>#</bold> pliku}}",
  },
  ru: {
    items: "{count, plural, one {# файл} few {# файла} many {# файлов} other {# файла}}",
    role: "{gender, select, male {Присоединился} female {Присоединилась} other {Присоединились}}",
    rank: "{n, selectordinal, other {#-е}} место",
    price: "Цена: {amount, number, ::currency/EUR}",
    share: "Доля: {ratio, number, percent}",
    views: "Просмотры: {n, number, ::compact-short}",
    updated: "Обновлено {d, date, medium} в {d, time, short}",
    escaped: "'{literal}' готово",
    nestedRich: "Откройте <bold>нашу <link>{label}</link></bold> сейчас",
    richPlural:
      "{count, plural, one {<bold>#</bold> файл} few {<bold>#</bold> файла} many {<bold>#</bold> файлов} other {<bold>#</bold> файла}}",
  },
  zh: {
    items: "{count, plural, other {# 个项目}}",
    role: "{gender, select, male {他} female {她} other {他们}}已加入",
    rank: "第 {n, selectordinal, other {#}} 名",
    price: "价格：{amount, number, ::currency/EUR}",
    share: "占比：{ratio, number, percent}",
    views: "浏览：{n, number, ::compact-short}",
    updated: "更新于 {d, date, medium} {d, time, short}",
    escaped: "'{literal}' 就绪",
    nestedRich: "立即查看<bold>我们的<link>{label}</link></bold>",
    richPlural: "{count, plural, other {<bold>#</bold> 个文件}}",
  },
};

export const FULL_ICU_BENCH_DATE = new Date("2026-03-15T14:30:00Z");

export const FULL_ICU_CALLS: ReadonlyArray<{
  key: string;
  type: "t" | "rich";
  values?: Record<string, unknown>;
}> = [
  { key: "items", type: "t", values: { count: 0 } },
  { key: "items", type: "t", values: { count: 1 } },
  { key: "items", type: "t", values: { count: 2 } },
  { key: "items", type: "t", values: { count: 5 } },
  { key: "items", type: "t", values: { count: 22 } },
  { key: "role", type: "t", values: { gender: "female" } },
  { key: "rank", type: "t", values: { n: 21 } },
  { key: "price", type: "t", values: { amount: 1234.5 } },
  { key: "share", type: "t", values: { ratio: 0.425 } },
  { key: "views", type: "t", values: { n: 12_500 } },
  { key: "updated", type: "t", values: { d: FULL_ICU_BENCH_DATE } },
  { key: "escaped", type: "t" },
  {
    key: "nestedRich",
    type: "rich",
    values: {
      bold: (c: unknown) => `[B:${Array.isArray(c) ? c.join("") : String(c)}]`,
      label: "docs",
      link: (c: unknown) => `[L:${Array.isArray(c) ? c.join("") : String(c)}]`,
    },
  },
  {
    key: "richPlural",
    type: "rich",
    values: {
      bold: (c: unknown) => `[B:${Array.isArray(c) ? c.join("") : String(c)}]`,
      count: 3,
    },
  },
];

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

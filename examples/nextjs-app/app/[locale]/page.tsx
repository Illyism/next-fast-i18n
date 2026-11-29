import { I18nMessages } from "next-fast-i18n/client";
import { getClientMessages, getFormatter, getT, setRequestLocale } from "@/lib/i18n";
import { CostCalculator } from "./_components/cost-calculator";

const SAMPLE_RELEASE_DATE = new Date("2026-11-29T12:00:00Z");

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Static page copy stays strictly on the server (0 KB client JS).
  // Only the "calculator" namespace is serialized for the interactive island.
  const [tHero, tServer, fmt, calculatorMessages] = await Promise.all([
    getT({ locale, namespace: "hero" }),
    getT({ locale, namespace: "serverSection" }),
    getFormatter({ locale }),
    getClientMessages(locale, ["calculator"]),
  ]);

  return (
    <main className="main container">
      <section>
        <p className="eyebrow">{tHero("eyebrow")}</p>
        <h1>{tHero("title")}</h1>
        <p>{tHero("subtitle")}</p>
        <p style={{ marginTop: 12 }}>
          {tHero.rich("richNote", {
            docs: chunks => <a href="#server-section">{chunks}</a>,
            proxy: chunks => <code>{chunks}</code>,
          })}
        </p>
      </section>

      <section id="server-section" className="card">
        <h2>{tServer("heading")}</h2>
        <div className="grid">
          <div className="metric">
            <div className="metric-label">{tServer("dateLabel")}</div>
            <div className="metric-value">{fmt.dateTime(SAMPLE_RELEASE_DATE)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">{tServer("dateLongLabel")}</div>
            <div className="metric-value">
              {fmt.dateTime(SAMPLE_RELEASE_DATE, { dateStyle: "long" })}
            </div>
          </div>
          <div className="metric">
            <div className="metric-label">{tServer("integerLabel")}</div>
            <div className="metric-value">{fmt.number(1_250_000)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">{tServer("pluralLabel")}</div>
            <div className="metric-value">{tServer("pluralValue", { count: 3 })}</div>
          </div>
        </div>
        <p style={{ fontSize: 13 }}>{tServer("hydrationNote")}</p>
      </section>

      <I18nMessages messages={calculatorMessages}>
        <CostCalculator />
      </I18nMessages>
    </main>
  );
}

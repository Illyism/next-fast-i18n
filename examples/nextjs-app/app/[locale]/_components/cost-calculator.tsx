"use client";

import { useFormatter } from "next-fast-i18n/client";
import { useState } from "react";
import { useTranslations } from "@/lib/navigation";

const PRICE_PER_SEAT = 29;
const REQUESTS_PER_SEAT = 250_000;

export function CostCalculator() {
  const [seats, setSeats] = useState(3);
  const t = useTranslations("calculator");
  const fmt = useFormatter();

  const totalPrice = `$${fmt.number(seats * PRICE_PER_SEAT)}`;
  const totalRequests = fmt.number(seats * REQUESTS_PER_SEAT);

  return (
    <section id="calculator" className="card">
      <h2>{t("heading")}</h2>
      <p>{t("description")}</p>

      <div className="controls">
        <span>{t("seatsLabel")}:</span>
        <button
          type="button"
          className="btn"
          onClick={() => setSeats(prev => Math.max(0, prev - 1))}
        >
          -
        </button>
        <strong style={{ minWidth: 24, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
          {seats}
        </strong>
        <button type="button" className="btn" onClick={() => setSeats(prev => prev + 1)}>
          +
        </button>
        <button type="button" className="btn" onClick={() => setSeats(1)}>
          {t("reset")}
        </button>
      </div>

      <div className="summary">{t("summary", { count: seats, price: totalPrice })}</div>
      <p style={{ fontSize: 13 }}>{t("requestsLabel", { requests: totalRequests })}</p>
    </section>
  );
}

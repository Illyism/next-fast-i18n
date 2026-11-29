"use client";

// Kept inline instead of importing messages/*.json so Turbopack does not bundle
// all full locale dictionaries into the global-error client chunk.
const ERROR_COPY = {
  en: {
    title: "Something went wrong",
    description: "An unexpected error occurred while rendering this page.",
    retry: "Try again",
  },
  de: {
    title: "Etwas ist schief gelaufen",
    description: "Beim Laden dieser Seite ist ein unerwarteter Fehler aufgetreten.",
    retry: "Erneut versuchen",
  },
  fr: {
    title: "Quelque chose s'est mal passé",
    description: "Une erreur inattendue est survenue lors du chargement de cette page.",
    retry: "Réessayer",
  },
} as const;

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const copy = ERROR_COPY.en;
  return (
    <html lang="en" translate="no">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 32 }}>
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
        <button type="button" onClick={reset}>
          {copy.retry}
        </button>
      </body>
    </html>
  );
}

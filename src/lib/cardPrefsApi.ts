import type { CardPrefs } from "../server/cardPrefs";

/** Saves the signed-in user's card settings (POST /api/card). */
export async function saveCardPrefs(prefs: CardPrefs): Promise<CardPrefs> {
  const res = await fetch("/api/card", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefs }),
  });
  const body = (await res.json().catch(() => ({}))) as { prefs?: CardPrefs; message?: string };
  if (!res.ok || !body.prefs) throw new Error(body.message ?? "Couldn't save your card. Please try again.");
  return body.prefs;
}

import { useMemo, useState } from "react";
import { Check, Loader2, RotateCcw } from "lucide-react";
import Modal from "../Modal";
import { Medal } from "./Medal";
import { renderCard } from "../../server/card";
import {
  CARD_COLORS,
  CARD_THEMES,
  CARD_THEME_LABELS,
  DEFAULT_CARD_PREFS,
  type CardColor,
  type CardPrefs,
} from "../../server/cardPrefs";
import { saveCardPrefs } from "../../lib/cardPrefsApi";
import { BADGE_FAMILIES, LEAGUE_COLORS, TIER_NAMES, type RankedEntry } from "../../lib/leaderboard";

/**
 * The Customize window: colour, theme, which badges to show and in what
 * order, and the stat tiles. The preview is the real card, drawn in the
 * browser by the same function as /api/card.
 */
export default function CardCustomizer({
  open,
  onClose,
  entry,
  total,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  entry: RankedEntry;
  total: number;
  initial: CardPrefs;
  onSaved: (prefs: CardPrefs) => void;
}) {
  const [prefs, setPrefs] = useState<CardPrefs>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<CardPrefs>) => setPrefs((v) => ({ ...v, ...p }));

  const earned = entry.badges;
  const picked = prefs.badges ?? earned.map((b) => b.id);
  const toggleBadge = (id: (typeof picked)[number]) => {
    const next = picked.includes(id) ? picked.filter((b) => b !== id) : [...picked, id].slice(0, 10);
    set({ badges: next });
  };

  const svg = useMemo(
    () => renderCard({ entry, total }, { login: entry.displayLogin, avatar: entry.avatarUrl, theme: prefs.theme, prefs }),
    [entry, total, prefs],
  );

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveCardPrefs(prefs));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your card.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="modal--wide"
      title="Customize your card"
      description="Changes show on My Profile, in shared link previews and in your README card."
      footer={
        <>
          {error && (
            <p className="lb-error cz-error" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn" onClick={() => setPrefs(DEFAULT_CARD_PREFS)}>
            <RotateCcw size={15} aria-hidden /> Reset
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 className="spin" size={15} aria-hidden /> : <Check size={15} aria-hidden />}
            {saving ? "Saving…" : "Save card"}
          </button>
        </>
      }
    >
      <div className="cz">
        {/* Markup from renderCard: fixed shapes and escaped text only. */}
        <div className="cz__preview" aria-label="Card preview" role="img" dangerouslySetInnerHTML={{ __html: svg }} />

        <div className="cz__controls">
          <fieldset className="cz__group">
            <legend>Colour</legend>
            <div className="cz__swatches">
              {(Object.keys(CARD_COLORS) as CardColor[]).map((c) => {
                const from = c === "league" ? LEAGUE_COLORS[entry.league] : CARD_COLORS[c].from;
                return (
                  <button
                    key={c}
                    type="button"
                    className={`cz__swatch${prefs.color === c ? " is-on" : ""}`}
                    aria-pressed={prefs.color === c}
                    onClick={() => set({ color: c })}
                  >
                    <i style={{ background: `linear-gradient(135deg, ${from}, ${CARD_COLORS[c].to})` }} />
                    {CARD_COLORS[c].label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="cz__group">
            <legend>Theme</legend>
            <div className="lb-embed__theme" role="group" aria-label="Card theme">
              {CARD_THEMES.map((t) => (
                <button key={t} type="button" className={prefs.theme === t ? "is-on" : ""} aria-pressed={prefs.theme === t} onClick={() => set({ theme: t })}>
                  {CARD_THEME_LABELS[t]}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="cz__group">
            <legend>
              Badges <small>{picked.length} of {earned.length} shown · up to 10, in the order you pick</small>
            </legend>
            {earned.length === 0 ? (
              <p className="cz__hint">No badges yet. Earn your first by opening a pull request.</p>
            ) : (
              <ul className="cz__badges">
                {earned.map((b) => {
                  const on = picked.includes(b.id);
                  const fam = BADGE_FAMILIES.find((f) => f.id === b.id);
                  return (
                    <li key={b.id}>
                      <button type="button" className={`cz__badge${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => toggleBadge(b.id)} title={`${TIER_NAMES[b.tier]} · ${b.label}`}>
                        <Medal id={b.id} icon={b.icon} tier={b.tier} size={40} />
                        <span>
                          <strong>{fam?.name ?? b.label}</strong>
                          <small>{b.label}</small>
                        </span>
                        {on && <em className="cz__order">{picked.indexOf(b.id) + 1}</em>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="cz__row">
              <button type="button" className="lb-link" onClick={() => set({ badges: null })}>
                Show all
              </button>
              <button type="button" className="lb-link" onClick={() => set({ badges: [] })}>
                Hide all
              </button>
            </div>
          </fieldset>

          <fieldset className="cz__group">
            <legend>Details</legend>
            <label className="cz__check">
              <input type="checkbox" checked={prefs.stats} onChange={(e) => set({ stats: e.target.checked })} />
              Show PRs, commits, reviews and best streak
            </label>
          </fieldset>
        </div>
      </div>
    </Modal>
  );
}

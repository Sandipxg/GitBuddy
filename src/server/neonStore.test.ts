import { describe, expect, it } from "vitest";
import { DEFAULT_CARD_PREFS, type CardPrefs } from "./cardPrefs";
import type { Entry, EntryInput } from "./leaderboard";
import { NeonStore, type Sql } from "./stores";

const ISO = "2026-12-18T00:00:00.000Z";
const NASTY = "'; drop table leaderboard_entries; --";

/** A NeonStore whose queries all return `rows`, plus a record of every query it sent. */
function setup(rows: unknown[] = []) {
  const calls: { text: string; params: unknown[] }[] = [];
  const sql: Sql = async (strings, ...params) => {
    calls.push({ text: strings.join("?"), params });
    return rows;
  };
  return { store: new NeonStore("postgres://unused", sql), calls };
}

/** Each number is different, so two swapped columns can't go unnoticed. */
const numbers = {
  active_weeks: 40,
  current_streak: 8,
  longest_streak: 31,
  contributions: 900,
  commits: 700,
  prs: 60,
  reviews: 10,
  repos: 11,
  checks: 2,
};

const row = {
  login: "octo",
  display_login: "Octo",
  name: "Octo Cat",
  avatar_url: "https://avatars.example/octo",
  ...numbers,
  first_checked_at: ISO,
  last_checked_at: "2026-12-19T10:30:00.000Z",
};

const input: EntryInput = {
  login: "octo",
  displayLogin: "Octo",
  name: "Octo Cat",
  avatarUrl: "https://avatars.example/octo",
  activeWeeks: 40,
  currentStreak: 8,
  longestStreak: 31,
  contributions: 900,
  commits: 700,
  prs: 60,
  reviews: 10,
  repos: 11,
};

const entry: Entry = {
  ...input,
  week: null,
  month: null,
  weekScore: null,
  monthScore: null,
  checks: 2,
  firstCheckedAt: ISO,
  lastCheckedAt: "2026-12-19T10:30:00.000Z",
};

describe("NeonStore.all", () => {
  it("maps a row with number columns to an entry", async () => {
    expect(await setup([row]).store.all()).toEqual([entry]);
  });

  it("turns number columns that arrive as strings into numbers", async () => {
    const strings = Object.fromEntries(Object.entries(numbers).map(([column, n]) => [column, String(n)]));
    expect(await setup([{ ...row, ...strings }]).store.all()).toEqual([entry]);
  });

  it.each([
    ["Date objects", new Date(ISO)],
    ["ISO strings", ISO],
    ["Postgres strings", "2026-12-18 05:30:00+05:30"],
  ])("returns ISO timestamps from %s", async (_, value) => {
    const [result] = await setup([{ ...row, first_checked_at: value, last_checked_at: value }]).store.all();
    expect(result.firstCheckedAt).toBe(ISO);
    expect(result.lastCheckedAt).toBe(ISO);
  });

  it("keeps a missing name as null", async () => {
    const [result] = await setup([{ ...row, name: null }]).store.all();
    expect(result.name).toBeNull();
  });

  it("returns an empty list for an empty board", async () => {
    expect(await setup().store.all()).toEqual([]);
  });
});

describe("NeonStore rate limits and blocks", () => {
  it.each([3, "3"])("hit() returns the count as a number (from %o)", async (hits) => {
    expect(await setup([{ hits }]).store.hit("user:octo", 600)).toBe(3);
  });

  it.each([
    ["a string", ISO],
    ["a Date", new Date(ISO)],
  ])("blockedUntil() returns a Date from %s", async (_, value) => {
    expect(await setup([{ blocked_until: value }]).store.blockedUntil("hash")).toEqual(new Date(ISO));
  });

  it("blockedUntil() returns null when the IP isn't blocked", async () => {
    expect(await setup().store.blockedUntil("hash")).toBeNull();
  });
});

describe("NeonStore card prefs", () => {
  it("returns null when none are saved", async () => {
    expect(await setup().store.getCardPrefs("octo")).toBeNull();
  });

  it("cleans saved prefs and looks them up by lower-case login", async () => {
    const { store, calls } = setup([{ prefs: { color: "pink", badges: ["streak", "nope"] } }]);
    expect(await store.getCardPrefs("Octo")).toEqual({ ...DEFAULT_CARD_PREFS, color: "pink", badges: ["streak"] });
    expect(calls[0].params).toEqual(["octo"]);
  });
});

describe("NeonStore query parameters", () => {
  const until = new Date(ISO);
  const prefs: CardPrefs = { ...DEFAULT_CARD_PREFS, color: "blue" };

  // NASTY stands in for a value an attacker controls: it must reach the database as a parameter only.
  it.each<[string, (store: NeonStore) => Promise<unknown>, unknown[]]>([
    ["hit", (s) => s.hit(NASTY, 600), [NASTY, 600]],
    ["blockedUntil", (s) => s.blockedUntil(NASTY), [NASTY]],
    ["block", (s) => s.block("hash", until, NASTY), ["hash", ISO, NASTY]],
    [
      "upsert",
      (s) => s.upsert({ ...input, name: NASTY }),
      [
        "octo",
        "Octo",
        NASTY,
        "https://avatars.example/octo",
        40,
        8,
        31,
        900,
        700,
        60,
        10,
        11,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    ],
    ["getCardPrefs", (s) => s.getCardPrefs(NASTY), [NASTY]],
    ["setCardPrefs", (s) => s.setCardPrefs(NASTY.toUpperCase(), prefs), [NASTY, JSON.stringify(prefs)]],
  ])("%s() sends values as parameters, not in the SQL text", async (_, run, params) => {
    const { store, calls } = setup([{ hits: 1, blocked_until: ISO, prefs: {} }]);
    await run(store);
    expect(calls).toHaveLength(1);
    expect(calls[0].params).toEqual(params);
    expect(calls[0].text.toLowerCase()).not.toContain(NASTY);
  });
});

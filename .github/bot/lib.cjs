// Shared helpers for the GitBuddy Bot workflows (.github/workflows/bot-*.yml).
// Scripts run through actions/github-script, which passes { github, context, core }.
// Pure functions are exported separately so they can be unit-tested with `node --test`.

const fs = require("node:fs");
const path = require("node:path");

const BOT_LOGIN = "github-actions[bot]";

function loadConfig() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
}

// The bot posts with the owner's token when the BOT_TOKEN secret is set, so its comments
// look like the owner's; otherwise as github-actions[bot]. config.footer adds an optional signature.
const FOOTER = loadConfig().footer ? `\n\n---\n<sub>${loadConfig().footer}</sub>` : "";

// Hidden markers are trusted only in comments by the bot account or the owner: anyone else could
// paste a fake "<!-- gitbuddy-bot:review verdict=approve -->" into their own comment.
function isTrusted(comment) {
  const login = comment?.user?.login;
  return login === BOT_LOGIN || login === loadConfig().owner;
}

// Hidden markers let the bot find its own comments again: <!-- gitbuddy-bot:kind key=value -->
function marker(kind, attrs = {}) {
  const pairs = Object.entries(attrs).map(([k, v]) => ` ${k}=${String(v).replace(/[\s>-]/g, "_")}`);
  return `<!-- gitbuddy-bot:${kind}${pairs.join("")} -->`;
}

function parseMarker(body, kind) {
  const re = new RegExp(`<!-- gitbuddy-bot:${kind}((?: [a-zA-Z]+=[^\\s>]*)*) -->`);
  const m = re.exec(body || "");
  if (!m) return null;
  const attrs = {};
  for (const pair of m[1].trim().split(/\s+/).filter(Boolean)) {
    const i = pair.indexOf("=");
    attrs[pair.slice(0, i)] = pair.slice(i + 1);
  }
  return attrs;
}

const CONVENTIONAL_TITLE = /^(feat|fix|docs|test|perf|refactor|style|chore|ci|build|revert|a11y|security)(\([^)]+\))?!?: \S.*/;

function isConventionalTitle(title) {
  return CONVENTIONAL_TITLE.test((title || "").trim());
}

function linkedIssues(body) {
  const out = new Set();
  // The PR template's hidden example ("<!-- e.g. Closes #123 -->") is not a real link; GitHub ignores it too.
  body = String(body || "").replace(/<!--[\s\S]*?-->/g, "");
  const re = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)/gi;
  let m;
  while ((m = re.exec(body))) out.add(Number(m[1]));
  return [...out];
}

function mentionsIssue(text, number) {
  return new RegExp(`#${number}(?!\\d)`).test(text || "");
}

// "I'd like to work on this", "/assign", "can I take this?", "please assign me"
const ASSIGN_REQUEST = /(^|\n)\s*\/assign\s*$|\b(assign (?:this |it )?(?:issue )?to me|assign me|please assign|can i (?:work on|take|pick|get)|could i (?:work on|take|pick)|i(?:'d| would) (?:like|love) to (?:work|take|pick|contribute)|i want to work on|let me work on)\b/im;

function isAssignRequest(body) {
  return ASSIGN_REQUEST.test(body || "");
}

// Parse a maintainer slash command at the start of a line: "/label bug, ui/ux" -> { name, args }
function parseCommand(body) {
  const m = /^\s*\/(merge|review|close|reopen|label|unlabel|assign|unassign|lgtm|hold|unhold)\b[ \t]*(.*)$/im.exec(body || "");
  if (!m) return null;
  return { name: m[1].toLowerCase(), args: m[2].trim() };
}

function splitList(args) {
  return (args || "").split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
}

function startsWithAny(file, prefixes) {
  return prefixes.some((p) => (p.endsWith("/") ? file.startsWith(p) : file === p));
}

function touchedProtected(files, prefixes) {
  return files.filter((f) => startsWithAny(f, prefixes));
}

// Dependabot title: "Bump vite from 7.2.4 to 7.2.5" / "chore(deps): bump x from 1.2.3 to 1.3.0"
function dependabotUpdateType(title) {
  const group = /bump the (\S+) group/i.exec(title || "");
  if (group) return /major/i.test(group[1]) ? "major" : /minor/i.test(group[1]) ? "minor" : /patch/i.test(group[1]) ? "patch" : null;
  const m = /bump .+ from v?(\d+)(?:\.(\d+))?(?:\.(\d+))? to v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i.exec(title || "");
  if (!m) return null;
  const [a1, a2, a3, b1, b2, b3] = m.slice(1).map((x) => Number(x || 0));
  if (b1 !== a1) return "major";
  if (b2 !== a2) return "minor";
  if (b3 !== a3) return "patch";
  return "patch";
}

function daysBetween(a, b) {
  return (new Date(b).getTime() - new Date(a).getTime()) / 86400000;
}

function titleTokens(title) {
  const stop = new Set(["the", "a", "an", "to", "of", "and", "for", "on", "in", "with", "add", "feat", "fix", "docs", "test", "perf", "refactor", "is", "be"]);
  return new Set(
    (title || "")
      .toLowerCase()
      .replace(/^[a-z0-9]+(\([^)]*\))?:/, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !stop.has(w)),
  );
}

// Jaccard similarity between two titles' keywords: a cheap duplicate guard.
function titleSimilarity(a, b) {
  const ta = titleTokens(a);
  const tb = titleTokens(b);
  if (!ta.size || !tb.size) return 0;
  let common = 0;
  for (const t of ta) if (tb.has(t)) common++;
  return common / (ta.size + tb.size - common);
}

function shouldRunToday(date, everyNDays, offset = 0) {
  const day = Math.floor(new Date(date).getTime() / 86400000);
  return (day + offset) % everyNDays === 0;
}

function difficultyForDate(date, cycle, everyNDays) {
  const run = Math.floor(Math.floor(new Date(date).getTime() / 86400000) / everyNDays);
  return cycle[run % cycle.length];
}

// ---- GitHub API helpers (need an Octokit from github-script) ----

async function ensureLabel(github, repo, name, color = "ededed", description = "") {
  try {
    await github.rest.issues.getLabel({ ...repo, name });
  } catch (e) {
    if (e.status !== 404) throw e;
    await github.rest.issues.createLabel({ ...repo, name, color, description }).catch((err) => {
      if (err.status !== 422) throw err; // created concurrently
    });
  }
}

// Pure check for why /assign should not assign an issue (before checking the user's open-assignment limit).
// Returns "closed" | "guide" | "already-assigned-to-user" | "assigned" | "not-ready", or null if assignable.
function assignBlocker(issue, config, login) {
  if (issue.state === "closed") return "closed";
  const labels = (issue.labels || []).map((l) => (typeof l === "string" ? l : l.name));
  const guideLabel = config?.labels?.guide;
  if (guideLabel && labels.includes(guideLabel)) return "guide";
  const assignees = (issue.assignees || []).map((a) => (typeof a === "string" ? a : a.login));
  if (login && assignees.includes(login)) return "already-assigned-to-user";
  if (assignees.length) return "assigned";
  const needsInfo = config?.labels?.needsInfo;
  if ((needsInfo && labels.includes(needsInfo)) || labels.includes("question") || labels.includes("wontfix")) {
    return "not-ready";
  }
  return null;
}

async function ensureBotLabels(github, repo, config) {
  const L = config.labels;
  await ensureLabel(github, repo, L.lgtm, "0e8a16", "Reviewed: the latest commit has no blocking problems");
  await ensureLabel(github, repo, L.changesRequested, "d93f0b", "Changes requested in review");
  await ensureLabel(github, repo, L.readyToMerge, "1d76db", "A maintainer approved: merge as soon as checks pass");
  await ensureLabel(github, repo, L.doNotMerge, "b60205", "Never auto-merge this pull request");
  await ensureLabel(github, repo, L.needsInfo, "fbca04", "Waiting for more information from the author");
  await ensureLabel(github, repo, L.botIssue, "c5def5", "Issue opened by the maintainer's assistant");
  if (L.guide) await ensureLabel(github, repo, L.guide, "0075ca", "Pinned guide or reference issue, not a task to assign");
}

async function repoLabelNames(github, repo) {
  const labels = await github.paginate(github.rest.issues.listLabelsForRepo, { ...repo, per_page: 100 });
  return new Set(labels.map((l) => l.name));
}

// Create or update the single bot comment of a given kind on an issue/PR.
async function upsertComment(github, repo, issue_number, kind, body, attrs = {}) {
  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number, per_page: 100 });
  const mine = comments.find((c) => isTrusted(c) && parseMarker(c.body, kind));
  const full = `${marker(kind, attrs)}\n${body}${FOOTER}`;
  if (mine) {
    if (mine.body !== full) await github.rest.issues.updateComment({ ...repo, comment_id: mine.id, body: full });
    return mine.id;
  }
  const { data } = await github.rest.issues.createComment({ ...repo, issue_number, body: full });
  return data.id;
}

async function deleteComment(github, repo, issue_number, kind) {
  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number, per_page: 100 });
  for (const c of comments) {
    if (isTrusted(c) && parseMarker(c.body, kind)) {
      await github.rest.issues.deleteComment({ ...repo, comment_id: c.id });
    }
  }
}

async function comment(github, repo, issue_number, body, kind = "note", attrs = {}) {
  await github.rest.issues.createComment({ ...repo, issue_number, body: `${marker(kind, attrs)}\n${body}${FOOTER}` });
}

async function removeLabel(github, repo, issue_number, name) {
  await github.rest.issues.removeLabel({ ...repo, issue_number, name }).catch((e) => {
    if (e.status !== 404) throw e;
  });
}

// Should the bot answer this issue comment for the owner? Only contributors' comments that mention the
// owner or ask a question; never commands, assignment requests, chatter or the bot's own comments.
function shouldReply({ body, author, authorType, association }, owner) {
  const text = String(body || "").trim();
  if (authorType === "Bot" || author === owner) return { ok: false, why: "bot or owner" };
  if (["OWNER", "MEMBER", "COLLABORATOR"].includes(association)) return { ok: false, why: "maintainer" };
  if (/<!-- gitbuddy-bot:/.test(text)) return { ok: false, why: "bot comment" };
  if (parseCommand(text) || isAssignRequest(text)) return { ok: false, why: "command or assignment request" };
  const words = text.replace(/<[^>]+>|!\[[^\]]*\]\([^)]*\)/g, " ").replace(/@[\w-]+/g, " ").trim();
  if (words.length < 20 || /^(thanks?|thank you|ty|ok(ay)?|sure|great|done|noted|got it)\b[\s\S]{0,40}$/i.test(words)) {
    return { ok: false, why: "too short or just thanks" };
  }
  const mentionsOwner = new RegExp(`@${owner}\\b`, "i").test(text);
  const asks = /\?/.test(words);
  if (!mentionsOwner && !asks) return { ok: false, why: "no question and no mention of the owner" };
  return { ok: true, why: mentionsOwner ? "mentions the owner" : "asks a question" };
}

// Text written by Claude is posted as the owner: strip hidden markers and break @claude mentions.
function cleanPosted(text, max) {
  return String(text || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!--/g, "") // what is left when markers were nested to survive the line above
    .replace(/@claude/gi, "@\u200bclaude")
    .trim()
    .slice(0, max);
}

// The branch contributors' PRs go into. `main` is the owner's deployment branch.
function contributionBranch(config, defaultBranch) {
  return config.contributionBranch || defaultBranch;
}

// A contributor's PR opened against the default (deployment) branch is moved to the contribution
// branch. The owner's own PRs and bot PRs are left where they are.
function shouldRetarget(pr, config) {
  const target = config.contributionBranch;
  if (!target || pr.state !== "open") return false;
  if (pr.user?.type === "Bot" || pr.user?.login === config.owner) return false;
  return pr.base?.ref === pr.base?.repo?.default_branch && pr.base.ref !== target;
}

// SWoC scores a pull request by the labels on the PR itself, so a PR linked to a SWoC issue needs the
// issue's SWoC label and difficulty labels. Returns the ones the PR is missing.
const DIFFICULTY_LABEL = /^(Easy|Medium|Hard|difficulty: (easy|medium|hard))$/;
function swocLabelsToCopy(prLabels, issueLabelSets, swocLabel) {
  const have = new Set(prLabels);
  const add = new Set();
  for (const labels of issueLabelSets) {
    if (!labels.includes(swocLabel)) continue;
    for (const l of labels) if ((l === swocLabel || DIFFICULTY_LABEL.test(l)) && !have.has(l)) add.add(l);
  }
  return [...add];
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

module.exports = {
  BOT_LOGIN,
  FOOTER,
  isTrusted,
  loadConfig,
  marker,
  parseMarker,
  isConventionalTitle,
  linkedIssues,
  mentionsIssue,
  isAssignRequest,
  parseCommand,
  splitList,
  touchedProtected,
  dependabotUpdateType,
  daysBetween,
  titleSimilarity,
  shouldRunToday,
  difficultyForDate,
  assignBlocker,
  ensureLabel,
  ensureBotLabels,
  repoLabelNames,
  upsertComment,
  deleteComment,
  comment,
  removeLabel,
  readJson,
  shouldReply,
  contributionBranch,
  shouldRetarget,
  swocLabelsToCopy,
  cleanPosted,
};

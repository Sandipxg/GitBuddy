// Turns Claude's review (a JSON file) into a GitHub review with inline suggestions,
// a summary comment that records the verdict for the head commit, and labels.
// Claude itself has no write access: everything it says goes through this script.
const L = require("./lib.cjs");

const VERDICTS = new Set(["approve", "request_changes", "comment"]);
const BLOCKED_LABELS = (config) => new Set([...Object.values(config.labels), "good first issue", "duplicate", "invalid", "wontfix"]);

// Claude's text is posted as the owner, so strip hidden markers and break mentions that would
// trigger owner-only commands (e.g. "@claude") if they came from text a contributor influenced.
function clean(text, max) {
  return String(text || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/@claude/gi, "@\u200bclaude")
    .slice(0, max);
}

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const pull_number = Number(process.env.PR_NUMBER);
  const headSha = process.env.HEAD_SHA;
  const review = L.readJson(process.env.REVIEW_FILE);

  const { data: pr } = await github.rest.pulls.get({ ...repo, pull_number });
  if (pr.head.sha !== headSha) {
    core.info(`New commits arrived (${pr.head.sha}); a newer review run will handle them.`);
    return;
  }
  if (!review || !VERDICTS.has(review.verdict)) {
    // Fail loudly: a silent skip looks like a finished review in the Actions tab.
    core.setFailed("Claude wrote no valid review.json (see the \"Claude reviews\" step: credentials, fork settings or turn limit).");
    return;
  }

  await L.ensureBotLabels(github, repo, config);

  const files = await github.paginate(github.rest.pulls.listFiles, { ...repo, pull_number, per_page: 100 });
  const changed = new Set(files.map((f) => f.filename));
  const comments = (Array.isArray(review.comments) ? review.comments : [])
    .filter((c) => c && changed.has(c.path) && Number.isInteger(c.line) && c.line > 0 && c.body)
    .slice(0, 15)
    .map((c) => {
      const out = { path: c.path, line: c.line, side: "RIGHT", body: clean(c.body, 4000) };
      if (Number.isInteger(c.start_line) && c.start_line < c.line) {
        out.start_line = c.start_line;
        out.start_side = "RIGHT";
      }
      return out;
    });

  const verdictText = {
    approve: "✅ **Looks good.** No blocking problems found.",
    request_changes: "🛠️ **Changes requested.** Please address the comments below.",
    comment: "💬 **Some suggestions**, nothing blocking on its own. A maintainer will decide.",
  }[review.verdict];

  const reviewBody = `${clean(review.summary, 3000)}${L.FOOTER}`;
  try {
    if (comments.length) {
      await github.rest.pulls.createReview({ ...repo, pull_number, commit_id: headSha, event: "COMMENT", body: reviewBody, comments });
    }
  } catch (e) {
    // A comment on a line outside the diff makes GitHub reject the whole review: fall back to one review body.
    core.warning(`Inline review failed (${e.message}); posting comments in the body instead.`);
    const inline = comments.map((c) => `**\`${c.path}:${c.line}\`**\n\n${c.body}`).join("\n\n---\n\n");
    await github.rest.pulls.createReview({ ...repo, pull_number, commit_id: headSha, event: "COMMENT", body: `${clean(review.summary, 3000)}\n\n${inline}${L.FOOTER}` });
  }

  const risk = ["low", "medium", "high"].includes(review.risk) ? review.risk : "medium";
  const issueLine = {
    yes: "Linked issue: ✅ the change does what the issue asks",
    partly: "Linked issue: ⚠️ only part of the issue is done",
    no: "Linked issue: ❌ the change doesn't match the issue",
    none: "Linked issue: none linked",
  }[review.issue] || "";
  const highlights = (Array.isArray(review.highlights) ? review.highlights : []).slice(0, 6).map((h) => `- ${clean(h, 300)}`);
  await L.upsertComment(
    github,
    repo,
    pull_number,
    "review",
    [
      "### Review",
      "",
      verdictText,
      "",
      clean(review.summary, 3000),
      ...(highlights.length ? ["", ...highlights] : []),
      ...(issueLine ? ["", issueLine] : []),
      "",
      `Risk: **${risk}** · Reviewed commit \`${headSha.slice(0, 7)}\` · ${comments.length} inline comment${comments.length === 1 ? "" : "s"}`,

    ].join("\n"),
    { sha: headSha, verdict: review.verdict, risk },
  );

  // Labels: only existing ones, never the bot's own or triage-only labels.
  const existing = await L.repoLabelNames(github, repo);
  const blocked = BLOCKED_LABELS(config);
  const wanted = (Array.isArray(review.labels) ? review.labels : []).filter((l) => existing.has(l) && !blocked.has(l)).slice(0, 6);
  if (review.verdict === "approve") {
    wanted.push(config.labels.lgtm);
    await L.removeLabel(github, repo, pull_number, config.labels.changesRequested);
  } else {
    await L.removeLabel(github, repo, pull_number, config.labels.lgtm);
    // An old "changes requested" label must not outlive the problems it was about.
    if (review.verdict === "request_changes") wanted.push(config.labels.changesRequested);
    else await L.removeLabel(github, repo, pull_number, config.labels.changesRequested);
  }
  if (wanted.length) await github.rest.issues.addLabels({ ...repo, issue_number: pull_number, labels: wanted });
  core.info(`Posted ${review.verdict} review with ${comments.length} inline comments.`);
};

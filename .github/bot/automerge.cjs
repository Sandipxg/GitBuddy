// Merges pull requests that are approved and green. A PR is approved when ONE of these holds:
//   1. a maintainer approved it (GitHub review "Approve", the "ready to merge" label, or a /merge comment);
//   2. GitBuddy Bot approved its latest commit and it is small, old enough and touches no protected paths;
//   3. it is a Dependabot patch/minor update.
// In every case all checks must have passed and the PR must not be a draft, held or conflicting.
const L = require("./lib.cjs");

const OK_CONCLUSIONS = new Set(["success", "neutral", "skipped"]);

async function checksState(github, repo, sha, config) {
  const ignore = (name) => config.autoMerge.ignoreChecks.some((n) => name.startsWith(n));
  const runs = await github.paginate(github.rest.checks.listForRef, { ...repo, ref: sha, per_page: 100 });
  const latest = new Map();
  for (const r of runs) {
    if (ignore(r.name)) continue;
    const prev = latest.get(r.name);
    if (!prev || new Date(r.started_at) > new Date(prev.started_at)) latest.set(r.name, r);
  }
  const { data: combined } = await github.rest.repos.getCombinedStatusForRef({ ...repo, ref: sha });
  const statuses = combined.statuses.filter((s) => !ignore(s.context));

  const pending = [];
  const failed = [];
  for (const r of latest.values()) {
    if (r.status !== "completed") pending.push(r.name);
    else if (!OK_CONCLUSIONS.has(r.conclusion)) failed.push(r.name);
  }
  for (const s of statuses) {
    if (s.state === "pending") pending.push(s.context);
    else if (s.state !== "success") failed.push(s.context);
  }
  const missing = config.autoMerge.requiredChecks.filter((n) => !latest.has(n));
  return { pending, failed, missing, green: !pending.length && !failed.length && !missing.length };
}

async function maintainerApproved(github, repo, pr, config) {
  if (pr.labels.some((l) => l.name === config.labels.readyToMerge)) return "label";
  const reviews = await github.paginate(github.rest.pulls.listReviews, { ...repo, pull_number: pr.number, per_page: 100 });
  const byUser = new Map();
  for (const r of reviews) {
    if (!["OWNER", "MEMBER", "COLLABORATOR"].includes(r.author_association)) continue;
    if (r.state === "APPROVED" || r.state === "CHANGES_REQUESTED" || r.state === "DISMISSED") byUser.set(r.user.login, r.state);
  }
  const states = [...byUser.values()];
  if (states.includes("CHANGES_REQUESTED")) return null;
  return states.includes("APPROVED") ? "review" : null;
}

async function botApproved(github, repo, pr, config) {
  const rules = config.autoMerge.botApproved;
  if (!rules.enabled) return { ok: false, why: "bot approval is disabled" };
  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: pr.number, per_page: 100 });
  const verdict = comments
    .filter((c) => c.user?.login === L.BOT_LOGIN)
    .map((c) => L.parseMarker(c.body, "review"))
    .filter(Boolean)
    .pop();
  if (!verdict || verdict.sha !== pr.head.sha || verdict.verdict !== "approve") return { ok: false, why: "no bot approval for the latest commit" };
  if (verdict.risk === "high") return { ok: false, why: "bot rated it high risk" };
  if (pr.additions + pr.deletions > rules.maxChangedLines) return { ok: false, why: `more than ${rules.maxChangedLines} changed lines` };
  if (L.daysBetween(pr.created_at, new Date()) * 24 < rules.minAgeHours) return { ok: false, why: `younger than ${rules.minAgeHours} h` };
  const files = await github.paginate(github.rest.pulls.listFiles, { ...repo, pull_number: pr.number, per_page: 100 });
  const prot = L.touchedProtected(files.map((f) => f.filename), rules.protectedPaths);
  if (prot.length) return { ok: false, why: `touches protected paths (${prot.slice(0, 3).join(", ")})` };
  return { ok: true, why: "GitBuddy Bot approved the latest commit" };
}

async function tryMerge(github, core, repo, number, opts = {}) {
  const config = L.loadConfig();
  const log = (msg) => core.info(`#${number}: ${msg}`);
  if (!config.autoMerge.enabled && !opts.force) return log("auto-merge disabled"), { merged: false, why: "auto-merge is disabled" };

  let { data: pr } = await github.rest.pulls.get({ ...repo, pull_number: number });
  if (pr.state !== "open") return { merged: false, why: "not open" };
  if (pr.mergeable === null) {
    await new Promise((r) => setTimeout(r, 4000));
    ({ data: pr } = await github.rest.pulls.get({ ...repo, pull_number: number }));
  }
  if (pr.draft) return log("draft"), { merged: false, why: "it is a draft" };
  if (pr.labels.some((l) => l.name === config.labels.doNotMerge) || /^\s*(\[wip\]|wip\b)/i.test(pr.title)) {
    return log("held"), { merged: false, why: `it is labelled \`${config.labels.doNotMerge}\` or WIP` };
  }
  if (pr.base.ref !== pr.base.repo.default_branch) return { merged: false, why: "it does not target the default branch" };
  if (pr.mergeable === false || pr.mergeable_state === "dirty") {
    const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: number, per_page: 100 });
    const told = comments.some((c) => c.user?.login === L.BOT_LOGIN && L.parseMarker(c.body, "conflict")?.sha === pr.head.sha);
    if (!told) {
      await L.comment(github, repo, number, `@${pr.user.login} this branch has merge conflicts with \`${pr.base.ref}\`. Please merge or rebase \`${pr.base.ref}\` into it and resolve them.`, "conflict", { sha: pr.head.sha });
    }
    return log("conflicts"), { merged: false, why: "it has merge conflicts" };
  }

  let reason = opts.ownerApproved ? "a maintainer asked to merge" : null;
  if (!reason) {
    const m = await maintainerApproved(github, repo, pr, config);
    if (m) reason = m === "label" ? `labelled \`${config.labels.readyToMerge}\`` : "approved by a maintainer";
  }
  if (!reason && pr.user.login === "dependabot[bot]" && config.autoMerge.dependabot.enabled) {
    const type = L.dependabotUpdateType(pr.title);
    if (type && config.autoMerge.dependabot.allowedUpdates.includes(type)) reason = `Dependabot ${type} update`;
  }
  if (!reason) {
    const b = await botApproved(github, repo, pr, config);
    if (!b.ok) return log(`not approved: ${b.why}`), { merged: false, why: `not approved yet (${b.why})` };
    reason = b.why;
  }

  const checks = await checksState(github, repo, pr.head.sha, config);
  if (!checks.green) {
    const why = [
      checks.pending.length && `waiting for ${checks.pending.join(", ")}`,
      checks.failed.length && `failing: ${checks.failed.join(", ")}`,
      checks.missing.length && `not run yet: ${checks.missing.join(", ")}`,
    ].filter(Boolean).join("; ");
    return log(`checks not green: ${why}`), { merged: false, why };
  }

  try {
    await github.rest.pulls.merge({
      ...repo,
      pull_number: number,
      sha: pr.head.sha,
      merge_method: config.autoMerge.mergeMethod,
      commit_title: `${pr.title} (#${number})`,
    });
  } catch (e) {
    log(`merge failed: ${e.message}`);
    // The Actions token may not merge a PR whose branch is behind main on workflow files.
    if (e.status === 403) {
      return {
        merged: false,
        why: "GitHub doesn't let the Actions token merge this PR, usually because its branch is behind `main` on workflow files. Use the Merge button, or ask the author to update the branch from `main`; the bot merges it after that",
      };
    }
    return { merged: false, why: `GitHub refused the merge: ${e.message}` };
  }
  log(`merged (${reason})`);

  const first = ["FIRST_TIME_CONTRIBUTOR", "FIRST_TIMER", "NONE"].includes(pr.author_association);
  if (pr.user.type !== "Bot" && pr.user.login !== config.owner) {
    await L.comment(
      github,
      repo,
      number,
      `🎉 Merged (${reason}). Thank you @${pr.user.login}!${first ? " Welcome to the GitBuddy contributors." : ""} Looking for the next one? See the [good first issues](https://github.com/${repo.owner}/${repo.repo}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22+no%3Aassignee).`,
      "merged",
    );
  }
  if (config.autoMerge.deleteBranchAfterMerge && pr.head.repo?.full_name === `${repo.owner}/${repo.repo}` && pr.head.ref !== pr.base.repo.default_branch) {
    await github.rest.git.deleteRef({ ...repo, ref: `heads/${pr.head.ref}` }).catch(() => {});
  }
  return { merged: true, why: reason };
}

module.exports = async ({ github, context, core }) => {
  const repo = context.repo;
  const config = L.loadConfig();
  await L.ensureBotLabels(github, repo, config);
  const only = Number(process.env.PR_NUMBER || context.payload.pull_request?.number || 0);
  const numbers = only
    ? [only]
    : (await github.paginate(github.rest.pulls.list, { ...repo, state: "open", per_page: 100 })).map((p) => p.number);
  for (const n of numbers) {
    try {
      await tryMerge(github, core, repo, n);
    } catch (e) {
      core.warning(`#${n}: ${e.message}`);
    }
  }
};
module.exports.tryMerge = tryMerge;
module.exports.checksState = checksState;

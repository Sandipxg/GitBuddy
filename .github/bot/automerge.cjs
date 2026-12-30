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
    .filter((c) => L.isTrusted(c))
    .map((c) => L.parseMarker(c.body, "review"))
    .filter(Boolean)
    .pop();
  if (!verdict || verdict.sha !== pr.head.sha || verdict.verdict !== "approve") return { ok: false, why: "no bot approval for the latest commit" };
  if (verdict.risk === "high") return { ok: false, why: "bot rated it high risk" };
  if (pr.additions + pr.deletions > rules.maxChangedLines) return { ok: false, why: `more than ${rules.maxChangedLines} changed lines` };
  if (L.daysBetween(pr.created_at, new Date()) * 24 < rules.minAgeHours) return { ok: false, why: `younger than ${rules.minAgeHours} h` };
  const files = await github.paginate(github.rest.pulls.listFiles, { ...repo, pull_number: pr.number, per_page: 100 });
  // A rename counts for both names, so moving a protected file away is protected too.
  const prot = L.touchedProtected(files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean)), rules.protectedPaths);
  if (prot.length) return { ok: false, why: `touches protected paths (${prot.slice(0, 3).join(", ")})` };
  return { ok: true, why: "GitBuddy Bot approved the latest commit" };
}

async function approvePendingRuns(github, repo, sha, log) {
  const { data } = await github.rest.actions.listWorkflowRunsForRepo({ ...repo, head_sha: sha, status: "action_required", per_page: 50 });
  let approved = 0;
  for (const run of data.workflow_runs) {
    try {
      await github.request("POST /repos/{owner}/{repo}/actions/runs/{run_id}/approve", { ...repo, run_id: run.id });
      approved++;
    } catch (e) {
      log(`could not approve run ${run.id}: ${e.message}`);
    }
  }
  if (approved) log(`approved ${approved} waiting workflow run(s)`);
  return approved;
}

function isContributor(pr, config) {
  return pr.user.type !== "Bot" && pr.user.login !== config.owner;
}

// The owner's thank-you message, once per merged contributor PR (bot merges and manual merges).
async function thank(github, repo, pr, config) {
  if (!config.thanks?.enabled || !isContributor(pr, config)) return false;
  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: pr.number, per_page: 100 });
  if (comments.some((c) => L.parseMarker(c.body, "thanks") || /thanks for your contribution/i.test(c.body || ""))) return false;
  await L.comment(github, repo, pr.number, `@${pr.user.login}\n${config.thanks.message}`, "thanks");
  return true;
}

// Catches PRs merged with the Merge button: thank contributors whose PR merged recently.
async function thankRecentMerges(github, core, repo, config) {
  if (!config.thanks?.enabled) return;
  const since = new Date(Math.max(new Date(config.thanks.since).getTime(), Date.now() - 3 * 86400000));
  const { data: closed } = await github.rest.pulls.list({ ...repo, state: "closed", sort: "updated", direction: "desc", per_page: 50 });
  for (const pr of closed) {
    if (!pr.merged_at || new Date(pr.merged_at) < since) continue;
    if (await thank(github, repo, pr, config)) core.info(`#${pr.number}: thanked @${pr.user.login}`);
    // GitHub only closes "Closes #n" issues on merges into the default branch; merges into the
    // contribution branch (by the bot or with the Merge button) need the bot to do it.
    if (pr.base.ref !== pr.base.repo.default_branch) await closeLinkedIssues(github, repo, pr, (m) => core.info(`#${pr.number}: ${m}`));
  }
}

// GitHub doesn't always close "Closes #n" issues when the Actions token merges (#107 left #52 open).
async function closeLinkedIssues(github, repo, pr, log) {
  for (const n of L.linkedIssues(pr.body)) {
    try {
      const { data: issue } = await github.rest.issues.get({ ...repo, issue_number: n });
      if (issue.pull_request || issue.state !== "open") continue;
      await L.comment(github, repo, n, `Fixed in #${pr.number}.`, "closed-by", { pr: pr.number });
      await github.rest.issues.update({ ...repo, issue_number: n, state: "closed", state_reason: "completed" });
      log(`closed linked issue #${n}`);
    } catch (e) {
      log(`could not close #${n}: ${e.message}`);
    }
  }
}

// A SWoC pull request: labelled itself, or linked ("Closes #n") to a labelled issue.
async function isSwocPr(github, repo, pr, label) {
  if (pr.labels.some((l) => l.name === label)) return true;
  for (const n of L.linkedIssues(pr.body)) {
    try {
      const { data: issue } = await github.rest.issues.get({ ...repo, issue_number: n });
      if (issue.labels.some((l) => (typeof l === "string" ? l : l.name) === label)) return true;
    } catch {
      /* a missing issue doesn't make it a SWoC PR */
    }
  }
  return false;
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
  // SWoC only counts pull requests merged inside its coding period, so labelled PRs wait for it to
  // start. A maintainer's /merge (force) can still merge one earlier.
  const swoc = config.swoc;
  if (!opts.force && swoc?.holdUntil && Date.now() < new Date(swoc.holdUntil).getTime() && (await isSwocPr(github, repo, pr, swoc.label))) {
    return log(`held for ${swoc.label}`), { merged: false, why: `held until ${swoc.holdUntil.slice(0, 10)} so it counts for ${swoc.label}` };
  }
  if (pr.labels.some((l) => l.name === config.labels.doNotMerge) || /^\s*(\[wip\]|wip\b)/i.test(pr.title)) {
    return log("held"), { merged: false, why: `it is labelled \`${config.labels.doNotMerge}\` or WIP` };
  }
  const target = L.contributionBranch(config, pr.base.repo.default_branch);
  if (pr.base.ref !== target) return { merged: false, why: `it targets \`${pr.base.ref}\`, not \`${target}\`` };
  if (pr.mergeable === false || pr.mergeable_state === "dirty") {
    const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: number, per_page: 100 });
    const told = comments.some((c) => L.isTrusted(c) && L.parseMarker(c.body, "conflict")?.sha === pr.head.sha);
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

  // First-time contributors' runs wait for approval. The merge is approved at this point (maintainer,
  // Dependabot, or a bot approval that excludes protected paths such as .github/ and package.json),
  // so let CI run; the PR merges when it passes.
  const approvedRuns = await approvePendingRuns(github, repo, pr.head.sha, log);
  const checks = await checksState(github, repo, pr.head.sha, config);
  if (approvedRuns && !checks.green) {
    return { merged: false, why: "CI is now running (the bot approved the waiting workflow runs); it merges when the checks pass" };
  }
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
  await closeLinkedIssues(github, repo, pr, log);

  await thank(github, repo, pr, config);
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
  if (!only) await thankRecentMerges(github, core, repo, config).catch((e) => core.warning(`thanks: ${e.message}`));
};
module.exports.tryMerge = tryMerge;
module.exports.checksState = checksState;
module.exports.thank = thank;

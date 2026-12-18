// Applies Claude's triage of a new issue (labels, optional reply, duplicate hint).
// Only existing labels are used, and the bot never closes issues on its own.
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const issue = context.payload.issue;
  const triage = L.readJson(process.env.TRIAGE_FILE);
  if (!triage) return core.warning("No triage.json from Claude; skipping.");

  await L.ensureBotLabels(github, repo, config);
  const existing = await L.repoLabelNames(github, repo);
  const blocked = new Set([config.labels.lgtm, config.labels.changesRequested, config.labels.readyToMerge, config.labels.doNotMerge, config.labels.botIssue]);
  const labels = (Array.isArray(triage.labels) ? triage.labels : []).filter((l) => existing.has(l) && !blocked.has(l)).slice(0, 6);

  const dup = Number(triage.duplicateOf) || 0;
  if (dup && dup !== issue.number) {
    try {
      const { data: other } = await github.rest.issues.get({ ...repo, issue_number: dup });
      if (!other.pull_request) labels.push("duplicate");
    } catch {
      /* ignore made-up numbers */
    }
  }
  if (triage.needsInfo) labels.push(config.labels.needsInfo);
  if (labels.length) await github.rest.issues.addLabels({ ...repo, issue_number: issue.number, labels: [...new Set(labels)] });

  const reply = String(triage.reply || "").replace(/<!--[\s\S]*?-->/g, "").trim().slice(0, 4000);
  if (reply) await L.comment(github, repo, issue.number, reply, "triage");
  core.info(`Triaged #${issue.number}: ${labels.join(", ") || "no labels"}`);
};

// Daily: remind assignees with no pull request after N days, and free the issue after M days.
// Any comment from the assignee on the issue resets the clock.
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const { reminderDays, unassignDays } = config.assignment;
  const now = new Date();

  const issues = (await github.paginate(github.rest.issues.listForRepo, { ...repo, state: "open", assignee: "*", per_page: 100 })).filter((i) => !i.pull_request);
  const prs = await github.paginate(github.rest.pulls.list, { ...repo, state: "open", per_page: 100 });

  for (const issue of issues) {
    const events = await github.paginate(github.rest.issues.listEvents, { ...repo, issue_number: issue.number, per_page: 100 });
    const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: issue.number, per_page: 100 });

    for (const { login } of issue.assignees) {
      if (login === config.owner) continue;
      const hasPR = prs.some((p) => p.user.login === login && (L.mentionsIssue(p.body, issue.number) || L.mentionsIssue(p.title, issue.number)));
      if (hasPR) continue;

      const assigned = events.filter((e) => e.event === "assigned" && e.assignee?.login === login).map((e) => e.created_at).pop();
      const lastSaid = comments.filter((c) => c.user.login === login).map((c) => c.created_at).pop();
      const since = [assigned, lastSaid].filter(Boolean).sort().pop();
      if (!since) continue;
      const idle = L.daysBetween(since, now);
      const reminder = comments
        .filter((c) => c.user.login === L.BOT_LOGIN && L.parseMarker(c.body, "reminder")?.user === login && c.created_at > since)
        .pop();

      if (idle >= unassignDays && reminder && L.daysBetween(reminder.created_at, now) >= 2) {
        await github.rest.issues.removeAssignees({ ...repo, issue_number: issue.number, assignees: [login] });
        await L.comment(github, repo, issue.number, `Unassigned @${login} after ${unassignDays} days without a pull request or update. No worries, you're welcome to ask for it again later! This issue is open for others now: comment \`/assign\` to take it.`, "unassigned", { user: login });
        core.info(`#${issue.number}: unassigned ${login}`);
      } else if (idle >= reminderDays && !reminder) {
        await L.comment(github, repo, issue.number, `Hi @${login}, how's this going? It's been ${Math.floor(idle)} days since you picked it up. If you're still on it, open a draft PR or leave a quick update here. Without activity it will be unassigned in ${unassignDays - reminderDays} days so someone else can take it. Comment \`/unassign\` if you've moved on.`, "reminder", { user: login });
        core.info(`#${issue.number}: reminded ${login}`);
      }
    }
  }
};

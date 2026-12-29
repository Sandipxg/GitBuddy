// Decides whether to answer an issue comment for the owner, and writes the thread for Claude as data.
// Runs on issue_comment, or on workflow_dispatch with a comment_id (to answer an older comment).
const fs = require("node:fs");
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const no = (why) => {
    core.info(`No answer: ${why}`);
    core.setOutput("go", "false");
  };

  let comment = context.payload.comment;
  let issue = context.payload.issue;
  if (context.eventName === "workflow_dispatch") {
    const id = Number(process.env.COMMENT_ID);
    if (!Number.isInteger(id) || id <= 0) return core.setFailed("comment_id must be a number");
    comment = (await github.rest.issues.getComment({ ...repo, comment_id: id })).data;
    const n = Number(comment.issue_url.split("/").pop());
    issue = (await github.rest.issues.get({ ...repo, issue_number: n })).data;
  }
  if (!comment || !issue) return no("no comment");
  if (issue.pull_request) return no("pull request (reviews handle those)");
  if (issue.state !== "open") return no("issue is closed");

  const verdict = L.shouldReply(
    { body: comment.body, author: comment.user.login, authorType: comment.user.type, association: comment.author_association },
    config.owner,
  );
  if (!verdict.ok) return no(verdict.why);

  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: issue.number, per_page: 100 });
  const later = comments.filter((c) => new Date(c.created_at) > new Date(comment.created_at));
  if (later.some((c) => c.user.login === config.owner && !/<!-- gitbuddy-bot:(reminder|unassigned|reply|triage)/.test(c.body || ""))) {
    return no("the owner already replied");
  }
  if (later.some((c) => L.isTrusted(c) && L.parseMarker(c.body, "answer")?.to === String(comment.id))) return no("already answered");

  const recent = comments
    .filter((c) => new Date(c.created_at) <= new Date(comment.created_at) && c.id !== comment.id)
    .slice(-10)
    .map((c) => ({ author: c.user.login, at: c.created_at, body: String(c.body || "").replace(/<!--[\s\S]*?-->/g, "").slice(0, 3000) }));
  fs.mkdirSync(".bot-work", { recursive: true });
  fs.writeFileSync(
    ".bot-work/thread.json",
    JSON.stringify(
      {
        issue: { number: issue.number, title: issue.title, body: String(issue.body || "").slice(0, 8000), labels: issue.labels.map((l) => l.name), assignees: issue.assignees.map((a) => a.login) },
        earlier_comments: recent,
        comment_to_answer: { author: comment.user.login, at: comment.created_at, body: String(comment.body || "").slice(0, 8000) },
      },
      null,
      2,
    ),
  );
  core.info(`Answering comment ${comment.id} on #${issue.number} (${verdict.why})`);
  core.setOutput("go", "true");
  core.setOutput("issue", String(issue.number));
  core.setOutput("comment_id", String(comment.id));
};

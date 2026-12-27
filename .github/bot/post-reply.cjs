// Posts Claude's answer to an issue comment, as the owner (BOT_TOKEN), without a signature.
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const repo = context.repo;
  const issue_number = Number(process.env.ISSUE);
  const commentId = process.env.COMMENT_ID;
  const draft = L.readJson(process.env.REPLY_FILE);
  if (!draft) return core.setFailed("Claude wrote no valid reply.json");
  if (draft.skip) return core.info(`Claude chose not to answer: ${draft.reason || "no reason given"}`);

  const target = (await github.rest.issues.getComment({ ...repo, comment_id: Number(commentId) })).data;
  const body = L.cleanPosted(draft.reply, 2500);
  if (body.length < 10) return core.setFailed("Reply is empty");
  await L.comment(github, repo, issue_number, `@${target.user.login} ${body}`, "answer", { to: commentId });
  core.info(`Answered comment ${commentId} on #${issue_number}`);
};

// Opens the issue Claude drafted (issue.json) after validating it and checking for duplicates.
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const draft = L.readJson(process.env.ISSUE_FILE);
  if (!draft || typeof draft.title !== "string" || typeof draft.body !== "string") {
    return core.setFailed("Claude did not write a valid issue.json");
  }
  if (draft.skip) return core.info(`Claude skipped today: ${draft.reason || "no reason given"}`);

  const title = draft.title.trim().slice(0, 120);
  const body = draft.body.replace(/<!--[\s\S]*?-->/g, "").trim().slice(0, 12000);
  if (title.length < 10 || body.length < 80) return core.setFailed("Issue draft is too short");

  const all = await github.paginate(github.rest.issues.listForRepo, { ...repo, state: "all", per_page: 100 });
  const twin = all.find((i) => L.titleSimilarity(i.title, title) >= 0.6);
  if (twin) return core.warning(`Skipped: too similar to #${twin.number} "${twin.title}"`);

  await L.ensureBotLabels(github, repo, config);
  const existing = await L.repoLabelNames(github, repo);
  const labels = new Set((Array.isArray(draft.labels) ? draft.labels : []).filter((l) => existing.has(l)));
  const difficulty = ["easy", "medium", "hard"].includes(draft.difficulty) ? draft.difficulty : process.env.DIFFICULTY || "easy";
  for (const l of [...labels]) if (l.startsWith("difficulty: ")) labels.delete(l);
  labels.add(`difficulty: ${difficulty}`);
  if (difficulty === "easy") labels.add("good first issue");
  if (difficulty === "hard") labels.add("help wanted");
  for (const l of config.dailyIssue.extraLabels) labels.add(l);
  // SWoC difficulty label (Easy / Medium / Hard), which sets the points per merged PR.
  const trail = config.dailyIssue.trailLabels?.[difficulty];
  if (trail) labels.add(trail);
  labels.add(config.labels.botIssue);

  const { data: created } = await github.rest.issues.create({
    ...repo,
    title,
    body: `${L.marker("daily-issue", { difficulty })}\n${body}\n\n_Want to work on this? Comment \`/assign\` and you'll be assigned automatically._${L.FOOTER}`,
    labels: [...labels].filter((l) => existing.has(l) || Object.values(config.labels).includes(l)),
  });
  core.info(`Opened #${created.number}: ${created.html_url}`);
  await core.summary.addHeading("New issue").addLink(`#${created.number} ${title}`, created.html_url).write();
};

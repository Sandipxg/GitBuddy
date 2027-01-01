// Exercises /assign and natural-language assignment requests against a fake GitHub API.
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../lib.cjs");
const commands = require("../commands.cjs");
const { selfAssign } = commands;

const repo = { owner: "Sandipxg", repo: "GitBuddy" };
const core = { info() {}, warning() {} };
const config = L.loadConfig();

function fakeGithub({ openAssigned = [] } = {}) {
  const calls = { assigned: [], comments: [], reactions: [] };
  const rest = {
    issues: {
      listForRepo: "openAssigned",
      addAssignees: async ({ issue_number, assignees }) => {
        calls.assigned.push({ issue_number, assignees });
        return { data: {} };
      },
      createComment: async ({ issue_number, body }) => {
        calls.comments.push({ issue_number, body });
        return { data: { id: 1 } };
      },
    },
    reactions: {
      createForIssueComment: async ({ comment_id, content }) => {
        calls.reactions.push({ comment_id, content });
        return { data: {} };
      },
    },
  };
  return {
    calls,
    github: {
      rest,
      paginate: async (key) => (key === "openAssigned" ? openAssigned : []),
    },
  };
}

function fakeContext(issue, body, login = "alice") {
  return {
    repo,
    payload: {
      issue,
      comment: { id: 42, body, user: { login, type: "User" }, author_association: "NONE" },
    },
  };
}

test("guide issues refuse /assign and 'can I work on this?' with a link to unassigned SWoC27 issues", async () => {
  const guide = { number: 131, state: "open", assignees: [], labels: [{ name: "documentation" }, { name: "SWoC27" }, { name: "guide" }] };
  for (const body of ["/assign", "can I work on this?"]) {
    const { github, calls } = fakeGithub();
    await commands({ github, context: fakeContext(guide, body), core });
    assert.deepEqual(calls.assigned, [], body);
    assert.equal(calls.comments.length, 1, body);
    assert.match(calls.comments[0].body, /guide issue/i);
    assert.match(calls.comments[0].body, /label%3ASWoC27\+-label%3Aguide\+no%3Aassignee/);
    assert.match(calls.comments[0].body, /label%3A%22good\+first\+issue%22\+-label%3Aguide\+no%3Aassignee/);
  }
});

test("guide issues refuse assignment even if already assigned to someone", async () => {
  const guide = { number: 67, state: "open", assignees: [{ login: "alice" }], labels: [{ name: "guide" }] };
  const { github, calls } = fakeGithub();
  const reply = await selfAssign(github, core, repo, guide, "alice", config);
  assert.deepEqual(calls.assigned, []);
  assert.match(reply, /guide issue/i);
});

test("guide reply falls back to good first issues when swoc.label is unset", async () => {
  const guide = { number: 67, state: "open", assignees: [], labels: [{ name: "guide" }] };
  const { github, calls } = fakeGithub();
  const reply = await selfAssign(github, core, repo, guide, "alice", { ...config, swoc: undefined });
  assert.deepEqual(calls.assigned, []);
  assert.match(reply, /unassigned good first issues/);
  assert.doesNotMatch(reply, /SWoC27/);
});

test("existing refusals still block assignment", async () => {
  const g1 = fakeGithub();
  assert.equal(await selfAssign(g1.github, core, repo, { number: 1, state: "closed", assignees: [], labels: [] }, "alice", config), null);
  assert.deepEqual(g1.calls.assigned, []);

  const g2 = fakeGithub();
  assert.match(await selfAssign(g2.github, core, repo, { number: 2, state: "open", assignees: [{ login: "alice" }], labels: [] }, "alice", config), /already assigned to you/);
  assert.deepEqual(g2.calls.assigned, []);

  const g3 = fakeGithub();
  assert.match(await selfAssign(g3.github, core, repo, { number: 3, state: "open", assignees: [{ login: "bob" }], labels: [] }, "alice", config), /already assigned to @bob/);
  assert.deepEqual(g3.calls.assigned, []);

  for (const label of [config.labels.needsInfo, "question", "wontfix"]) {
    const g = fakeGithub();
    assert.match(await selfAssign(g.github, core, repo, { number: 4, state: "open", assignees: [], labels: [{ name: label }] }, "alice", config), /isn't ready/, label);
    assert.deepEqual(g.calls.assigned, []);
  }

  const limit = config.assignment.maxOpenPerUser;
  const openAssigned = Array.from({ length: limit }, (_, i) => ({ number: 10 + i }));
  const gLimit = fakeGithub({ openAssigned });
  const limitReply = await selfAssign(gLimit.github, core, repo, { number: 99, state: "open", assignees: [], labels: [] }, "alice", config);
  assert.deepEqual(gLimit.calls.assigned, []);
  assert.match(limitReply, new RegExp(`already have ${limit} open assigned issues`));
  assert.match(limitReply, /#10, #11, #12/);
});

test("assigns an open, ready issue when below the limit (PRs excluded from open count)", async () => {
  const openAssigned = [
    { number: 10 },
    { number: 11 },
    { number: 12, pull_request: {} },
  ];
  const { github, calls } = fakeGithub({ openAssigned });
  const reply = await selfAssign(github, core, repo, { number: 323, state: "open", assignees: [], labels: [{ name: "bug" }] }, "alice", config);
  assert.deepEqual(calls.assigned, [{ issue_number: 323, assignees: ["alice"] }]);
  assert.match(reply, /Assigned to you, @alice/);
  assert.match(reply, /Closes #323/);
});

test("assignment limit matches across config.json, CONTRIBUTING.md, docs/SWOC.md, and docs/Bot.md", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.resolve(__dirname, "../../..");
  const limit = config.assignment.maxOpenPerUser;
  assert.match(fs.readFileSync(path.join(root, "CONTRIBUTING.md"), "utf8"), new RegExp(`up to ${limit} issues at a time`));
  assert.match(fs.readFileSync(path.join(root, "docs/SWOC.md"), "utf8"), new RegExp(`at most \\*\\*${limit}\\*\\* open issues at a time`));
  assert.match(fs.readFileSync(path.join(root, "docs/Bot.md"), "utf8"), new RegExp(`max ${limit} open issues each`));
});

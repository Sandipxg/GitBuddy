// Run with: node --test .github/bot/test/
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../lib.cjs");
const commands = require("../commands.cjs");

const repo = { owner: "Sandipxg", repo: "GitBuddy" };
const core = { info() {}, warning() {} };
const config = L.loadConfig();

function fakeGithub({ openAssigned = [] } = {}) {
  const calls = { added: [], comments: [], reactions: [] };
  const github = {
    paginate: async () => openAssigned,
    rest: {
      issues: {
        addAssignees: async (params) => { calls.added.push(params); return { data: {} }; },
        createComment: async (params) => { calls.comments.push(params.body); return { data: { id: 1 } }; },
      },
      reactions: {
        createForIssueComment: async (params) => { calls.reactions.push(params.content); return { data: {} }; },
      },
    },
  };
  return { github, calls };
}

test("selfAssign refuses guide issues and points to unassigned SWoC27 tasks", async () => {
  const { github, calls } = fakeGithub();
  const issue = { number: 131, state: "open", assignees: [], labels: [{ name: "guide" }, { name: "SWoC27" }] };
  const reply = await commands.selfAssign(github, core, repo, issue, "alice", config);
  assert.equal(calls.added.length, 0);
  assert.match(reply, /guide issue/i);
  assert.match(reply, /label%3ASWoC27\+no%3Aassignee/);
});

test("handler refuses natural-language assign requests on guide issues without assigning", async () => {
  const { github, calls } = fakeGithub();
  const context = {
    repo,
    payload: {
      comment: { id: 42, body: "Can I work on this?", user: { login: "alice", type: "User" }, author_association: "NONE" },
      issue: { number: 67, state: "open", assignees: [], labels: [{ name: "guide" }] },
    },
  };
  await commands({ github, context, core });
  assert.equal(calls.added.length, 0);
  assert.equal(calls.comments.length, 1);
  assert.match(calls.comments[0], /guide issue/i);
});

test("selfAssign enforces maxOpenPerUser limit from config (3)", async () => {
  const openAssigned = [{ number: 1 }, { number: 2 }, { number: 3 }];
  const { github, calls } = fakeGithub({ openAssigned });
  const issue = { number: 400, state: "open", assignees: [], labels: [{ name: "SWoC27" }] };
  const reply = await commands.selfAssign(github, core, repo, issue, "alice", config);
  assert.equal(config.assignment.maxOpenPerUser, 3);
  assert.equal(calls.added.length, 0);
  assert.match(reply, /already have 3 open assigned issues/i);
});

test("selfAssign assigns eligible issue when under limit", async () => {
  const { github, calls } = fakeGithub({ openAssigned: [{ number: 1 }, { number: 2 }] });
  const issue = { number: 401, state: "open", assignees: [], labels: [{ name: "SWoC27" }] };
  const reply = await commands.selfAssign(github, core, repo, issue, "alice", config);
  assert.equal(calls.added.length, 1);
  assert.deepEqual(calls.added[0].assignees, ["alice"]);
  assert.match(reply, /Assigned to you, @alice/);
});

test("selfAssign preserves existing refusals", async () => {
  const { github, calls } = fakeGithub();
  assert.equal(await commands.selfAssign(github, core, repo, { number: 1, state: "closed", assignees: [], labels: [] }, "alice", config), null);
  assert.match(await commands.selfAssign(github, core, repo, { number: 2, state: "open", assignees: [{ login: "alice" }], labels: [] }, "alice", config), /already assigned to you/i);
  assert.match(await commands.selfAssign(github, core, repo, { number: 3, state: "open", assignees: [{ login: "bob" }], labels: [] }, "alice", config), /already assigned to @bob/i);
  assert.match(await commands.selfAssign(github, core, repo, { number: 4, state: "open", assignees: [], labels: [{ name: "needs info" }] }, "alice", config), /isn't ready/i);
  assert.equal(calls.added.length, 0);
});

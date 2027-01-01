# GitBuddy Bot

GitBuddy Bot is the repository's maintainer assistant. It runs on GitHub Actions only (no server to host) and uses Claude through [`anthropics/claude-code-action`](https://github.com/anthropics/claude-code-action) for the parts that need judgement: reviews, triage and new issues. Everything that changes the repository (labels, comments, merges) is done by small, tested scripts in [`.github/bot/`](../.github/bot), not by Claude directly.

## What it does

| When | What | Workflow |
|---|---|---|
| A PR is opened or updated | Adds area labels from the changed paths, posts a checklist if the PR misses CONTRIBUTING rules (title, `Closes #`, screenshots, tests, assignment), welcomes first-time contributors | `bot-pr-trigger.yml` → `bot-pr.yml` |
| A PR is opened or updated, every 30 minutes, and whenever CI finishes | Claude reviews the diff against the linked issue's acceptance criteria and leaves **inline comments with one-click suggestions**, a summary with a verdict, risk level and issue check, and labels (`bot: lgtm` / `bot: changes requested`). The sweep reviews up to 3 PRs whose latest commit has no review yet, such as first-time contributors' PRs, whose PR events wait for approval. GitHub runs the 30-minute schedule hours late, so every finished CI run (any PR, or a push to `main`) also starts a sweep | `bot-pr.yml` |
| CI finishes, a maintainer comments `/merge`, or every hour (an Approve review is picked up by the next run) | **Merges** PRs that are approved and green (rules below) and deletes the branch. For an approved PR from a first-time contributor, it first approves the waiting CI run | `bot-automerge.yml` |
| A contributor's PR is merged (by the bot or with the Merge button) | Posts your thank-you message, tagging the author, and closes the linked issue if GitHub didn't | `bot-automerge.yml` |
| An issue is opened by anyone but you | Claude labels it, points to the relevant files or answers it from the code, asks for missing details, flags duplicates. Your own issues are skipped, including the issue of the day, which is posted with your token | `bot-issues.yml` |
| A contributor comments on an issue and mentions you or asks a question | Claude reads the issue, the discussion and the code, and **replies as you** (no signature): answers the question, or checks their plan against the code and points to what they missed. Skips commands, `/assign`, short "thanks" comments, and comments you already answered. To answer an older comment: Actions → *Issues* → Run workflow with its comment id | `bot-issues.yml` |
| Someone comments `/assign` or "can I work on this?" | Assigns them (max 3 open issues each) with a welcome and the 7-day rule; skips guide issues labelled `guide` | `bot-issues.yml` |
| Every other day | Claude studies the code, roadmap and existing issues and **opens one new contributor issue** in the house style. Difficulty rotates easy → easy → medium → easy → medium → hard | `bot-daily-issue.yml` |
| Daily | Reminds assignees with no PR after 7 days, unassigns after 10; marks PRs stale after 14 idle days and closes them 7 days later | `bot-housekeeping.yml` |
| Weekly | Dependabot opens dependency updates; patch and minor ones auto-merge when CI passes | `dependabot.yml` |
| The owner writes `@claude …` in an issue or PR | Claude does the work: implements an issue on a branch and opens a PR, fixes review feedback, answers questions | `bot-issues.yml` |

## Branches

- **`Contributors-branch`**: where all contributions go. The bot reviews pull requests into it, auto-merges into it (never into `main`), and closes their linked issues itself, because GitHub only auto-closes `Closes #n` on the default branch. Dependabot targets it too.
- **`main`**: the deployment branch (Vercel production). Only the owner updates it, by merging `Contributors-branch` in when they choose.
- A contributor's pull request opened against `main` is moved to `Contributors-branch` with a short comment. The owner's own pull requests and bot pull requests are left alone.
- Set in `.github/bot/config.json` (`contributionBranch`). The bot's workflows run from the repository's default branch, so bot changes go into that branch.

## Auto-merge rules

**SWoC labels:** SWoC scores a pull request by its own labels, so when a PR links (`Closes #n`) a `SWoC27` issue, the bot copies that issue's `SWoC27`, `Easy`/`Medium`/`Hard` and `difficulty: …` labels onto the PR.

**SWoC hold:** pull requests labelled `SWoC27` aren't auto-merged before `swoc.holdUntil` in `config.json` (1 January 2027), because SWoC only counts pull requests merged during its coding period. A maintainer's `/merge` still merges one earlier.

A PR is merged when **all** of these hold:

- not a draft, no `do-not-merge` label, title doesn't start with WIP, no merge conflicts (the bot asks the author to resolve them), targets `main`;
- every check passed, including `Lint · Typecheck · Test · Build` (Vercel is ignored because it fails on forks);
- **and one of:**
  1. a maintainer approved it: a GitHub "Approve" review, the `ready to merge` label, or a `/merge` comment;
  2. GitBuddy Bot approved the **latest commit** (clean, safe, and does what the linked issue asks), it is rated low or medium risk, has at most 1000 changed lines, is at least 1.5 hours old (time for you to look), and touches no protected path (`.github/`, `api/`, `db/`, `src/server/`, `package.json`, lockfile, `vercel.json`, `vite.config.ts`);
  3. it is a Dependabot patch or minor update.

PRs are squash-merged as `<PR title> (#123)`, so `Closes #…` in the description closes the issue.

**First-time contributors:** GitHub holds their workflow runs (CI and the PR trigger) until a maintainer clicks *Approve and run workflows*. The bot reviews their PRs anyway (30-minute sweep), and once a PR is approved by one of the rules above, the bot approves its waiting runs so CI can pass and the PR can merge. PRs that touch protected paths never get their runs approved by the bot.

## Commands

Anyone, on an issue: `/assign` (or "can I work on this?"), `/unassign`.

Maintainers (owner, members, collaborators), on issues and PRs:

| Command | Effect |
|---|---|
| `/merge` | Approve and merge now, or as soon as checks pass |
| `/lgtm` | Add `ready to merge` |
| `/hold` / `/unhold` | Block / unblock auto-merge (`do-not-merge`) |
| `/review` | Run the Claude review again |
| `/close [message]` / `/reopen` | Close (with an optional comment) / reopen |
| `/label a, b` / `/unlabel a, b` | Add / remove existing labels |
| `/assign @user` / `/unassign @user` | Assign / unassign someone |
| `@claude <request>` | Owner only: Claude works on it and can push a branch and open a PR |

## Posting as you

Reviews, comments, labels, thank-you messages and merges are posted **from your GitHub account** when the repository has a `BOT_TOKEN` secret (a personal token you create for the bot). Without it they come from `github-actions[bot]`. Merging with your token also avoids GitHub's block on merging branches that are behind `main` on workflow files, and lets merges trigger CI on `main`.

To add `BOT_TOKEN`: GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token, repository `Sandipxg/GitBuddy`, permissions **Contents**, **Pull requests**, **Issues**, **Actions** and **Workflows**: Read and write. Save it as the repository secret `BOT_TOKEN`.

Because the bot's comments carry your name, it only trusts its hidden markers in comments by you or `github-actions[bot]`, ignores its own comments as commands, and never lets them trigger `@claude`. Set `footer` in `config.json` to sign its comments (for example "🤖 via GitBuddy Bot").

## Setup

1. **Claude credentials.** The repository secret `CLAUDE_CODE_OAUTH_TOKEN` (your Claude subscription; create it with `claude setup-token`). This repository already has it for Personal OS. To use a pay-as-you-go API key instead, replace `claude_code_oauth_token` with `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}` in the `bot-*.yml` workflows.
2. **Workflow permissions.** Settings → Actions → General → Workflow permissions: either setting works, because each workflow asks for the permissions it needs. If you enable *"Require approval for all outside collaborators"*, CI on first-time PRs waits for you, and so does auto-merge.
3. **@claude** uses the [Claude GitHub app](https://github.com/apps/claude) (install it on this repository).
4. Optional: in Settings → Branches, protect `main` and require the `Lint · Typecheck · Test · Build` check. The bot respects branch protection; if you require approving reviews, only rule 1 (maintainer approval) can merge.

Try it: Actions → *GitBuddy Bot · Issue of the day* → Run workflow.

## Configuration

Everything tunable is in [`.github/bot/config.json`](../.github/bot/config.json):

- `autoMerge.enabled`: turn auto-merge off entirely (maintainer `/merge` still works).
- `autoMerge.botApproved.enabled`: set to `false` to merge only what a maintainer approved.
- `autoMerge.botApproved.maxChangedLines`, `minAgeHours`, `protectedPaths`.
- `thanks.message`: the thank-you message posted on merged contributor PRs (`thanks.enabled` to turn it off).
- `dailyIssue.everyNDays` (2 = every other day), `difficultyCycle`, `extraLabels` (added to every daily issue, e.g. `SWoC27`), `trailLabels` (SWoC difficulty label per difficulty: `Easy`, `Medium`, `Hard`).
- `assignment.maxOpenPerUser`, `reminderDays`, `unassignDays`.

## Safety

- PR events only fire a tiny `pull_request` workflow with no secrets (`bot-pr-trigger.yml`). The real work runs from `main` through `workflow_run`, finds the PR by its commit through the API, and **never runs PR code**: the PR is only read as git objects.
- Claude has read-only tools in the review, triage and issue jobs: no GitHub token, no network, no shell beyond `git show/diff/log`. It writes a JSON file; a script validates it (existing labels only, inline comments only on changed files, no hidden HTML) and posts it.
- PR text, issues and code comments are treated as data. A PR that tries to instruct the reviewer gets "changes requested".
- Bot approval alone never merges risky areas (CI config, server code, database, dependencies) or large PRs.
- The bot never closes issues on its own; it only labels duplicates and asks for details.

## Development

The scripts are plain CommonJS for `actions/github-script`. Unit tests: `npm run test:bot` (also part of `npm run check` and CI).

# Social Winter of Code (SWoC) Season 7

GitBuddy is a selected project in **[Social Winter of Code](https://www.swoc.in/) Season 7** (winter 2026–27, `#SWoC27`). This page explains how to take part here. SWoC runs the registration, leaderboard and certificates; questions about those go to the SWoC team on their [Discord](https://discord.gg/eHkSQYnamb).

New to the project? Read [CONTRIBUTING.md](../CONTRIBUTING.md) too: it covers running the app, conventions and pull requests.

## Key dates

From [swoc.in](https://www.swoc.in/):

| Date | What happens |
|---|---|
| 31 Dec 2026 | Registrations close |
| 1 Jan 2027 | Coding period starts |
| 5 Jan 2027 | SWoC leaderboard opens |
| 30 Mar 2027 | Coding period ends |

**Only pull requests merged between 1 January and 30 March 2027 count.** You can start reading the code and asking questions now.

## Points

SWoC scores every merged pull request by the difficulty of its issue (from swoc.in):

| Label here | SWoC trail | Points |
|---|---|---|
| `Easy` | Base Camp: for absolute beginners | +20 |
| `Medium` | The Ascent: for the steady climber | +30 |
| `Hard` | Summit Push: for seasoned contributors | +40 |

Two merged pull requests during the coding period earn the SWoC certificate.

## Labels

| Label | Meaning |
|---|---|
| [`SWoC27`](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3ASWoC27) | Counts for SWoC Season 7 |
| `Easy`, `Medium`, `Hard` | SWoC difficulty (points above). Issues also keep our own `difficulty: …` label |
| `good first issue` | A good first contribution to GitBuddy |

SWoC hasn't published official label names for Season 7. If it does, we'll rename these labels and update this page.

## How to contribute

1. **Register** for SWoC at [swoc.in](https://www.swoc.in/) with your GitHub username. We don't handle registration.
2. **Pick an issue** with the [`SWoC27`](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3ASWoC27+no%3Aassignee) label and no assignee. Start with `Easy` if this is your first contribution here.
3. **Comment `/assign`.** [GitBuddy Bot](Bot.md) assigns the issue to you if it's free: first come, first served. You can hold at most **2** open issues at a time.
4. **Open a pull request within 7 days** (a draft is fine). If you need longer, say so on the issue. After 7 quiet days the bot reminds you, and after 10 it unassigns you so someone else can take it.
5. **Link the issue** in the pull request description with `Closes #123`. One issue per pull request.
6. **Make the checks pass**: `npm run check` locally runs lint, type checks, tests and the build, the same as CI.
7. **Respond to review.** A maintainer (and GitBuddy Bot) reviews the pull request. Once it's merged, SWoC counts it.

Please don't ask for labels on pull requests or open issues: maintainers add them. Want to suggest a new issue? Open a feature request first; if we agree, we'll label it.

## Fair play

- Don't comment on issues already assigned to someone else, and don't open pull requests for issues that aren't assigned to you.
- One pull request per issue. Pull requests that split one change into many tiny ones to collect points, copy another contributor's work, or change only whitespace and typos across unrelated files are closed without points.
- AI tools are fine, but you're responsible for every line: understand it, test it, and explain it in the pull request.
- Be kind and patient. Our [Code of Conduct](../CODE_OF_CONDUCT.md) applies everywhere in this project.

## Where to ask

- **About an issue or your pull request:** comment on it here.
- **About GitBuddy in general:** the [📌 Start here](https://github.com/Sandipxg/GitBuddy/issues/67) issue.
- **About SWoC itself** (registration, points, leaderboard, certificates): the SWoC [Discord](https://discord.gg/eHkSQYnamb).

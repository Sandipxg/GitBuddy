# Security policy

Thanks for helping keep GitBuddy and its users safe.

## Reporting a vulnerability

**Please don't report security problems in public issues, pull requests or discussions.**

Report them privately through GitHub instead:

1. Open the repository's **[Security](https://github.com/Sandipxg/GitBuddy/security)** tab.
2. Click **Report a vulnerability** ([direct link](https://github.com/Sandipxg/GitBuddy/security/advisories/new)).
3. Describe the problem. Only the maintainer can see the report.

A useful report includes:

- what is affected (a page, an API endpoint such as `/api/leaderboard`, sign-in, the README card…);
- steps to reproduce, or a small proof of concept;
- what an attacker could do with it;
- any idea you have for a fix.

You'll get a reply as soon as possible, usually within a few days. Once the problem is confirmed, we fix it, credit you in the advisory if you'd like, and publish the advisory after the fix is live. Please give us a reasonable chance to fix the issue before telling anyone else about it.

## Scope

In scope:

- the live site, [gitbuddy-project.vercel.app](https://gitbuddy-project.vercel.app), and the code in this repository;
- the server code: GitHub sign-in (`api/auth.ts`), the leaderboard and rank checks (`api/leaderboard.ts`, `src/server/`), and the README card (`api/card.ts`);
- the GitHub Actions workflows and the maintainer bot (`.github/`).

Out of scope:

- vulnerabilities in GitHub, Vercel, Neon or other third-party services (report those to them);
- denial-of-service through sheer traffic volume, and automated scanner output without a demonstrated impact;
- problems that need a compromised device or browser, or social engineering.

## Supported versions

Only the latest version on the `main` branch, which is what the live site runs, gets security fixes.

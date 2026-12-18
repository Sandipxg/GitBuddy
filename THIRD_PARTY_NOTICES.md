# Third-party notices

GitBuddy includes code adapted from the projects below. Each keeps its own licence.

## DevTrack

- Source: https://github.com/Priyanshu-byte-coder/devtrack
- Used in: `src/server/scoring.ts` (leaderboard score, tiers, XP and levels, ranking order, streaks, profile-README exclusion) and `src/server/githubStats.ts` (GitHub GraphQL contribution queries).
- Changes: kept only the all-time board; stats come from the signed-in user's own token; ranking runs over GitBuddy's own board.
- Licence: MIT

```
MIT License

Copyright (c) 2025 Priyanshu Doshi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

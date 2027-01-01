/**
 * Open-source programs, foundations and events that Repo Buddy can browse.
 *
 * None of these programs publish a browser-friendly API, so each one is
 * described as GitHub searches: the topics their repositories use, the labels
 * their issues use, or the GitHub organizations their projects live in.
 * Official sites are linked because they remain the source of truth (dates,
 * eligibility, the current list of participating organizations).
 */

import { Award, Cloud, Code2, Compass, Feather, Flame, Flower2, Globe, HeartHandshake, Snowflake, Sprout, Sun, type LucideIcon } from "lucide-react";

export interface ProgramLink {
  label: string;
  url: string;
}

export interface Program {
  id: string;
  name: string;
  short: string;
  icon: LucideIcon;
  /** CSS colour (token) for the card accent. */
  color: string;
  kind: "Program" | "Foundation" | "Event" | "Community";
  tagline: string;
  description: string;
  links: ProgramLink[];
  /** Repository search scope (topics / orgs), without activity qualifiers. */
  repoScope: string;
  /** Issue search scope (labels / orgs). Combined with open + unassigned. */
  issueScope: string;
  /** Organizations shown as chips; each opens its own organization view. */
  orgs?: { login: string; name?: string }[];
  orgsTitle?: string;
  /** True when `orgs` only lists past participants and must not claim current membership. */
  orgsArePast?: boolean;
  /** Extra caveat shown on the program page. */
  note?: string;
  /** Repo topics that mark membership (for "Part of" badges on repo reports). */
  topics?: RegExp;
  /**
   * Only list projects that have open good first issues. Used for topic-based
   * programs, where anyone can add the topic (awesome-lists, personal repos).
   */
  beginnerReposOnly?: boolean;
}

/** Labels most projects use for newcomer issues (GitHub search OR syntax). */
export const BEGINNER_LABELS = '"good first issue","good-first-issue","help wanted","beginner","first-timers-only","easy"';

const orgScope = (logins: string[]) => logins.map((l) => `org:${l}`).join(" ");

/** A selection of CNCF graduated and incubating projects' GitHub organizations. */
export const CNCF_ORGS = [
  { login: "kubernetes", name: "Kubernetes" },
  { login: "prometheus", name: "Prometheus" },
  { login: "envoyproxy", name: "Envoy" },
  { login: "open-telemetry", name: "OpenTelemetry" },
  { login: "argoproj", name: "Argo" },
  { login: "cilium", name: "Cilium" },
  { login: "istio", name: "Istio" },
  { login: "helm", name: "Helm" },
  { login: "jaegertracing", name: "Jaeger" },
  { login: "etcd-io", name: "etcd" },
  { login: "containerd", name: "containerd" },
  { login: "fluxcd", name: "Flux" },
  { login: "linkerd", name: "Linkerd" },
  { login: "open-policy-agent", name: "Open Policy Agent" },
  { login: "kedacore", name: "KEDA" },
  { login: "dapr", name: "Dapr" },
  { login: "falcosecurity", name: "Falco" },
  { login: "goharbor", name: "Harbor" },
];

/** Organizations that have mentored in past GSoC editions (check the official site for the current year). */
export const GSOC_PAST_ORGS = [
  { login: "sympy", name: "SymPy" },
  { login: "zulip", name: "Zulip" },
  { login: "fossasia", name: "FOSSASIA" },
  { login: "jenkinsci", name: "Jenkins" },
  { login: "CCExtractor", name: "CCExtractor" },
  { login: "wagtail", name: "Wagtail" },
  { login: "MDAnalysis", name: "MDAnalysis" },
  { login: "kiwix", name: "Kiwix" },
  { login: "OWASP", name: "OWASP" },
  { login: "sugarlabs", name: "Sugar Labs" },
  { login: "openmrs", name: "OpenMRS" },
  { login: "RocketChat", name: "Rocket.Chat" },
  { login: "Catrobat", name: "Catrobat" },
  { login: "processing", name: "Processing" },
];

export const PROGRAMS: Program[] = [
  {
    id: "swoc",
    name: "Social Winter of Code",
    short: "SWoC",
    icon: Snowflake,
    color: "var(--cyan)",
    kind: "Program",
    tagline: "A winter open-source program for beginners, with points for merged PRs.",
    description:
      "Season 7 runs through the winter of 2026–27: registrations close on 31 December 2026 and coding runs from 1 January to 30 March 2027. Selected projects label issues by difficulty, and merged pull requests earn points on the SWoC leaderboard. GitBuddy is one of the selected projects.",
    links: [
      { label: "Official site", url: "https://www.swoc.in/" },
      { label: "GitBuddy's SWoC issues", url: "https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3ASWoC27" },
      { label: "How to take part here", url: "https://github.com/Sandipxg/GitBuddy/blob/main/docs/SWOC.md" },
    ],
    repoScope: "topic:swoc,swoc27,swoc2026,social-winter-of-code",
    issueScope: 'label:SWoC27,swoc,swoc27,swoc2026,swoc-2026,"social winter of code"',
    note: "Register on swoc.in before you start, and comment on an issue to get it assigned. Points only count for issues assigned to you.",
    topics: /^(swoc|social-winter-of-code)/,
  },
  {
    id: "gsoc",
    name: "Google Summer of Code",
    short: "GSoC",
    icon: Sun,
    color: "var(--amber)",
    kind: "Program",
    tagline: "Paid, mentored summer projects with open-source organizations.",
    description:
      "Contributors work on a 12+ week project with mentors from a participating organization. Organizations are announced each spring; most expect a few merged contributions before you write a proposal.",
    links: [
      { label: "Official site", url: "https://summerofcode.withgoogle.com/" },
      { label: "Participating organizations", url: "https://summerofcode.withgoogle.com/programs" },
      { label: "Contributor guide", url: "https://google.github.io/gsocguides/student/" },
    ],
    repoScope: "topic:gsoc",
    issueScope: 'label:gsoc,"google summer of code",gsoc2026,gsoc2027',
    orgs: GSOC_PAST_ORGS,
    orgsTitle: "Organizations that mentored in past editions",
    orgsArePast: true,
    note: "The list of organizations changes every year. Check the official site for this year's participants.",
    topics: /^(gsoc|google-summer-of-code)/,
    beginnerReposOnly: true,
  },
  {
    id: "gssoc",
    name: "GirlScript Summer of Code",
    short: "GSSoC",
    icon: Flower2,
    color: "var(--pink)",
    kind: "Program",
    tagline: "A beginner-focused, three-month open-source program from GirlScript.",
    description:
      "Project admins list repositories and label issues for GSSoC participants, who earn points for merged pull requests. Ideal for a first contribution: issues are small and mentors are used to newcomers.",
    links: [
      { label: "Official site", url: "https://gssoc.girlscript.tech/" },
    ],
    repoScope: "topic:gssoc,gssoc26,gssoc2026",
    issueScope: "label:gssoc,gssoc26,gssoc2026,GSSoC26,GSSoC2026,gssoc-26,gssoc-ext,gssoc25,GSSoC25",
    note: "Issues usually need to be assigned by a project admin first. Comment on the issue and wait for assignment.",
    topics: /^gssoc/,
    beginnerReposOnly: true,
  },
  {
    id: "cncf",
    name: "Cloud Native Computing Foundation",
    short: "CNCF",
    icon: Cloud,
    color: "var(--blue)",
    kind: "Foundation",
    tagline: "Kubernetes, Prometheus, Envoy and the rest of the cloud-native ecosystem.",
    description:
      "CNCF hosts graduated and incubating projects with large, welcoming communities. Many take part in LFX Mentorship and GSoC. Good first issues here are a strong signal on a CV.",
    links: [
      { label: "Contribute to CNCF", url: "https://contribute.cncf.io/" },
      { label: "Landscape", url: "https://landscape.cncf.io/" },
      { label: "LFX Mentorship", url: "https://mentorship.lfx.linuxfoundation.org/" },
    ],
    repoScope: orgScope(CNCF_ORGS.map((o) => o.login)),
    issueScope: `label:${BEGINNER_LABELS} ${orgScope(CNCF_ORGS.map((o) => o.login))}`,
    orgs: CNCF_ORGS,
    orgsTitle: "Project organizations",
    note: "This covers a selection of graduated and incubating projects. The landscape lists all of them.",
    topics: /^cncf$/,
  },
  {
    id: "hacktoberfest",
    name: "Hacktoberfest",
    short: "Hacktoberfest",
    icon: Flame,
    color: "var(--orange)",
    kind: "Event",
    tagline: "A month-long celebration of open source every October.",
    description:
      "Participating repositories add the hacktoberfest topic. Merged pull requests to them during October count towards your goal. Outside October these repos are still a good list of contributor-friendly projects.",
    links: [{ label: "Official site", url: "https://hacktoberfest.com/" }],
    repoScope: "topic:hacktoberfest",
    issueScope: "label:hacktoberfest",
    topics: /^hacktoberfest/,
    beginnerReposOnly: true,
  },
  {
    id: "apache",
    name: "Apache Software Foundation",
    short: "Apache",
    icon: Feather,
    color: "var(--red)",
    kind: "Foundation",
    tagline: "Airflow, Kafka, Spark and hundreds of other community-led projects.",
    description:
      "Apache projects are run by their communities in the open. Many track work in JIRA rather than GitHub issues, so also check each project's 'How to contribute' page.",
    links: [
      { label: "Get involved", url: "https://community.apache.org/" },
      { label: "Newcomer guide", url: "https://community.apache.org/contributors/" },
    ],
    repoScope: "org:apache",
    issueScope: `label:${BEGINNER_LABELS},newbie org:apache`,
  },
  {
    id: "first-timers",
    name: "First-timers only",
    short: "First-timers",
    icon: Sprout,
    color: "var(--green)",
    kind: "Community",
    tagline: "Issues reserved for people who have never contributed before.",
    description:
      "Maintainers label very small, well-explained issues as first-timers-only and keep them for newcomers. It's the gentlest way to land your first pull request.",
    links: [
      { label: "firsttimersonly.com", url: "https://www.firsttimersonly.com/" },
      { label: "Up For Grabs", url: "https://up-for-grabs.net/" },
    ],
    repoScope: "topic:first-timers-only",
    issueScope: 'label:"first-timers-only","first timers only","first-timer"',
    topics: /^(first-timers|beginner-friendly)/,
    beginnerReposOnly: true,
  },
  {
    id: "mozilla",
    name: "Mozilla",
    short: "Mozilla",
    icon: Globe,
    color: "var(--orange)",
    kind: "Foundation",
    tagline: "Firefox tooling, web docs and privacy-focused open source.",
    description:
      "Mozilla's GitHub hosts tools like pdf.js, web-ext and the Firefox Profiler. Firefox itself uses Bugzilla, with 'good-first-bug' entries listed on codetribute.",
    links: [
      { label: "Codetribute", url: "https://codetribute.mozilla.org/" },
      { label: "Contribute", url: "https://www.mozilla.org/contribute/" },
    ],
    repoScope: "org:mozilla",
    issueScope: `label:${BEGINNER_LABELS} org:mozilla`,
  },
  {
    id: "python",
    name: "Python",
    short: "Python",
    icon: Code2,
    color: "var(--blue)",
    kind: "Foundation",
    tagline: "CPython, pip and the Python packaging toolchain.",
    description:
      "CPython and the packaging tools (pip, setuptools, build) welcome first-time contributors. The devguide explains how to build CPython and get a change reviewed.",
    links: [
      { label: "Python devguide", url: "https://devguide.python.org/" },
      { label: "PSF", url: "https://www.python.org/psf/" },
    ],
    repoScope: "org:python org:pypa",
    issueScope: `label:${BEGINNER_LABELS},"easy" org:python org:pypa`,
  },
  {
    id: "lfx-mentorship",
    name: "LFX Mentorship",
    short: "LFX",
    icon: Compass,
    color: "var(--teal)",
    kind: "Program",
    tagline: "Paid, mentored open-source terms hosted by the Linux Foundation.",
    description:
      "Mentees work with maintainers from Linux Foundation and CNCF projects across Spring, Summer and Fall terms. Strong applications usually start with a few merged pull requests beforehand.",
    links: [
      { label: "Official portal", url: "https://mentorship.lfx.linuxfoundation.org/" },
      { label: "Mentee guide", url: "https://docs.linuxfoundation.org/lfx/mentorship/mentee-guide" },
    ],
    repoScope: "topic:lfx-mentorship",
    issueScope: 'label:lfx-mentorship,"lfx mentorship",lfx',
    note: "Terms run three times a year (Spring, Summer and Fall). Check the official portal for current projects and application dates.",
    topics: /^lfx-mentorship/,
  },
  {
    id: "outreachy",
    name: "Outreachy",
    short: "Outreachy",
    icon: HeartHandshake,
    color: "var(--purple)",
    kind: "Program",
    tagline: "Paid remote open-source internships for underrepresented people in tech.",
    description:
      "Outreachy runs twice-yearly three-month internships with open-source and open-science communities. Applicants make initial contributions during the application period before submitting a final application.",
    links: [
      { label: "Official site", url: "https://www.outreachy.org/" },
      { label: "Applicant guide", url: "https://www.outreachy.org/docs/applicant/" },
    ],
    repoScope: "topic:outreachy",
    issueScope: 'label:outreachy,"outreachy-2025","outreachy-2026","outreachy-2027"',
    note: "Participating communities change each round (May and December). Check the official site for eligibility and current projects.",
    topics: /^outreachy/,
  },
  {
    id: "mlh-fellowship",
    name: "MLH Fellowship",
    short: "MLH",
    icon: Award,
    color: "var(--cyan)",
    kind: "Program",
    tagline: "A 12-week remote internship alternative contributing to real open-source projects.",
    description:
      "Fellows collaborate in small pods with mentors on partner open-source repositories across Open Source, Software Engineering and Site Reliability tracks.",
    links: [
      { label: "Official site", url: "https://fellowship.mlh.io/" },
      { label: "Open Source track", url: "https://fellowship.mlh.io/programs/open-source" },
    ],
    repoScope: "org:MLH-Fellowship",
    issueScope: 'label:mlh-fellowship,"mlh fellowship",mlh',
    note: "Partner repositories vary by batch. Check the official site for upcoming cohorts and application deadlines.",
    topics: /^mlh-fellowship/,
  },
  {
    id: "season-of-kde",
    name: "Season of KDE",
    short: "SoK",
    icon: Snowflake,
    color: "var(--cyan)",
    kind: "Program",
    tagline: "Mentored contributions to KDE projects in the KDE community.",
    description:
      "Season of KDE connects contributors with mentors to work on open-source projects and improve KDE software.",
    links: [
      { label: "Official site", url: "https://season.kde.org/" },
      { label: "Community", url: "https://community.kde.org/SoK" },
    ],
    repoScope: "org:KDE",
    issueScope: `label:${BEGINNER_LABELS} org:KDE`,
    note: "Some KDE projects track work through KDE's own GitLab or Bugzilla, so not every project or issue appears in GitHub searches.",
  },
];

export function findProgram(id: string | null | undefined): Program | undefined {
  return PROGRAMS.find((p) => p.id === id);
}

const DAY = 24 * 3600 * 1000;
const sinceDate = (days: number, now: number) => new Date(now - days * DAY).toISOString().slice(0, 10);

/** Search scope for one or more GitHub organizations entered by the user. */
export function orgProgramScope(login: string): { repoScope: string; issueScope: string } {
  return { repoScope: `org:${login}`, issueScope: `label:${BEGINNER_LABELS} org:${login}` };
}

/**
 * Repository search for a program: active, not archived, sorted by stars by the
 * caller. With `beginnerOnly`, only repositories with open good first issues.
 */
export function programRepoQuery(scope: string, now = Date.now(), activeWithinDays = 180, beginnerOnly = false): string {
  return `${scope} archived:false pushed:>=${sinceDate(activeWithinDays, now)}${beginnerOnly ? " good-first-issues:>=1" : ""}`;
}

/**
 * Open, unassigned issues for a program that someone touched in the last six
 * months. Older ones are usually abandoned, and they crowded out live issues.
 */
export function programIssueQuery(scope: string, now = Date.now(), activeWithinDays = 180): string {
  return `is:issue is:open no:assignee archived:false updated:>=${sinceDate(activeWithinDays, now)} ${scope}`;
}

/** Programs a repository visibly belongs to (by topic or owner organization). */
export function programsForRepo(fullName: string, topics: string[]): Program[] {
  const owner = fullName.split("/")[0].toLowerCase();
  return PROGRAMS.filter((p) => {
    if (p.topics && topics.some((t) => p.topics!.test(t))) return true;
    if (p.orgsArePast) return false;
    if (p.orgs?.some((o) => o.login.toLowerCase() === owner)) return true;
    const scopeOrgs = [...p.repoScope.matchAll(/org:([\w.-]+)/g)].map((m) => m[1].toLowerCase());
    return scopeOrgs.includes(owner);
  });
}

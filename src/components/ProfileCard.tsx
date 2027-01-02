import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Activity, BookMarked, Check, Copy, LayoutGrid } from "lucide-react";
import { motion } from "motion/react";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useExportableAvatarSrc } from "../hooks/useExportableAvatarSrc";
import { usePdfCapture } from "../stores/pdfCapture";
import type { AnalyzeTab } from "../lib/router";
import ScoreBadge from "./ScoreBadge";
import AnimatedValue from "./AnimatedValue";
import LanguageChart from "./LanguageChart";
import TimelineChart from "./TimelineChart";
import RepoAuditPanel from "./RepoAuditPanel";
import RepoList from "./RepoList";
import Skeleton from "./Skeleton";
import ActivityFeed from "./ActivityFeed";
import CollaborationPanel from "./CollaborationPanel";
import ContributionGraph from "./ContributionGraph";
import ErrorState from "./ErrorState";
import Highlights from "./Highlights";
import {
  accountAgeYears,
  computeTotals,
  getPersona,
  getTier,
  lastActivity,
  recentlyActiveRepos,
  scoreBreakdown,
} from "../lib/analytics";
import { RelativeTime } from "./RelativeTime";
import { formatDate, formatNumber, formatSizeKb } from "../lib/format";
import { TIER_COLORS } from "../lib/tierColors";

const PROFILE_TABS = [
  { id: "overview" as const, label: "Overview", Icon: LayoutGrid },
  { id: "repos" as const, label: "Repositories", Icon: BookMarked },
  { id: "activity" as const, label: "Activity", Icon: Activity },
];

interface Props {
  username: string;
  activeTab?: AnalyzeTab;
  onTabChange?: (tab: AnalyzeTab) => void;
  onExportReady?: (ready: boolean) => void;
}

export default function ProfileCard({
  username,
  activeTab = "overview",
  onTabChange,
  onExportReady,
}: Props) {
  const { data, isPending, error, refetch } = useGithubProfile(username);
  const capturing = usePdfCapture((s) => s.capturing);
  const tabRefs = useRef<Partial<Record<AnalyzeTab, HTMLButtonElement | null>>>({});
  const user = data?.user;
  const repos = useMemo(() => data?.repos ?? [], [data]);
  const { src: avatarSrc, exportReady: avatarExportReady } = useExportableAvatarSrc(user?.avatar_url ?? "");

  const [copiedLogin, setCopiedLogin] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onExportReady?.(!!username && !!user && !error && avatarExportReady);
  }, [username, user, error, onExportReady, avatarExportReady]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copied = !!user && copiedLogin === user.login;

  const handleCopyUsername = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.login);
      setCopiedLogin(user.login);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedLogin(null), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const derived = useMemo(() => {
    if (!user) return null;
    const totals = computeTotals(repos);
    const breakdown = scoreBreakdown(user, repos);
    return {
      totals,
      breakdown,
      persona: getPersona(repos),
      tier: getTier(breakdown.total),
      lastActive: lastActivity(repos),
      activeRecently: recentlyActiveRepos(repos, 90),
    };
  }, [user, repos]);

  if (isPending) {
    return (
      <div className="profile-card skeleton-container" aria-busy="true" aria-label="Loading profile">
        <Skeleton width="140px" height="140px" style={{ borderRadius: "36px" }} />
        <div className="profile-info">
          <Skeleton width="40%" height="2rem" />
          <Skeleton width="60%" height="1rem" style={{ marginTop: "1rem" }} />
          <div className="stats-inline" style={{ marginTop: "2rem" }}>
            <Skeleton width="100px" height="1.5rem" />
            <Skeleton width="100px" height="1.5rem" />
          </div>
        </div>
      </div>
    );
  }

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!user || !derived) return null;

  const { totals, breakdown, persona, tier, lastActive, activeRecently } = derived;
  const tierColor = TIER_COLORS[tier.id];

  const profileMeta = [
    user.location ? `📍 ${user.location}` : null,
    user.company ? `💼 ${user.company}` : null,
    user.blog ? `🔗 ${user.blog.replace(/^https?:\/\//, "")}` : null,
    user.twitter_username ? `𝕏 @${user.twitter_username}` : null,
  ].filter((x): x is string => !!x);

  const years = accountAgeYears(user.created_at);

  const stats = [
    { label: "Followers", value: formatNumber(user.followers) },
    { label: "Repositories", value: formatNumber(user.public_repos) },
    { label: "Total Stars", value: formatNumber(totals.stars) },
    { label: "Total Forks", value: formatNumber(totals.forks) },
    { label: "Following", value: formatNumber(user.following) },
    { label: "Open issues + PRs", value: formatNumber(totals.openIssuesAndPulls) },
    { label: "Codebase Size", value: formatSizeKb(totals.sizeKb) },
    { label: "Active (90 days)", value: `${activeRecently} repo${activeRecently === 1 ? "" : "s"}` },
  ];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % PROFILE_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + PROFILE_TABS.length) % PROFILE_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = PROFILE_TABS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = PROFILE_TABS[nextIndex].id;
    onTabChange?.(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <motion.div
      className="analysis-profile"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="analysis-tab-bar" role="tablist" aria-label="Profile analysis sections" data-pdf-hide>
        {PROFILE_TABS.map(({ id, label, Icon }, index) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`profile-tab-${id}`}
              aria-selected={isSelected}
              aria-controls={`profile-panel-${id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`analysis-tab${isSelected ? " is-active" : ""}`}
              onClick={() => onTabChange?.(id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              <Icon size={16} strokeWidth={2} aria-hidden />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="profile-panel-overview"
        aria-labelledby="profile-tab-overview"
        tabIndex={0}
        hidden={!capturing && activeTab !== "overview"}
        className="analysis-tab-panel"
      >
        <div className="profile-card">
          <div className="profile-hero-row">
            <img
              className="profile-avatar"
              src={avatarSrc}
              alt={`${user.login}'s avatar`}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              {...(/^https?:\/\//.test(avatarSrc) ? { crossOrigin: "anonymous" as const } : {})}
            />

            <div className="profile-info">
              <span className="profile-kicker">
                Joined {formatDate(user.created_at, { month: "long", year: "numeric" })} · {years} year
                {years === 1 ? "" : "s"} on GitHub
                {lastActive && <> · last push <RelativeTime date={lastActive} /></>}
              </span>
              <h2>{user.name || user.login}</h2>
              <div className="profile-handle-row">
                <a href={user.html_url} target="_blank" rel="noreferrer" className="profile-handle">
                  @{user.login}
                </a>
                <button
                  type="button"
                  className={`profile-copy-btn${copied ? " is-copied" : ""}`}
                  onClick={() => void handleCopyUsername()}
                  aria-label="Copy username"
                  title={copied ? "Copied" : "Copy username"}
                  data-pdf-hide
                >
                  {copied ? <Check size={14} strokeWidth={2} aria-hidden /> : <Copy size={14} strokeWidth={2} aria-hidden />}
                </button>
              </div>
              <p className="profile-bio">{user.bio || "No bio available"}</p>

              <div className="profile-badges-row">
                <span className="badge badge--persona">{persona}</span>
                <span className="badge badge--tier" style={{ borderColor: tierColor, color: tierColor }}>
                  {tier.name}
                </span>
                {user.hireable && <span className="badge badge--hireable">Open to work</span>}
              </div>

              {profileMeta.length > 0 && (
                <div className="profile-meta">
                  {profileMeta.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              )}
            </div>

            <div className="profile-score-column">
              <ScoreBadge score={breakdown.total} />
            </div>
          </div>

          <div className="analysis-stat-grid">
            {stats.map((s) => (
              <div key={s.label} className="analysis-stat">
                <span>{s.label}</span>
                <strong>
                  <AnimatedValue value={s.value} />
                </strong>
              </div>
            ))}
          </div>

          <div className="score-breakdown" aria-label="How the developer score is calculated">
            {breakdown.parts.map((p) => (
              <span key={p.key} className="score-breakdown__part">
                {p.label} <strong>{formatNumber(p.raw)}</strong>
                {p.weight !== 1 && <em> ×{p.weight}</em>} = {formatNumber(p.points)}
              </span>
            ))}
          </div>

          {data.reposTruncated && (
            <p className="profile-note">
              Showing the {formatNumber(repos.length)} most recently updated repositories out of{" "}
              {formatNumber(user.public_repos)}.
            </p>
          )}
        </div>

        <div className="analysis-insights">
          <Highlights profile={data} />
          <div className="card-vignette analysis-chart-panel analysis-span-2">
            <LanguageChart repos={repos} />
          </div>
        </div>
      </div>

      <div
        role="tabpanel"
        id="profile-panel-repos"
        aria-labelledby="profile-tab-repos"
        tabIndex={0}
        hidden={!capturing && activeTab !== "repos"}
        className="analysis-tab-panel"
      >
        <div className="analysis-insights">
          <div className="card-vignette analysis-audit-panel">
            <RepoAuditPanel repos={repos} />
          </div>
          <div className="card-vignette analysis-repo-panel">
            <RepoList repos={repos} />
          </div>
        </div>
      </div>

      <div
        role="tabpanel"
        id="profile-panel-activity"
        aria-labelledby="profile-tab-activity"
        tabIndex={0}
        hidden={!capturing && activeTab !== "activity"}
        className="analysis-tab-panel"
      >
        <div className="analysis-insights">
          <ContributionGraph username={user.login} />
          {user.type !== "Organization" && <CollaborationPanel username={user.login} />}
          <ActivityFeed username={user.login} />
          <div className="card-vignette analysis-timeline-panel analysis-span-2">
            <TimelineChart repos={repos} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

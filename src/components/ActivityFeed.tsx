import { useMemo } from "react";
import {
  CircleDot,
  GitCommitHorizontal,
  GitFork,
  GitPullRequest,
  MessageSquare,
  PlusCircle,
  Star,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { useGithubEvents } from "../hooks/useGithubProfile";
import { groupEventsByDay, type ActivityKind } from "../lib/activity";
import { describeError } from "../lib/github";
import { RelativeTime } from "./RelativeTime";
import Skeleton from "./Skeleton";

const ICONS: Record<ActivityKind, LucideIcon> = {
  push: GitCommitHorizontal,
  pr: GitPullRequest,
  issue: CircleDot,
  release: Tag,
  star: Star,
  fork: GitFork,
  create: PlusCircle,
  comment: MessageSquare,
};

/** Compact timeline of a user's recent public GitHub events, grouped by day. */
export default function ActivityFeed({ username }: { username: string }) {
  const { data, isPending, error, refetch } = useGithubEvents(username);
  const days = useMemo(() => (data ? groupEventsByDay(data) : []), [data]);

  return (
    <section className="card-vignette analysis-activity-panel" aria-labelledby="activity-feed-title">
      <div className="panel-title-row">
        <h3 id="activity-feed-title">Recent activity</h3>
        <span className="activity-feed__meta">Latest public events</span>
      </div>

      {isPending ? (
        <div className="activity-skeleton" aria-busy="true" aria-label="Loading recent activity">
          <Skeleton height="2.25rem" style={{ borderRadius: "var(--radius-sm)" }} />
          <Skeleton height="2.25rem" style={{ borderRadius: "var(--radius-sm)" }} />
          <Skeleton height="2.25rem" style={{ borderRadius: "var(--radius-sm)" }} />
        </div>
      ) : error ? (
        <div className="activity-error">
          <p>{describeError(error)}</p>
          <button type="button" className="repo-page-btn" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      ) : days.length === 0 ? (
        <p className="empty-panel-message">No recent public activity in the last 90 days.</p>
      ) : (
        <div className="activity-days">
          {days.map((day) => (
            <div key={day.date} className="activity-day">
              <h4 className="activity-day__date">{day.label}</h4>
              <ul className="activity-list">
                {day.items.map((item) => {
                  const Icon = ICONS[item.kind];
                  return (
                    <li key={item.id} className="activity-item">
                      <span className="activity-item__icon" aria-hidden>
                        <Icon size={15} strokeWidth={2} />
                      </span>
                      <div className="activity-item__body">
                        <a href={item.url} target="_blank" rel="noreferrer" className="activity-item__summary">
                          {item.summary}
                        </a>
                        {item.detail && <p className="activity-item__detail">{item.detail}</p>}
                      </div>
                      <span className="activity-item__time">
                        <RelativeTime date={item.createdAt} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

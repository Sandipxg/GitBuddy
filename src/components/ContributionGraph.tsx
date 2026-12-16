import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PROFILE_STALE_TIME } from "../lib/queryClient";
import Skeleton from "./Skeleton";

export interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

interface ContributionResponse {
  total?: {
    lastYear?: number;
  };
  contributions?: ContributionDay[];
}

interface ContributionData {
  contributions: ContributionDay[];
  total: number;
}

class ContributionNotFoundError extends Error {
  constructor() {
    super("Contribution user not found");
  }
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const DAY_LABELS = [
  { row: 1, label: "Mon" },
  { row: 3, label: "Wed" },
  { row: 5, label: "Fri" },
];

const CELL_SIZE = 11;
const CELL_GAP = 3;
const STEP = CELL_SIZE + CELL_GAP;
const LEFT_PAD = 30;
const TOP_PAD = 20;

function formatContributionDate(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

// eslint-disable-next-line react-refresh/only-export-components
export function buildCalendarGrid(contributions: ContributionDay[]) {
  if (!contributions.length) {
    return {
      weeks: [] as Array<Array<ContributionDay | null>>,
      monthLabels: [] as Array<{ col: number; label: string }>,
    };
  }

  const firstDayOfWeek = new Date(`${contributions[0].date}T00:00:00Z`).getUTCDay();
  const padded: Array<ContributionDay | null> = Array<ContributionDay | null>(firstDayOfWeek)
    .fill(null)
    .concat(contributions);
  const weeks: Array<Array<ContributionDay | null>> = [];

  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7));
  }

  const monthLabels: Array<{ col: number; label: string }> = [];
  let prevMonth = -1;

  weeks.forEach((week, colIndex) => {
    const firstValidDay = week.find((day): day is ContributionDay => day !== null);
    if (!firstValidDay) return;

    const month = new Date(`${firstValidDay.date}T00:00:00Z`).getUTCMonth();
    if (month !== prevMonth) {
      if (
        monthLabels.length > 0 &&
        colIndex - monthLabels[monthLabels.length - 1].col < 3
      ) {
        monthLabels[monthLabels.length - 1] = {
          col: colIndex,
          label: MONTHS[month],
        };
      } else {
        monthLabels.push({ col: colIndex, label: MONTHS[month] });
      }
      prevMonth = month;
    }
  });

  return { weeks, monthLabels };
}

async function fetchContributions(username: string, signal?: AbortSignal): Promise<ContributionData> {
  const res = await fetch(
    `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
    { signal }
  );
  if (res.status === 404) {
    throw new ContributionNotFoundError();
  }
  if (!res.ok) {
    throw new Error("Failed to load contributions");
  }

  const json = (await res.json()) as ContributionResponse;
  if (!Array.isArray(json?.contributions)) {
    throw new Error("Invalid contribution data");
  }

  const total =
    typeof json.total?.lastYear === "number"
      ? json.total.lastYear
      : json.contributions.reduce((sum, item) => sum + (item.count || 0), 0);

  return { contributions: json.contributions, total };
}

export default function ContributionGraph({ username }: { username: string }) {
  const [fallbackFailedFor, setFallbackFailedFor] = useState("");

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["contributions", username.toLowerCase()],
    queryFn: ({ signal }) => fetchContributions(username, signal),
    enabled: username.length > 0,
    staleTime: PROFILE_STALE_TIME,
    retry: (failureCount, err) => !(err instanceof ContributionNotFoundError) && failureCount < 1,
  });

  const { weeks, monthLabels } = useMemo(
    () => buildCalendarGrid(data?.contributions ?? []),
    [data]
  );

  if (!username) return null;

  const isNotFound = error instanceof ContributionNotFoundError;
  const fallbackImgFailed = fallbackFailedFor === username;
  const svgWidth = LEFT_PAD + Math.max(weeks.length, 1) * STEP;
  const svgHeight = TOP_PAD + 7 * STEP;

  return (
    <div className="card-vignette contribution-graph-card">
      <div className="panel-title-row">
        <h3>GitHub Activity Calendar</h3>
        {!isPending && !isError && data && (
          <span className="contribution-total">
            {data.total.toLocaleString()} contributions in the last year
          </span>
        )}
      </div>

      {isPending ? (
        <Skeleton width="100%" height="128px" />
      ) : isNotFound ? (
        <p className="empty-panel-message">No contribution activity found.</p>
      ) : isError ? (
        fallbackImgFailed ? (
          <p className="empty-panel-message">
            Contribution activity is unavailable right now.
          </p>
        ) : (
          <div className="contribution-graph-wrapper">
            <img
              src={`https://ghchart.rshah.org/7c3aed/${encodeURIComponent(username)}`}
              alt={`${username}'s GitHub contribution calendar`}
              className="contribution-graph-img"
              onError={() => setFallbackFailedFor(username)}
            />
          </div>
        )
      ) : weeks.length === 0 ? (
        <p className="empty-panel-message">No contribution activity found.</p>
      ) : (
        <>
          <div className="contribution-graph-wrapper">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="contribution-graph-svg"
              role="img"
              aria-label={`${username}'s GitHub contribution calendar`}
            >
              {monthLabels.map(({ col, label }) => (
                <text
                  key={`${col}-${label}`}
                  x={LEFT_PAD + col * STEP}
                  y={12}
                  className="contribution-axis-label"
                >
                  {label}
                </text>
              ))}

              {DAY_LABELS.map(({ row, label }) => (
                <text
                  key={label}
                  x={0}
                  y={TOP_PAD + row * STEP + 9}
                  className="contribution-axis-label"
                >
                  {label}
                </text>
              ))}

              {weeks.map((week, colIndex) =>
                week.map((day, rowIndex) => {
                  if (!day) return null;
                  const level = Math.min(4, Math.max(0, Number(day.level) || 0));
                  const count = day.count || 0;
                  return (
                    <rect
                      key={day.date}
                      x={LEFT_PAD + colIndex * STEP}
                      y={TOP_PAD + rowIndex * STEP}
                      width={CELL_SIZE}
                      height={CELL_SIZE}
                      rx={2}
                      ry={2}
                      className={`contribution-cell contribution-cell--${level}`}
                    >
                      <title>
                        {`${count} contribution${count === 1 ? "" : "s"} on ${formatContributionDate(day.date)}`}
                      </title>
                    </rect>
                  );
                })
              )}
            </svg>
          </div>

          <div className="contribution-legend" aria-hidden="true">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={`contribution-legend-box contribution-cell--${level}`}
              />
            ))}
            <span>More</span>
          </div>
        </>
      )}
    </div>
  );
}

import { formatRelative } from "../lib/format";

interface RelativeTimeProps {
  date: string | number | Date | null | undefined;
}

export function RelativeTime({ date }: RelativeTimeProps) {
  if (date === null || date === undefined || date === "") {
    return <time>Unknown</time>;
  }

  const timestamp = new Date(date);

  if (Number.isNaN(timestamp.getTime())) {
    return <time>Unknown</time>;
  }

  return (
    <time dateTime={timestamp.toISOString()} title={timestamp.toLocaleString()}>
      {formatRelative(timestamp)}
    </time>
  );
}

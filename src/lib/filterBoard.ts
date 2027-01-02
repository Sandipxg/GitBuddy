export function filterBoard<T extends { login: string; name: string | null }>(entries: T[], input: string): T[] {
  const query = input.trim().toLowerCase();
  if (!query) return entries;
  const handle = query.startsWith("@");
  const term = handle ? query.slice(1) : query;
  return entries.filter((entry) =>
    entry.login.toLowerCase().includes(term) || (!handle && entry.name?.toLowerCase().includes(term))
  );
}

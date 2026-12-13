export type Scope = {
  tags: string[];
  text?: string;
  start?: string;
  end?: string;
  images?: boolean;
};

export function reviewIds(
  rows: { id: string; createdAt: string }[],
  zone: string,
  now = new Date(),
) {
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: zone });
  const today = date.format(now);
  const anniversaries: string[] = [];
  const others: { id: string; score: number }[] = [];
  for (const row of rows) {
    const day = date.format(new Date(row.createdAt));
    if (day >= today) continue;
    if (day.slice(5) === today.slice(5)) anniversaries.push(row.id);
    else {
      // Daily seed keeps the agreed five picks stable across devices and reloads.
      let score = 2166136261;
      for (const ch of today + row.id)
        score = Math.imul(score ^ ch.charCodeAt(0), 16777619);
      score = Math.imul(score ^ (score >>> 16), 0x45d9f3b);
      others.push({ id: row.id, score });
    }
  }
  return {
    anniversaries,
    random: others
      .sort((a, b) => a.score - b.score)
      .slice(0, 5)
      .map((r) => r.id),
  };
}

import type { OutlawRank } from "./types";
export const ranks: { key: OutlawRank; en: string; ar: string; min: number }[] =
  [
    { key: "prospect", en: "Prospect", ar: "مبتدئ", min: 0 },
    { key: "outlaw", en: "Outlaw", ar: "خارج عن القانون", min: 1500 },
    { key: "desperado", en: "Desperado", ar: "ديسبيرادو", min: 5000 },
    { key: "legend", en: "Legend", ar: "أسطورة", min: 12000 },
  ];
export function getOutlawRank(total: number) {
  const i = ranks.filter((r) => total >= r.min).length - 1;
  const rank = ranks[i],
    next = ranks[i + 1];
  return {
    ...rank,
    next,
    progress: next ? (100 * (total - rank.min)) / (next.min - rank.min) : 100,
  };
}

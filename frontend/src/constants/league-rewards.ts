/** Награды бонусами «Спасибо» за место в личном рейтинге лиги по итогам сезона. */
export interface RewardTier {
  from: number;
  to: number;
  bonus: number;
}

export const LEAGUE_REWARD_TIERS: RewardTier[] = [
  { from: 1, to: 1, bonus: 2000 },
  { from: 2, to: 2, bonus: 1200 },
  { from: 3, to: 3, bonus: 800 },
  { from: 4, to: 10, bonus: 100 },
  { from: 11, to: 20, bonus: 70 },
  { from: 21, to: 50, bonus: 50 },
  { from: 51, to: 100, bonus: 30 },
  { from: 101, to: Infinity, bonus: 10 },
];

/** Сколько бонусов получит участник. Без очков награды нет. */
export function getLeagueReward(rank: number, points: number): number {
  if (points <= 0 || rank < 1) return 0;
  return LEAGUE_REWARD_TIERS.find(tier => rank >= tier.from && rank <= tier.to)?.bonus ?? 0;
}

export const formatReward = (bonus: number) => '+' + bonus.toLocaleString('ru-RU') + ' Спасибо';

export const LEAGUE_REWARD_DESCRIPTION =
  'По итогам сезона бонусы Спасибо получают все участники с очками: 1-е место — 2 000, 2-е — 1 200, 3-е — 800, 4–10 — по 100, 11–20 — по 70, 21–50 — по 50, 51–100 — по 30, остальные — по 10. Личный лимит призов лиги — 4 000 бонусов Спасибо в год.';

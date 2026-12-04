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
  { from: 4, to: 4, bonus: 600 },
  { from: 5, to: 5, bonus: 400 },
];

/** Сколько бонусов получит участник. Награды только у топ-5, без очков награды нет. */
export function getLeagueReward(rank: number, points: number): number {
  if (points <= 0 || rank < 1) return 0;
  return LEAGUE_REWARD_TIERS.find(tier => rank >= tier.from && rank <= tier.to)?.bonus ?? 0;
}

export const LEAGUE_REWARD_DESCRIPTION =
  'По итогам сезона бонусы Спасибо получают только первые 5 мест: 1-е место: 2 000, 2-е: 1 200, 3-е: 800, 4-е: 600, 5-е: 400. Личный лимит призов лиги: 4 000 бонусов Спасибо в год.';

const base = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8280').replace(/\/$/, '');
let token: string | null = null;
export function setApiToken(value: string | null) { token = value; }
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export type Method = 'smile' | 'card';
export type CashCategory =
  | 'coffee'
  | 'groceries'
  | 'pharmacy'
  | 'restaurant'
  | 'supermarket'
  | 'beauty'
  | 'fitness';
export type PaymentNotice = { id: string; title: string; body: string };
export type Payment = {
  id: string;
  shop: string;
  amount: number;
  method: Method;
  paidAt: string;
  pending: number;
  refunded?: boolean;
  refundedAmount?: number;
};

export interface Achievement {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  earned: boolean;
}

export interface Trial {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  bonus: number;
  done: boolean;
  claimed: boolean;
  couponShop: string;
  couponDiscount: string;
  couponCode: string;
  couponTerms: string;
  partnerKey: string;
}

export interface Coupon {
  id: string;
  code: string;
  shop: string;
  discount: string;
  terms: string;
  partnerKey: string;
  unlocked: boolean;
  sourceTitle: string;
}

export interface StreakReward {
  days: number;
  progress: number;
  bonus: number;
  done: boolean;
  claimed: boolean;
  multiplier: number;
  chancePercent: string;
}

export interface Reward {
  id: string;
  title: string;
  bonus: number;
  claimedAt: string;
  status?: 'credited' | 'frozen' | 'refunded';
}

export interface InboxNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface LuckyDrawItem {
  id: string;
  winnerAccountId: string;
  winnerName: string;
  paymentId: string;
  shop: string;
  checkAmount: number;
  prizeBonuses: number;
  status: string;
  createdAt: string;
}

export interface TrustSettings {
  noPinLimit: number;
  smilePaused: boolean;
  biometricsEnabled: boolean;
}

export interface Dashboard {
  smiles: number;
  total: number;
  percent: number;
  qualified: number;
  streak: number;
  multiplier: number;
  challengeClaimed: boolean;
  trials: Trial[];
  streakRewards: StreakReward[];
  rewards: Reward[];
  coupons: Coupon[];
  balance: number;
  history: Payment[];
  achievements: Achievement[];
  notification: PaymentNotice | null;
  inbox?: InboxNotification[];
  lastDraw?: LuckyDrawItem | null;
  pendingBonuses: number;
  trust: TrustSettings;
  isAdmin: boolean;
}

export interface Profile {
  id: string;
  name: string;
  initials: string;
  color: string;
  city: string;
  rank: number;
  points: number;
  isMe: boolean;
  isAccount: boolean;
  streak: number | null;
  smiles: number | null;
  expectedReward: number;
  expectedRewardLabel: string | null;
  multiplier: number | null;
  balance: number | null;
  isAdmin: boolean;
}

export type League = {
  members: Profile[];
  size: number;
  endsAt: string;
};

export interface CashPoint {
  id: string;
  title: string;
  address: string;
  category: CashCategory;
  coords: [number, number];
  verifiedToday: boolean;
  active: boolean;
}

export interface AdminOverview {
  totalUsers: number;
  totalPayments: number;
  smilePayments: number;
  smileSharePercent: number;
  activeStreaks: number;
  totalBonusBalance: number;
  totalPendingBonuses: number;
  cashpointsCount: number;
  config: Record<string, number>;
}

export interface AdminUserRow {
  id: string;
  login: string;
  name: string;
  balance: number;
  pendingBonuses: number;
  smilesTotal: number;
  paymentsTotal: number;
  streak: number;
  isAdmin: boolean;
  smilePaused: boolean;
  noPinLimit: number;
}

export interface AdminPaymentRow {
  accountId: string;
  userName: string;
  id: string;
  shop: string;
  amount: number;
  method: Method;
  paidAt: string;
  pending: number;
  refunded: boolean;
  refundedAmount: number;
}

export interface AnalyticsDailyPoint {
  day: string;
  label: string;
  smileCount: number;
  cardCount: number;
  sharePercent: number | null;
  volumeRub: number;
}

export interface AnalyticsFunnelStep {
  label: string;
  count: number;
  percent: number;
}

export interface AdminAnalytics {
  mau: number;
  totalUsers: number;
  simulatedUsersCount: number;
  retentionD7: number | null;
  retentionD30: number | null;
  smileSharePercent: number;
  engagementPercent: number;
  baselineActivePercent: number;
  gamifiedActivePercent: number;
  frozenBonusesTotal: number;
  creditedBonusesTotal: number;
  refundedCount: number;
  dailySeries: AnalyticsDailyPoint[];
  funnel: AnalyticsFunnelStep[];
}

export interface AdminSimulateCohortResult {
  simulatedUsers: number;
  paymentsCreated: number;
  drawsCreated: number;
  refundsCreated: number;
  message: string;
}

export interface AdminRollbackResult {
  removedUsers: number;
  message: string;
}

export type Account = Pick<Profile, 'id' | 'name' | 'initials' | 'color'> & { isAdmin?: boolean };
type Session = {
  token: string;
  account: Account;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  const response = await fetch(base + '/api/demo' + path, { ...init, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(typeof body?.detail === 'string' ? body.detail : 'Проверьте введённые данные', response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export const loadHome = () => request<Dashboard>('/home');
export const loadLeague = () => request<League>('/league');
export const loadProfile = (id: string) => request<Profile>('/profiles/' + encodeURIComponent(id));
export const claimTrial = (id: string) => request<Dashboard>('/trials/' + encodeURIComponent(id) + '/claim', { method: 'POST' });
export const claimStreak = (days: number) => request<Dashboard>('/streak/' + days + '/claim', { method: 'POST' });
export const updateTrust = (patch: { noPinLimit?: number; smilePaused?: boolean }) =>
  request<TrustSettings>('/trust', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
export const loadCashpoints = () => request<CashPoint[]>('/cashpoints');
export const markNotificationRead = (notifId: string) =>
  request<void>(`/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST' });

export const loadAccount = () => request<Account>('/auth/me');
export const closeSession = () => request<void>('/auth/logout', { method: 'POST' });
export function openSession(kind: 'login' | 'signup', login: string, password: string, name?: string) {
  return request<Session>('/auth/' + kind, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login, password, ...(name ? { name } : {}) }),
  });
}
export function submitPayment(operationId: string, method: Method) {
  return request<Dashboard>('/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operation_id: operationId, method }),
  });
}

// Admin API
export const loadAdminOverview = () => request<AdminOverview>('/admin/overview');
export const loadAdminUsers = () => request<AdminUserRow[]>('/admin/users');
export const adminAdjustBonus = (userId: string, deltaBonuses: number, reason: string) =>
  request<{ id: string; bonusAdjustment: number }>(`/admin/users/${encodeURIComponent(userId)}/bonus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deltaBonuses, reason }),
  });
export const adminSimulatePayment = (
  userId: string,
  payload: { method: Method; amountRub: number; shop: string; luckyWin: boolean; daysAgo: number }
) =>
  request<{ ok: boolean; operationId: string; pending: number; earnedPoints?: number }>(`/admin/users/${encodeURIComponent(userId)}/payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
export const adminToggleUserAdmin = (userId: string) =>
  request<{ id: string; isAdmin: boolean }>(`/admin/users/${encodeURIComponent(userId)}/toggle-admin`, {
    method: 'POST',
  });
export const adminNotifyUser = (userId: string, title: string, body: string) =>
  request<{ ok: boolean; id: string }>(`/admin/users/${encodeURIComponent(userId)}/notify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body }),
  });
export const loadAdminCashpoints = () => request<CashPoint[]>('/admin/cashpoints');
export const adminCreateCashpoint = (payload: {
  title: string; address: string; category: CashCategory; lon: number; lat: number; verifiedToday: boolean;
}) =>
  request<CashPoint>('/admin/cashpoints', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
export const adminUpdateCashpoint = (
  cpId: string,
  patch: Partial<{ title: string; address: string; category: CashCategory; verifiedToday: boolean; active: boolean }>
) =>
  request<CashPoint>(`/admin/cashpoints/${encodeURIComponent(cpId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
export const adminDeleteCashpoint = (cpId: string) =>
  request<void>(`/admin/cashpoints/${encodeURIComponent(cpId)}`, { method: 'DELETE' });
export const adminUpdateConfig = (patch: Record<string, number>) =>
  request<Record<string, number>>('/admin/config', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
export const adminResetDemo = () => request<{ ok: boolean }>('/admin/reset-demo', { method: 'POST' });
export const adminSimulateCohort = () =>
  request<AdminSimulateCohortResult>('/admin/simulate-cohort', { method: 'POST' });
export const adminRollbackSimulation = () =>
  request<AdminRollbackResult>('/admin/rollback-simulation', { method: 'POST' });
export const loadAdminPayments = () => request<AdminPaymentRow[]>('/admin/payments');
export const loadAdminDraws = () => request<LuckyDrawItem[]>('/admin/lucky-check/draws');
export const adminRunLuckyDraw = (userId?: string) =>
  request<LuckyDrawItem>('/admin/lucky-check/draw', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userId ? { userId } : {}),
  });
export const adminReleasePending = (accountId: string, paymentId: string) =>
  request<{ releasedBonuses: number }>(`/admin/payments/${encodeURIComponent(accountId)}/${encodeURIComponent(paymentId)}/release`, {
    method: 'POST',
  });
export const adminRefundPayment = (accountId: string, paymentId: string, refundRub?: number) =>
  request<{ ok: boolean; refundedAmount: number; isFullRefund: boolean; clawbackBonuses: number; remainingPending: number }>(
    `/admin/payments/${encodeURIComponent(accountId)}/${encodeURIComponent(paymentId)}/refund`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(refundRub ? { refundRub } : {}),
    }
  );
export const loadAdminAnalytics = () => request<AdminAnalytics>('/admin/analytics');

export const rubles = (amount: number) => (amount / 100).toLocaleString('ru-RU') + ' ₽';
export function dayCount(days: number) {
  const tens = days % 100;
  const ones = days % 10;
  const word = tens > 10 && tens < 15 ? 'дней' : ones === 1 ? 'день' : ones > 1 && ones < 5 ? 'дня' : 'дней';
  return days + ' ' + word;
}
export const paymentDate = (time: string) => new Date(time).toLocaleDateString('ru-RU');

export function formatPending(hundredths: number): string {
  const frac = Math.abs(hundredths) % 100;
  if (frac === 0) return Math.floor(Math.abs(hundredths) / 100).toLocaleString('ru-RU');
  return (Math.abs(hundredths) / 100).toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function demoId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const value = Math.floor(Math.random() * 16);
    return (c === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

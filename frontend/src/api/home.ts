const base = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8280').replace(/\/$/, '');
let token: string | null = null;
export function setApiToken(value: string | null) { token = value; }
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export type Method = 'smile' | 'card';
export type CashCategory = 'coffee' | 'groceries' | 'pharmacy';
export type PaymentNotice = { id: string; title: string; body: string };
export type Payment = {
  id: string; shop: string; amount: number; method: Method; paidAt: string; pending: number;
};

export interface StreakMilestone {
  days: number;
  label: string;
  rewardBonuses: number;
  rewardLabel: string;
  reached: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface Achievement {
  code: string;
  title: string;
  description: string;
  icon: string;
  progress: number;
  target: number;
  unlocked: boolean;
  claimed: boolean;
  rewardBonuses: number;
}

export interface BonusEntry {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  amount: number;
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
  shareMet: boolean;
  canClaim: boolean;
  challengeClaimed: boolean;
  history: Payment[];
  notification: PaymentNotice | null;
  bonusBalance: number;
  pendingBonuses: number;
  streakMilestones: StreakMilestone[];
  achievements: Achievement[];
  bonusLedger: BonusEntry[];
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
  bonusBalance: number | null;
  isAdmin: boolean;
}

export type League = {
  members: Profile[];
  size: number;
  endsAt: string;
  prizePool: number;
  topRewards: number[];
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
  bonusBalance: number;
  pendingBonuses: number;
  smilesTotal: number;
  paymentsTotal: number;
  streak: number;
  isAdmin: boolean;
  smilePaused: boolean;
  noPinLimit: number;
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
export const claimChallenge = () => request<Dashboard>('/challenge/claim', { method: 'POST' });
export const claimStreak = (days: number) => request<Dashboard>(`/streak/${days}/claim`, { method: 'POST' });
export const claimAchievement = (code: string) => request<Dashboard>(`/achievements/${encodeURIComponent(code)}/claim`, { method: 'POST' });
export const updateTrust = (patch: { noPinLimit?: number; smilePaused?: boolean }) =>
  request<TrustSettings>('/trust', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
export const loadCashpoints = () => request<CashPoint[]>('/cashpoints');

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
  request<{ id: string; bonusBalance: number }>(`/admin/users/${encodeURIComponent(userId)}/bonus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deltaBonuses, reason }),
  });
export const adminSimulatePayment = (
  userId: string,
  payload: { method: Method; amountRub: number; shop: string; luckyWin: boolean; daysAgo: number }
) =>
  request<{ ok: boolean; operationId: string; pending: number }>(`/admin/users/${encodeURIComponent(userId)}/payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
export const adminToggleUserAdmin = (userId: string) =>
  request<{ id: string; isAdmin: boolean }>(`/admin/users/${encodeURIComponent(userId)}/toggle-admin`, {
    method: 'POST',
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

export const rubles = (amount: number) => (amount / 100).toLocaleString('ru-RU') + ' ₽';
export const paymentDate = (time: string) => new Date(time).toLocaleDateString('ru-RU');

export function formatBonuses(hundredths: number): string {
  const whole = Math.floor(Math.abs(hundredths) / 100);
  const frac = Math.abs(hundredths) % 100;
  const sign = hundredths < 0 ? '−' : '';
  if (frac === 0) {
    return sign + whole.toLocaleString('ru-RU');
  }
  return sign + (Math.abs(hundredths) / 100).toLocaleString('ru-RU', {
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

const base = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8280').replace(/\/$/, '');
let token: string | null = null;
export function setApiToken(value: string | null) { token = value; }
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export type Method = 'smile' | 'card';
export type PaymentNotice = { id: string; title: string; body: string }; 
export type Payment = {
  id: string; shop: string; amount: number; method: Method; paidAt: string; pending: number;
};
export interface Achievement {
  id: string; title: string; description: string; progress: number; target: number; earned: boolean;
}
export interface Trial {
  id: string; title: string; description: string; progress: number; target: number;
  bonus: number; done: boolean; claimed: boolean;
}
export type StreakReward = { days: number; progress: number; bonus: number; done: boolean; claimed: boolean };
export type Reward = { id: string; title: string; bonus: number; claimedAt: string };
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
  balance: number;
  history: Payment[];
  achievements: Achievement[];
  notification: PaymentNotice | null;
}
export interface Profile {
  id: string; name: string; initials: string; color: string; city: string;
  rank: number; points: number; isMe: boolean; isAccount: boolean; streak: number | null; smiles: number | null;
}
export type League = { 
  members: Profile[]; 
  size: number; 
  endsAt: string 
};
export type Account = Pick<Profile, 'id' | 'name' | 'initials' | 'color'>;
type Session = { 
  token: string; 
  account: Account 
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
export const claimTrial = (id: string) => request<Dashboard>('/trials/' + id + '/claim', { method: 'POST' });
export const claimStreak = (days: number) => request<Dashboard>('/streak/' + days + '/claim', { method: 'POST' });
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

export const rubles = (amount: number) => (amount / 100).toLocaleString('ru-RU') + ' ₽';
export function dayCount(days: number) {
  const tens = days % 100, ones = days % 10;
  const word = tens > 10 && tens < 15 ? 'дней' : ones === 1 ? 'день' : ones > 1 && ones < 5 ? 'дня' : 'дней';
  return days + ' ' + word;
}
export const paymentDate = (time: string) => new Date(time).toLocaleDateString('ru-RU');

export function demoId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const value = Math.floor(Math.random() * 16);
    return (c === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

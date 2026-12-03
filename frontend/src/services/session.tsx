import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import {
  closeSession,
  loadAccount,
  loadHome,
  openSession,
  setApiToken,
  type Account,
  type Dashboard,
} from '../api/home';
import { clearToken, readToken, saveToken } from './session-storage';

export type TopBarStats = {
  bonusBalance: number;
  pendingBonuses: number;
  multiplier: number;
  streak: number;
  hasClaimableReward: boolean;
  isAdmin: boolean;
};

const DEFAULT_STATS: TopBarStats = {
  bonusBalance: 0,
  pendingBonuses: 0,
  multiplier: 1,
  streak: 0,
  hasClaimableReward: false,
  isAdmin: false,
};

type Session = {
  account: Account | null;
  ready: boolean;
  stats: TopBarStats;
  syncFromDashboard: (dashboard: Dashboard) => void;
  refreshStats: () => Promise<void>;
  enter: (kind: 'login' | 'signup', login: string, password: string, name?: string) => Promise<void>;
  leave: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);
  const [stats, setStats] = useState<TopBarStats>(DEFAULT_STATS);

  const syncFromDashboard = useCallback((d: Dashboard) => {
    const hasStreakClaim = d.streakMilestones?.some(m => m.canClaim) ?? false;
    const hasAchClaim = d.achievements?.some(a => a.unlocked && !a.claimed) ?? false;
    setStats({
      bonusBalance: d.bonusBalance ?? 0,
      pendingBonuses: d.pendingBonuses ?? 0,
      multiplier: d.multiplier ?? 1,
      streak: d.streak ?? 0,
      hasClaimableReward: d.canClaim || hasStreakClaim || hasAchClaim,
      isAdmin: !!d.isAdmin,
    });
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const d = await loadHome();
      syncFromDashboard(d);
    } catch {
      // Ignore transient refresh failure
    }
  }, [syncFromDashboard]);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const token = await readToken();
        if (token && active) {
          setApiToken(token);
          const person = await loadAccount();
          if (active) {
            setAccount(person);
            const home = await loadHome().catch(() => null);
            if (home && active) syncFromDashboard(home);
          }
        }
      } catch {
        if (active) setApiToken(null);
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, [syncFromDashboard]);

  async function enter(kind: 'login' | 'signup', login: string, password: string, name?: string) {
    const session = await openSession(kind, login, password, name);
    await saveToken(session.token).catch(() => undefined);
    setApiToken(session.token);
    setAccount(session.account);
    const home = await loadHome().catch(() => null);
    if (home) syncFromDashboard(home);
  }

  async function leave() {
    try { await closeSession(); } catch { /* Local sign-out remains available offline. */ }
    await clearToken().catch(() => undefined);
    setApiToken(null);
    setAccount(null);
    setStats(DEFAULT_STATS);
  }

  return (
    <SessionContext.Provider value={{ account, ready, stats, syncFromDashboard, refreshStats, enter, leave }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw Error('SessionProvider is missing');
  return value;
}

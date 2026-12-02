import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { closeSession, openSession, loadAccount, setApiToken, type Account } from '../api/home';
import { readToken, saveToken, clearToken } from './session-storage';

type Session = {
  account: Account | null;
  ready: boolean;
  enter: (kind: 'login' | 'signup', login: string, password: string, name?: string) => Promise<void>;
  leave: () => Promise<void>;
};
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const token = await readToken();
        if (token && active) {
          setApiToken(token);
          const person = await loadAccount();
          if (active) setAccount(person);
        }
      } 
      catch {
        if (active) setApiToken(null);
      } 
      finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  async function enter(kind: 'login' | 'signup', login: string, password: string, name?: string) {
    const session = await openSession(kind, login, password, name);
    await saveToken(session.token).catch(() => undefined);
    setApiToken(session.token);
    setAccount(session.account);
  }

  async function leave() {
    try { await closeSession(); } catch { /* Local sign-out remains available offline. */ }
    await clearToken().catch(() => undefined);
    setApiToken(null);
    setAccount(null);
  }

  return <SessionContext.Provider value={{ account, ready, enter, leave }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw Error('SessionProvider is missing');
  return value;
}

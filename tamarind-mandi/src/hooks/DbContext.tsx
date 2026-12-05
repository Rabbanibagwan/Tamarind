import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { SqlDatabase } from '../db/types';
import { getDatabase } from '../db/database';
import { todayBusinessDate } from '../utils/businessDate';

interface DbContextValue {
  db: SqlDatabase | null;
  ready: boolean;
  error: string | null;
  businessDate: string;
  setBusinessDate: (d: string) => void;
  refreshToken: number;
  bump: () => void;
}

const DbContext = createContext<DbContextValue | null>(null);

export function DbProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<SqlDatabase | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [businessDate, setBusinessDate] = useState(todayBusinessDate());
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const database = await getDatabase();
        if (!cancelled) {
          setDb(database);
          setReady(true);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const bump = useCallback(() => setRefreshToken((n) => n + 1), []);

  const value = useMemo(
    () => ({
      db,
      ready,
      error,
      businessDate,
      setBusinessDate,
      refreshToken,
      bump,
    }),
    [db, ready, error, businessDate, refreshToken, bump]
  );

  return <DbContext.Provider value={value}>{children}</DbContext.Provider>;
}

export function useDb(): DbContextValue {
  const ctx = useContext(DbContext);
  if (!ctx) throw new Error('useDb must be used within DbProvider');
  return ctx;
}

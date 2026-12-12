import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Profile } from './core/types';
import type { RedFlagMatch } from './core/redflags';
import type { Store } from './data/db';

export interface AppCtx {
  store: Store;
  profile: Profile;
  saveProfile: (p: Profile) => Promise<void>;
  toast: (msg: string) => void;
  raiseRedFlags: (m: RedFlagMatch[]) => void;
  /** Bumps whenever data changes so screens reload. */
  version: number;
  bump: () => void;
  resetApp: () => Promise<void>;
}

export const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('App context missing');
  return c;
}

export function newId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

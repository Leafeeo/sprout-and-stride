import { openDB, deleteDB, type DBSchema, type IDBPDatabase } from 'idb';
import { createDataKey, open, seal, type Sealed } from './crypto';
import type { DayKey } from '../core/dates';
import type { DailyMetric, LogRecord, MetricKind, MetricSource, Profile } from '../core/types';

export const DB_NAME = 'sprout-and-stride';
const DB_VERSION = 1;

/**
 * What is stored in plain form (needed to look records up): record ids, the day, the metric kind
 * and its source type. Everything else, including every value, note and answer, is encrypted.
 */
interface Schema extends DBSchema {
  meta: { key: string; value: unknown };
  metrics: { key: string; value: { id: string; day: DayKey; kind: MetricKind; source: MetricSource; sealed: Sealed }; indexes: { day: DayKey } };
  logs: { key: string; value: { id: string; day: DayKey; sealed: Sealed }; indexes: { day: DayKey } };
  /** Weight and body measurements live apart so no other feature ever reads them. */
  body: { key: string; value: { id: string; day: DayKey; sealed: Sealed } };
  profile: { key: string; value: Sealed };
}

export type BodyRecord = { id: string; day: DayKey; at: string; kg: number };

export class Store {
  private constructor(
    private db: IDBPDatabase<Schema>,
    private key: CryptoKey,
  ) {}

  static async open(name = DB_NAME): Promise<Store> {
    const db = await openDB<Schema>(name, DB_VERSION, {
      upgrade(d) {
        d.createObjectStore('meta');
        d.createObjectStore('metrics', { keyPath: 'id' }).createIndex('day', 'day');
        d.createObjectStore('logs', { keyPath: 'id' }).createIndex('day', 'day');
        d.createObjectStore('body', { keyPath: 'id' });
        d.createObjectStore('profile');
      },
    });
    let key = (await db.get('meta', 'dataKey')) as CryptoKey | undefined;
    if (!key) {
      key = await createDataKey();
      await db.put('meta', key, 'dataKey');
    }
    return new Store(db, key);
  }

  close() {
    this.db.close();
  }

  // ---- Profile ----
  async getProfile(): Promise<Profile> {
    const s = await this.db.get('profile', 'me');
    return s ? open<Profile>(this.key, s) : {};
  }
  async saveProfile(p: Profile): Promise<void> {
    await this.db.put('profile', await seal(this.key, p), 'me');
  }

  // ---- Metrics ----
  static metricId(m: Pick<DailyMetric, 'kind' | 'day' | 'source'>) {
    return `${m.kind}|${m.day}|${m.source}`;
  }
  /** Upserts: re-importing the same day and kind from the same source replaces it, never duplicates. */
  async saveMetrics(list: DailyMetric[]): Promise<void> {
    const sealed = await Promise.all(list.map(async (m) => ({ id: Store.metricId(m), day: m.day, kind: m.kind, source: m.source, sealed: await seal(this.key, m) })));
    const tx = this.db.transaction('metrics', 'readwrite');
    await Promise.all([...sealed.map((r) => tx.store.put(r)), tx.done]);
  }
  async metricsForDays(from: DayKey, to: DayKey): Promise<DailyMetric[]> {
    const rows = await this.db.getAllFromIndex('metrics', 'day', IDBKeyRange.bound(from, to));
    return Promise.all(rows.map((r) => open<DailyMetric>(this.key, r.sealed)));
  }
  async metricCount(): Promise<number> {
    return this.db.count('metrics');
  }

  // ---- Manual logs ----
  async addLog(r: LogRecord): Promise<void> {
    if (r.entry.type === 'weight') throw new Error('Weight is stored with addBody, apart from other logs.');
    await this.db.put('logs', { id: r.id, day: r.day, sealed: await seal(this.key, r) });
  }
  async deleteLog(id: string): Promise<void> {
    await this.db.delete('logs', id);
  }
  async logsForDays(from: DayKey, to: DayKey): Promise<LogRecord[]> {
    const rows = await this.db.getAllFromIndex('logs', 'day', IDBKeyRange.bound(from, to));
    const out = await Promise.all(rows.map((r) => open<LogRecord>(this.key, r.sealed)));
    return out.sort((a, b) => (a.at < b.at ? -1 : 1));
  }

  // ---- Body (optional, hidden) ----
  async addBody(r: BodyRecord): Promise<void> {
    await this.db.put('body', { id: r.id, day: r.day, sealed: await seal(this.key, r) });
  }
  async allBody(): Promise<BodyRecord[]> {
    const rows = await this.db.getAll('body');
    return Promise.all(rows.map((r) => open<BodyRecord>(this.key, r.sealed)));
  }
  async deleteBody(id: string): Promise<void> {
    await this.db.delete('body', id);
  }

  // ---- Meta (non-health settings) ----
  async getMeta<T>(k: string): Promise<T | undefined> {
    return (await this.db.get('meta', k)) as T | undefined;
  }
  async setMeta(k: string, v: unknown): Promise<void> {
    await this.db.put('meta', v, k);
  }

  // ---- Everything ----
  async dumpAll(): Promise<AllData> {
    const [profile, metricRows, logRows, bodyRows] = await Promise.all([
      this.getProfile(),
      this.db.getAll('metrics'),
      this.db.getAll('logs'),
      this.db.getAll('body'),
    ]);
    return {
      profile,
      metrics: await Promise.all(metricRows.map((r) => open<DailyMetric>(this.key, r.sealed))),
      logs: await Promise.all(logRows.map((r) => open<LogRecord>(this.key, r.sealed))),
      body: await Promise.all(bodyRows.map((r) => open<BodyRecord>(this.key, r.sealed))),
    };
  }

  /** Replaces all health data with the given data (used by restore). */
  async replaceAll(data: AllData): Promise<void> {
    const tx = this.db.transaction(['metrics', 'logs', 'body', 'profile'], 'readwrite');
    await Promise.all([tx.objectStore('metrics').clear(), tx.objectStore('logs').clear(), tx.objectStore('body').clear(), tx.objectStore('profile').clear()]);
    await tx.done;
    await this.saveProfile(data.profile);
    await this.saveMetrics(data.metrics);
    for (const l of data.logs) await this.addLog(l);
    for (const b of data.body) await this.addBody(b);
  }

  /** Deletes the whole database, including the encryption key. */
  async destroy(): Promise<void> {
    const name = this.db.name;
    this.db.close();
    await deleteDB(name);
  }
}

export interface AllData {
  profile: Profile;
  metrics: DailyMetric[];
  logs: LogRecord[];
  body: BodyRecord[];
}

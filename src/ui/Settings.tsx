import { useEffect, useState } from 'preact/hooks';
import { useApp, newId } from '../state';
import { safetyStatus } from '../core/safety';
import { dayKeyOf } from '../core/dates';
import { PARQ_CITATION, PARQ_VERSION } from '../core/parq';
import { buildExportZip } from '../data/exportData';
import { decryptBackup, encryptBackup, WrongPassphraseError } from '../data/crypto';
import type { AllData, BodyRecord } from '../data/db';
import { ParqForm } from './Parq';
import { FocusHeading, WELLNESS_NOTICE } from './common';

export const LAST_BACKUP = 'lastBackupAt';
export const STARTUP_TIMES = 'startupTimesMs';

async function saveFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Settings() {
  const { store, profile, saveProfile, toast, bump, resetApp, version } = useApp();
  const [redoParq, setRedoParq] = useState(false);
  const [lastBackup, setLastBackup] = useState<string>();
  const [startup, setStartup] = useState<number[]>([]);
  const safety = safetyStatus(profile);

  useEffect(() => {
    void (async () => {
      setLastBackup(await store.getMeta<string>(LAST_BACKUP));
      setStartup((await store.getMeta<number[]>(STARTUP_TIMES)) ?? []);
    })();
  }, [version]);

  if (redoParq)
    return (
      <main class="screen">
        <ParqForm
          onDone={async (r) => {
            await saveProfile({
              ...profile,
              parq: { answers: r.answers, outcome: r.outcome, completedAt: new Date().toISOString(), version: PARQ_VERSION, declarationName: r.declarationName, declarationAt: new Date().toISOString(), listedConditions: r.listedConditions },
            });
            setRedoParq(false);
            toast('PAR-Q+ saved');
          }}
        />
        <button class="btn block" onClick={() => setRedoParq(false)}>
          Cancel
        </button>
      </main>
    );

  return (
    <main class="screen">
      <FocusHeading>Settings</FocusHeading>

      <section class="card" aria-labelledby="safety-title">
        <h2 id="safety-title">Readiness and safety</h2>
        <p>
          Plans: <strong>{safety.mode === 'conservative' ? 'gentle (conservative)' : 'standard'}</strong>
        </p>
        {safety.reasons.length > 0 ? (
          <ul>
            {safety.reasons.map((r) => (
              <li>{r}</li>
            ))}
          </ul>
        ) : (
          <p class="small muted">Your PAR-Q+ cleared you for physical activity. Start slowly and build up gradually.</p>
        )}
        <p class="small muted">PAR-Q+ completed {profile.parq ? new Date(profile.parq.completedAt).toLocaleDateString() : 'never'}. Redo it every 12 months, or whenever your health changes.</p>
        <button class="btn block" onClick={() => setRedoParq(true)}>
          Redo the PAR-Q+
        </button>
        <div class="row wrap">
          <label class="row">
            <input type="checkbox" checked={!!profile.pregnant} onChange={(e) => saveProfile({ ...profile, pregnant: (e.target as HTMLInputElement).checked })} class="check" />
            Pregnant or gave birth in the last 6 months
          </label>
          <label class="row">
            <input type="checkbox" checked={!!profile.recentSurgery} onChange={(e) => saveProfile({ ...profile, recentSurgery: (e.target as HTMLInputElement).checked })} class="check" />
            Surgery in the last 3 months
          </label>
        </div>
      </section>

      <section class="card">
        <label class="field">
          Your first name (optional, shown on the home screen)
          <input type="text" autocomplete="given-name" value={profile.name ?? ''} onChange={(e) => saveProfile({ ...profile, name: (e.target as HTMLInputElement).value.trim() || undefined })} />
        </label>
      </section>

      <BodySection />

      <section class="card" aria-labelledby="export-title2">
        <h2 id="export-title2">Export your data</h2>
        <p class="small">A zip with everything in JSON, plus a CSV file per record type that opens in any spreadsheet. Not encrypted, so keep it somewhere private.</p>
        <button
          class="btn block"
          onClick={async () => {
            const zip = buildExportZip(await store.dumpAll());
            await saveFile(new Blob([zip as BlobPart], { type: 'application/zip' }), `sprout-export-${dayKeyOf(new Date())}.zip`);
          }}
        >
          Export all data
        </button>
      </section>

      <BackupSection lastBackup={lastBackup} onBackedUp={() => bump()} />

      <section class="card danger" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete everything</h2>
        <DeleteAll onDelete={resetApp} />
      </section>

      <section class="card soft" aria-labelledby="about-title">
        <h2 id="about-title">About</h2>
        <p class="small">{WELLNESS_NOTICE}</p>
        <p class="small">
          Privacy: your data is stored only on this phone, encrypted, and the app sends nothing anywhere. There are no accounts, analytics or ads.
        </p>
        <p class="small">PAR-Q+ © 2025 PAR-Q+ Collaboration, used whole and unchanged as its terms require. {PARQ_CITATION}</p>
        <p class="small">
          Weekly activity goal: <a href="https://www.ncbi.nlm.nih.gov/books/NBK566048/" target="_blank" rel="noopener noreferrer">WHO guidelines on physical activity and sedentary behaviour (2020)</a>.
        </p>
        <p class="small muted">Start-up times on this phone: {startup.length ? startup.map((t) => `${Math.round(t)} ms`).join(', ') : 'not measured yet'}. Target: under 1,500 ms.</p>
      </section>
    </main>
  );
}

function BodySection() {
  const { store, profile, saveProfile, version, bump } = useApp();
  const [rows, setRows] = useState<BodyRecord[]>([]);
  const [kg, setKg] = useState('');
  useEffect(() => {
    if (profile.showBodyMeasurements) void store.allBody().then((r) => setRows(r.sort((a, b) => (a.at < b.at ? 1 : -1))));
  }, [version, profile.showBodyMeasurements]);
  return (
    <section class="card" aria-labelledby="body-title">
      <h2 id="body-title">Body measurements</h2>
      <p class="small muted">Optional and private. Never used for points, streaks, goals or suggestions.</p>
      <label class="row">
        <input type="checkbox" checked={!!profile.showBodyMeasurements} onChange={(e) => saveProfile({ ...profile, showBodyMeasurements: (e.target as HTMLInputElement).checked })} class="check" />
        Show body measurements
      </label>
      {profile.showBodyMeasurements ? (
        <div class="stack">
          <div class="row">
            <label class="field" style={{ flex: 1 }}>
              Weight (kg)
              <input type="number" inputMode="decimal" min={20} max={400} step="0.1" value={kg} onInput={(e) => setKg((e.target as HTMLInputElement).value)} />
            </label>
            <button
              class="btn"
              style={{ alignSelf: 'flex-end' }}
              disabled={!(Number(kg) >= 20 && Number(kg) <= 400)}
              onClick={async () => {
                const now = new Date();
                await store.addBody({ id: newId(), day: dayKeyOf(now), at: now.toISOString(), kg: Math.round(Number(kg) * 10) / 10 });
                setKg('');
                bump();
              }}
            >
              Add
            </button>
          </div>
          <ul class="list">
            {rows.slice(0, 10).map((r) => (
              <li>
                <span style={{ flex: 1 }}>
                  {new Date(r.at).toLocaleDateString()} · {r.kg} kg
                </span>
                <button class="btn" aria-label={`Delete ${r.kg} kg on ${new Date(r.at).toLocaleDateString()}`} onClick={async () => { await store.deleteBody(r.id); bump(); }}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function BackupSection({ lastBackup, onBackedUp }: { lastBackup?: string; onBackedUp: () => void }) {
  const { store, toast, bump } = useApp();
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [busy, setBusy] = useState(false);
  const [restorePass, setRestorePass] = useState('');
  const [restoreFile, setRestoreFile] = useState<File>();
  const ok = pass.length >= 10 && pass === pass2;
  return (
    <section class="card" aria-labelledby="backup-title">
      <h2 id="backup-title">Encrypted backup</h2>
      <p class="small">
        Safari can clear website data when the phone runs low on space, so keep a backup. It is encrypted with your passphrase; save it to Files, iCloud Drive or anywhere you like.
        <strong> If you lose the passphrase, the backup can't be opened.</strong>
      </p>
      <p class="small muted">Last backup: {lastBackup ? new Date(lastBackup).toLocaleString() : 'never'}</p>
      <label class="field">
        Passphrase (10+ characters)
        <input type="password" autocomplete="new-password" value={pass} onInput={(e) => setPass((e.target as HTMLInputElement).value)} />
      </label>
      <label class="field">
        Passphrase again
        <input type="password" autocomplete="new-password" value={pass2} onInput={(e) => setPass2((e.target as HTMLInputElement).value)} />
      </label>
      {pass2 && pass !== pass2 ? <p class="small" role="alert">The passphrases don't match.</p> : null}
      <button
        class="btn primary block"
        disabled={!ok || busy}
        onClick={async () => {
          setBusy(true);
          try {
            const file = await encryptBackup(await store.dumpAll(), pass);
            await saveFile(new Blob([JSON.stringify(file)], { type: 'application/json' }), `sprout-backup-${dayKeyOf(new Date())}.json`);
            await store.setMeta(LAST_BACKUP, new Date().toISOString());
            setPass('');
            setPass2('');
            onBackedUp();
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Encrypting…' : 'Make a backup'}
      </button>
      <h3>Restore a backup</h3>
      <p class="small muted">Restoring replaces everything currently in the app.</p>
      <label class="btn block">
        {restoreFile ? restoreFile.name : 'Choose backup file'}
        <input type="file" accept=".json,application/json" class="sr-only" onChange={(e) => setRestoreFile((e.target as HTMLInputElement).files?.[0])} />
      </label>
      <label class="field">
        Backup passphrase
        <input type="password" autocomplete="current-password" value={restorePass} onInput={(e) => setRestorePass((e.target as HTMLInputElement).value)} />
      </label>
      <button
        class="btn block"
        disabled={!restoreFile || !restorePass || busy}
        onClick={async () => {
          if (!restoreFile) return;
          setBusy(true);
          try {
            const data = await decryptBackup<AllData>(JSON.parse(await restoreFile.text()), restorePass);
            await store.replaceAll(data);
            toast('Backup restored');
            bump();
            location.reload();
          } catch (e) {
            toast(e instanceof WrongPassphraseError ? e.message : e instanceof SyntaxError ? 'That file is not a backup.' : (e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Restore
      </button>
    </section>
  );
}

function DeleteAll({ onDelete }: { onDelete: () => Promise<void> }) {
  const [typed, setTyped] = useState('');
  return (
    <div class="stack">
      <p class="small">Removes every record, your answers, settings and the encryption key from this phone. This can't be undone. Backups you saved elsewhere are not touched.</p>
      <label class="field">
        Type DELETE to confirm
        <input type="text" autocapitalize="characters" value={typed} onInput={(e) => setTyped((e.target as HTMLInputElement).value)} />
      </label>
      <button class="btn danger block" disabled={typed.trim() !== 'DELETE'} onClick={onDelete}>
        Delete everything
      </button>
    </div>
  );
}

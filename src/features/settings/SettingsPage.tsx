import { useRef, useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import { supabase } from '../../lib/supabase';
import { useBusinessStore } from '../../store/BusinessStore';

export default function SettingsPage() {
  const store = useBusinessStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const downloadBackup = () => {
    const blob = new Blob([store.exportWorkspace()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `business-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click(); URL.revokeObjectURL(url); setMessage('Backup downloaded.');
  };
  const restoreBackup = async (file?: File) => {
    if (!file) return;
    try { store.importWorkspace(await file.text()); setMessage('Backup restored. It will sync to your cloud workspace when signed in.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not restore this backup.'); }
    if (fileRef.current) fileRef.current.value = '';
  };
  const reset = () => {
    if (window.confirm('Replace all current records with the original example workspace? Download a backup first if you need these records.')) { store.resetWorkspace(); setMessage('Starter example records restored.'); }
  };
  const clear = () => {
    if (window.confirm('Permanently clear all orders, products, customers, payments and expenses from this workspace? Download a backup first if needed.')) { store.clearWorkspace(); setMessage('Workspace cleared.'); }
  };
  const statusText = store.syncStatus === 'synced' ? 'Your latest changes are saved to the cloud.' : store.syncStatus === 'syncing' ? 'Saving or loading your cloud workspace…' : store.syncStatus === 'error' ? 'Cloud sync failed. Check your Supabase setup and internet connection, then reload.' : store.cloudEnabled ? 'Sign in to enable cloud storage.' : 'Only this browser is connected. Cloud sync is not configured.';
  return <>
    <PageHeader title="Settings" description="Manage your business workspace, cloud sync and data backups." />
    <section className="panel record-manager">
      <h2 className="panel__title">Account and cloud sync</h2>
      <p className="panel__description">{statusText}</p>
      <p className="panel__description">Cloud accounts use Supabase authentication and a private workspace. Sign-in is required for data to sync across devices. If cloud sync reports an error, download a backup before troubleshooting.</p>
      <div className="record-form__actions">
        <span className="btn btn--secondary" aria-live="polite">{store.signedIn ? 'Account connected' : store.cloudEnabled ? 'Signed out' : 'Cloud not configured'}</span>
        {store.signedIn && <button className="btn btn--secondary" type="button" onClick={() => void supabase?.auth.signOut()}>Sign out</button>}
      </div>
    </section>
    <section className="panel record-manager">
      <h2 className="panel__title">Workspace data and backups</h2>
      <p className="panel__description">Download a portable JSON backup at any time. Restoring replaces the current workspace data and, when signed in, syncs the restored data to your cloud workspace.</p>
      <div className="record-form__actions">
        <button className="btn btn--primary" type="button" onClick={downloadBackup}>Download backup</button>
        <button className="btn btn--secondary" type="button" onClick={() => fileRef.current?.click()}>Restore backup</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => void restoreBackup(event.target.files?.[0])} />
        <button className="btn btn--secondary" type="button" onClick={clear}>Clear all records</button>
        <button className="btn btn--secondary" type="button" onClick={reset}>Restore example records</button>
      </div>
      {message && <p role="status" className="panel__description" style={{ marginTop: 12 }}>{message}</p>}
    </section>
    <section className="panel record-manager">
      <h2 className="panel__title">Security and payment connections</h2>
      <p className="panel__description">Workspace access is isolated by Supabase row-level security. Payment methods (COD, bank transfer, Easypaisa, JazzCash and card) are currently recorded manually. No bank credentials or payment-provider secrets are stored in the browser, and transfers are not automatically verified.</p>
    </section>
  </>;
}

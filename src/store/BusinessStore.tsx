import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEMO_CUSTOMERS } from '../data/demoCustomers';
import { DEMO_EXPENSES } from '../data/demoExpenses';
import { DEMO_PRODUCTS } from '../data/demoInventory';
import { DEMO_ORDERS } from '../data/demoOrders';
import { DEMO_PAYMENTS } from '../data/demoPayments';
import { supabase } from '../lib/supabase';
import type { Customer, Expense, Order, PaymentRecord, Product } from '../types';

const STORAGE_KEY = 'business-os-workspace-v1';
export interface BusinessData { customers: Customer[]; expenses: Expense[]; products: Product[]; orders: Order[]; payments: PaymentRecord[]; }
type SyncStatus = 'local' | 'signed-out' | 'syncing' | 'synced' | 'error';
interface BusinessStore extends BusinessData {
  updateCustomers: (items: Customer[]) => void; updateExpenses: (items: Expense[]) => void;
  updateProducts: (items: Product[]) => void; updateOrders: (items: Order[]) => void;
  updatePayments: (items: PaymentRecord[]) => void; replaceAll: (data: BusinessData) => void;
  resetWorkspace: () => void; clearWorkspace: () => void; exportWorkspace: () => string;
  importWorkspace: (json: string) => void; syncStatus: SyncStatus; cloudEnabled: boolean; signedIn: boolean;
}
const seed: BusinessData = { customers: DEMO_CUSTOMERS, expenses: DEMO_EXPENSES, products: DEMO_PRODUCTS, orders: DEMO_ORDERS, payments: DEMO_PAYMENTS };
const empty: BusinessData = { customers: [], expenses: [], products: [], orders: [], payments: [] };

function isBusinessData(value: unknown): value is BusinessData {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<BusinessData>;
  return Array.isArray(item.customers) && Array.isArray(item.expenses) &&
    Array.isArray(item.products) && Array.isArray(item.orders) && Array.isArray(item.payments);
}
function loadWorkspace(): BusinessData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seed;
    const parsed: unknown = JSON.parse(raw);
    return isBusinessData(parsed) ? parsed : seed;
  } catch { return seed; }
}

const StoreContext = createContext<BusinessStore | null>(null);
export function BusinessStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BusinessData>(loadWorkspace);
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(!supabase);
  const [loadedCloudUserId, setLoadedCloudUserId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(supabase ? 'signed-out' : 'local');

  // Keep the active auth identity in sync across refreshes and sign-in/out events.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(({ data: result }) => {
      if (alive) setCloudUserId(result.session?.user.id ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      if (event === 'SIGNED_OUT') {
        // Never leave one account's private workspace cached for the next account.
        localStorage.removeItem(STORAGE_KEY);
        setData(empty);
        setCloudReady(false);
        setLoadedCloudUserId(null);
        setSyncStatus('signed-out');
      }
      setCloudUserId(session?.user.id ?? null);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  // Load the signed-in user's tenant data. The first login migrates the existing
  // local workspace once; subsequent sessions always load the cloud copy.
  useEffect(() => {
    if (!supabase || !cloudUserId) {
      setCloudReady(true);
      setLoadedCloudUserId(null);
      if (supabase) setSyncStatus('signed-out');
      return;
    }
    let cancelled = false;
    setCloudReady(false);
    setLoadedCloudUserId(null);
    setSyncStatus('syncing');
    void (async () => {
      const membership = await supabase.from('workspace_members')
        .select('workspace_id').eq('user_id', cloudUserId).limit(1).maybeSingle();
      if (membership.error || !membership.data?.workspace_id) throw membership.error ?? new Error('No business workspace is linked to this account.');
      const workspaceId = membership.data.workspace_id as string;
      const remote = await supabase.from('workspace_data')
        .select('data').eq('workspace_id', workspaceId).maybeSingle();
      if (remote.error) throw remote.error;
      if (remote.data?.data && isBusinessData(remote.data.data)) {
        if (!cancelled) setData(remote.data.data);
      } else {
        const local = loadWorkspace();
        const migrated = await supabase.from('workspace_data').upsert({
          workspace_id: workspaceId, data: local, version: 1, updated_at: new Date().toISOString(),
        }, { onConflict: 'workspace_id' });
        if (migrated.error) throw migrated.error;
        if (!cancelled) setData(local);
      }
      if (!cancelled) { setCloudReady(true); setLoadedCloudUserId(cloudUserId); setSyncStatus('synced'); }
    })().catch((error: unknown) => {
      if (!cancelled) {
        setCloudReady(true);
        setLoadedCloudUserId(null);
        setSyncStatus('error');
        console.error('Business OS cloud sync failed:', error);
      }
    });
    return () => { cancelled = true; };
  }, [cloudUserId]);

  // Keep a local recovery copy and persist cloud changes after the initial load.
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Storage may be unavailable or full. */ }
  }, [data]);

  useEffect(() => {
    const client = supabase;
    if (!client || !cloudUserId || !cloudReady || loadedCloudUserId !== cloudUserId || syncStatus === 'error') return;
    let cancelled = false;
    setSyncStatus('syncing');
    const timer = window.setTimeout(() => {
      void (async () => {
        const membership = await client.from('workspace_members')
          .select('workspace_id').eq('user_id', cloudUserId).limit(1).maybeSingle();
        if (membership.error || !membership.data?.workspace_id) throw membership.error ?? new Error('Workspace membership is missing.');
        const result = await client.from('workspace_data').upsert({
          workspace_id: membership.data.workspace_id,
          data,
          version: 1,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'workspace_id' });
        if (result.error) throw result.error;
        if (!cancelled) setSyncStatus('synced');
      })().catch((error: unknown) => {
        if (!cancelled) { setSyncStatus('error'); console.error('Business OS save failed:', error); }
      });
    }, 650);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [data, cloudUserId, cloudReady, loadedCloudUserId]);

  const value = useMemo<BusinessStore>(() => ({
    ...data,
    updateCustomers: (items) => setData((current) => ({ ...current, customers: items })),
    updateExpenses: (items) => setData((current) => ({ ...current, expenses: items })),
    updateProducts: (items) => setData((current) => ({ ...current, products: items })),
    updateOrders: (items) => setData((current) => ({ ...current, orders: items })),
    updatePayments: (items) => setData((current) => ({ ...current, payments: items })),
    replaceAll: (next) => setData(next),
    resetWorkspace: () => setData(seed),
    clearWorkspace: () => setData(empty),
    exportWorkspace: () => JSON.stringify(data, null, 2),
    importWorkspace: (json) => {
      const parsed: unknown = JSON.parse(json);
      if (!isBusinessData(parsed)) throw new Error('This file is not a valid Business OS backup.');
      setData(parsed);
    },
    syncStatus,
    cloudEnabled: Boolean(supabase),
    signedIn: Boolean(cloudUserId),
  }), [data, syncStatus, cloudUserId]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
export function useBusinessStore(): BusinessStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useBusinessStore must be used inside BusinessStoreProvider.');
  return store;
}
export function makeId(prefix: string): string { return `${prefix}-${Date.now().toString(36).toUpperCase()}`; }

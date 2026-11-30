import { useSyncExternalStore } from 'react';

export interface PwaRuntimeState {
  isOnline: boolean;
  swSupported: boolean;
  swRegistered: boolean;
  offlineReady: boolean;
  needRefresh: boolean;
  reconnectedRecently: boolean;
  shellRecoveredFromFallback: boolean;
}

type Listener = () => void;

let state: PwaRuntimeState = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  swRegistered: false,
  offlineReady: false,
  needRefresh: false,
  reconnectedRecently: false,
  shellRecoveredFromFallback: false,
};

let updateSwCallback: ((reloadPage?: boolean) => Promise<void>) | null = null;
let reconnectTimer: number | null = null;
let listenersBound = false;
const listeners = new Set<Listener>();

function emitChange() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  });
}

function setState(patch: Partial<PwaRuntimeState>) {
  const next = { ...state, ...patch };
  const changed = (Object.keys(patch) as Array<keyof PwaRuntimeState>).some(
    (key) => state[key] !== next[key]
  );
  if (!changed) return;
  state = next;
  emitChange();
}

function ensureNetworkListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  window.addEventListener('online', () => {
    const wasOffline = !state.isOnline;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    setState({
      isOnline: true,
      reconnectedRecently: wasOffline,
    });
    if (wasOffline) {
      reconnectTimer = window.setTimeout(() => {
        setState({ reconnectedRecently: false });
        reconnectTimer = null;
      }, 3600);
    }
  });

  window.addEventListener('offline', () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    setState({
      isOnline: false,
      reconnectedRecently: false,
    });
  });
}

export function markSwRegistered() {
  setState({ swRegistered: true });
}

export function markSwOfflineReady() {
  setState({ swRegistered: true, offlineReady: true });
}

export function markSwNeedRefresh(updater: (reloadPage?: boolean) => Promise<void>) {
  updateSwCallback = updater;
  setState({ swRegistered: true, needRefresh: true });
}

export function markShellRecoveredFromFallback() {
  setState({ shellRecoveredFromFallback: true });
}

export function dismissNeedRefresh() {
  setState({ needRefresh: false });
}

export async function applySwUpdate() {
  if (updateSwCallback) {
    try {
      await updateSwCallback(true);
      return;
    } catch {
      // Fall back to clean reload below
    }
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

export function getPwaRuntimeSnapshot(): PwaRuntimeState {
  ensureNetworkListeners();
  return state;
}

export function subscribePwaRuntime(listener: Listener): () => void {
  ensureNetworkListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePwaRuntime(): PwaRuntimeState {
  return useSyncExternalStore(
    subscribePwaRuntime,
    getPwaRuntimeSnapshot,
    getPwaRuntimeSnapshot
  );
}

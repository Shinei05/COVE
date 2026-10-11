import { useSyncExternalStore } from 'react';

let active: string | null = null;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function snapshot() { return active; }
export function closeDropdown(id: string) { if (active === id) setActiveDropdown(null); }
export function dismissActiveDropdown() {
  if (active === null) return false;
  setActiveDropdown(null);
  return true;
}
export function setActiveDropdown(id: string | null) {
  if (active === id) return;
  active = id;
  listeners.forEach(listener => listener());
}
export function useActiveDropdown() { return useSyncExternalStore(subscribe, snapshot, () => null); }

import { createContext, useContext, type ReactNode } from 'react';
import type { OverlayFrame } from './dropdown-placement';

export const DropdownOverlayContext = createContext<{
  frame: OverlayFrame;
  show: (id: string, content: ReactNode) => void;
  hide: (id: string) => void;
} | null>(null);

export function useDropdownOverlay() {
  const context = useContext(DropdownOverlayContext);
  if (!context) throw new Error('Dropdown requires an overlay provider.');
  return context;
}

import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { DropdownOverlayContext } from '@/lib/dropdown-overlay-context';
import type { OverlayFrame } from '@/lib/dropdown-placement';

// A host in the page root and another inside native sheets keeps menus above
// scroll containers without stacking native modals or changing their layout.
export function DropdownOverlayProvider({ children }: { children: ReactNode }) {
  const root = useRef<View>(null);
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<OverlayFrame | null>(null);
  const [overlay, setOverlay] = useState<{ id: string; content: ReactNode } | null>(null);
  const show = useCallback((id: string, content: ReactNode) => setOverlay({ id, content }), []);
  const hide = useCallback((id: string) => setOverlay(current => current?.id === id ? null : current), []);
  const frame = useMemo(() => measured ?? { x: 0, y: 0, width: window.width, height: window.height }, [measured, window.width, window.height]);
  const value = useMemo(() => ({ frame, show, hide }), [frame, show, hide]);
  return <DropdownOverlayContext.Provider value={value}>
    <View ref={root} collapsable={false} style={{ flex: 1 }} onLayout={() => root.current?.measureInWindow((x, y, width, height) => {
      setMeasured(previous => previous?.x === x && previous.y === y && previous.width === width && previous.height === height ? previous : { x, y, width, height });
    })}>
      {children}
      {overlay ? <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 24 }]}>{overlay.content}</View> : null}
    </View>
  </DropdownOverlayContext.Provider>;
}

import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useWorkspace } from '@/contexts/workspace';

export function useWorkspaceFocus() {
  const { loaded, refreshOnFocus } = useWorkspace();
  useFocusEffect(useCallback(() => {
    // First load starts immediately. Background updates wait for the current
    // navigation animation, so parsing responses doesn't compete with it.
    if (!loaded) { void refreshOnFocus(); return; }
    const timer = setTimeout(() => { void refreshOnFocus(); }, 300);
    return () => clearTimeout(timer);
  }, [loaded, refreshOnFocus]));
}

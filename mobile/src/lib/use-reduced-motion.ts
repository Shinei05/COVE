import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotionPreference() {
  // Avoid starting motion before the device preference has been read.
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReducedMotion(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted && !changed) setReducedMotion(value);
    }).catch(() => { /* Keep motion disabled if the preference is unavailable. */ });
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return reducedMotion;
}

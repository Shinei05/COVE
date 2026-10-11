import { useMemo, type ReactElement } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export function KanbanDragHandle({ children, enabled, x, y, visible, onStart, onMove, onFinish }: {
  children: ReactElement;
  enabled: boolean;
  x: SharedValue<number>;
  y: SharedValue<number>;
  visible: SharedValue<boolean>;
  onStart: (x: number, y: number) => void;
  onMove: (x: number, y: number) => void;
  onFinish: (cancel: boolean, x: number, y: number) => void;
}) {
  const active = useSharedValue(false);
  const lastTargetCheck = useSharedValue(0);
  const gesture = useMemo(() => Gesture.Pan().enabled(enabled).maxPointers(1).activateAfterLongPress(350)
    .onStart(event => {
      active.value = true;
      x.value = event.absoluteX;
      y.value = event.absoluteY;
      visible.value = true;
      lastTargetCheck.value = Date.now();
      scheduleOnRN(onStart, event.absoluteX, event.absoluteY);
    })
    .onUpdate(event => {
      // The preview follows every native gesture frame. JS only needs enough
      // samples to update insertion markers, not to draw the moving card.
      x.value = event.absoluteX;
      y.value = event.absoluteY;
      const now = Date.now();
      if (now - lastTargetCheck.value >= 32) {
        lastTargetCheck.value = now;
        scheduleOnRN(onMove, event.absoluteX, event.absoluteY);
      }
    })
    .onFinalize((event, success) => {
      if (!active.value) return;
      active.value = false;
      visible.value = false;
      scheduleOnRN(onFinish, !success, event.absoluteX, event.absoluteY);
    }), [enabled, active, x, y, visible, lastTargetCheck, onStart, onMove, onFinish]);
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

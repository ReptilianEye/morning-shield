import { Accelerometer } from "expo-sensors";
import { useEffect, useState } from "react";

export type Motion = { x: number, y: number, z: number };

export function useDeviceAccelorometer(ms: number) {
  const [available, setAvailable] = useState<boolean>();
  const [granted, setGranted] = useState<boolean>();
  const [motion, setMotion] = useState<Motion>({ x: 0, y: 0, z: 0 });

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const [permission, isAvailable] = await Promise.all([
        Accelerometer.requestPermissionsAsync(),
        Accelerometer.isAvailableAsync(),
      ]);
      if (cancelled) return;
      setGranted(permission.granted);
      setAvailable(isAvailable);
    };

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    Accelerometer.setUpdateInterval(ms);
    const subscription = Accelerometer.addListener((acceleration) => {
      setMotion(acceleration);
    });
    return () => {
      subscription.remove();
    };
  }, [ms]);

  return { available, granted, motion };
}

export function median<T>(samples: T[], order?: (a: T, b: T) => boolean): T {
  const defaultOrder = (a: T, b: T) => a < b;

  const sorted: T[] = [];
  const n = samples.length;
  const less = order ?? defaultOrder;
  for (let i = 0; i < n; i++) {
    sorted[i] = samples[i];
    for (let j = i; j > 0 && less(sorted[j], sorted[j-1]); j--) {
      const swap = sorted[j];
      sorted[j] = sorted[j-1];
      sorted[j-1] = swap;
    }
  }
  const k = Math.floor(0.5 * n);
  return sorted[k];
}

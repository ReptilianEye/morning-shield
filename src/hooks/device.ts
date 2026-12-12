import { EventSubscription } from "expo";
import { Accelerometer } from "expo-sensors";
import { useEffect, useState } from "react";

export type Motion = { x: number, y: number, z: number };

export function useDeviceAccelorometer(ms: number) {
  const [available, setAvailable] = useState<boolean>();
  const [granted, setGranted] = useState<boolean>();

  const check = async () => {
    const response = await Accelerometer.isAvailableAsync();
    setAvailable(response);
  };

  const request = async () => {
    const response = await Accelerometer.requestPermissionsAsync();
    setGranted(response.granted);
  };

  useEffect(() => {
    request();
    check();
    return () => {
      setAvailable(undefined);
      setGranted(undefined);
    }
  }, []);

  const [motion, setMotion] = useState<Motion>({ x: 0, y: 0, z: 0 });
  const [subscription, setSubscription] = useState<EventSubscription>();

  const rate = (ms: number) => Accelerometer.setUpdateInterval(ms);

  const subscribe = () => Accelerometer.addListener((acceleration) => {
    setMotion(acceleration);
  });

  useEffect(() => {
    rate(ms);
    setSubscription(subscribe());
    return subscription?.remove;
  }, []);

  return { available, granted, motion }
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

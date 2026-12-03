import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';

export const DEFAULT_DEMO_COORDS: [number, number] = [129.7335, 62.0281];

export type LocationStatus = 'loading' | 'live' | 'demo';

export function distanceMeters(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters} м`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} км`;
}

async function resolveCurrentLocation(): Promise<{
  coords: [number, number];
  status: LocationStatus;
  accuracy: number | null;
}> {
  if (Platform.OS === 'web') {
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geo) {
      return { coords: DEFAULT_DEMO_COORDS, status: 'demo', accuracy: null };
    }
    return new Promise((resolve) => {
      geo.getCurrentPosition(
        (pos) =>
          resolve({
            coords: [pos.coords.longitude, pos.coords.latitude],
            status: 'live',
            accuracy: Math.round(pos.coords.accuracy),
          }),
        () => resolve({ coords: DEFAULT_DEMO_COORDS, status: 'demo', accuracy: null }),
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
      );
    });
  }

  try {
    const { status: perm } = await Location.requestForegroundPermissionsAsync();
    if (perm !== 'granted') {
      return { coords: DEFAULT_DEMO_COORDS, status: 'demo', accuracy: null };
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      coords: [pos.coords.longitude, pos.coords.latitude],
      status: 'live',
      accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
    };
  } catch {
    return { coords: DEFAULT_DEMO_COORDS, status: 'demo', accuracy: null };
  }
}

export function useUserLocation() {
  const [coords, setCoords] = useState<[number, number]>(DEFAULT_DEMO_COORDS);
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [accuracy, setAccuracy] = useState<number | null>(null);

  const refreshLocation = useCallback(async () => {
    setStatus('loading');
    const result = await resolveCurrentLocation();
    setCoords(result.coords);
    setStatus(result.status);
    setAccuracy(result.accuracy);
  }, []);

  useEffect(() => {
    let active = true;
    void resolveCurrentLocation().then((result) => {
      if (!active) return;
      setCoords(result.coords);
      setStatus(result.status);
      setAccuracy(result.accuracy);
    });
    return () => {
      active = false;
    };
  }, []);

  const setDemoCoords = useCallback((next: [number, number]) => {
    setCoords(next);
    setStatus('demo');
  }, []);

  return { coords, status, accuracy, refreshLocation, setDemoCoords };
}

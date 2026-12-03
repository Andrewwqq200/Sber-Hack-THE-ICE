import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeOutUp,
  ReduceMotion,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

export interface ToastPayload {
  id: string;
  title: string;
  body: string;
}

type ToastListener = (toast: ToastPayload) => void;
const listeners = new Set<ToastListener>();

export function showInAppToast(toast: ToastPayload) {
  for (const fn of listeners) fn(toast);
}

export function triggerHaptic(kind: 'light' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Ignore on unsupported devices.
  }
}

export function SmileBrandIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Path
        d="M6.5 15.2C8.3 19.2 11.1 21.2 14 21.2C16.9 21.2 19.7 19.2 21.5 15.2"
        stroke="#148F2C"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <Circle cx="10" cy="10.2" r="1.7" fill="#148F2C" />
      <Circle cx="18" cy="10.2" r="1.7" fill="#148F2C" />
    </Svg>
  );
}

export function FadeInItem({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <Animated.View entering={FadeInDown.duration(260).delay(delay).reduceMotion(ReduceMotion.Never)}>
      {children}
    </Animated.View>
  );
}

export function GlobalToastOverlay() {
  const [current, setCurrent] = useState<ToastPayload | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onToast: ToastListener = (toast) => {
      setCurrent(toast);
      triggerHaptic('success');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setCurrent((prev) => (prev?.id === toast.id ? null : prev));
      }, 4500);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!current) return null;

  return (
    <View pointerEvents="box-none" style={styles.toastWrapper}>
      <Animated.View
        key={current.id}
        entering={FadeInUp.springify().damping(18).reduceMotion(ReduceMotion.Never)}
        exiting={FadeOutUp.duration(200).reduceMotion(ReduceMotion.Never)}
        style={styles.toastCardWrap}
      >
        <Pressable accessibilityRole="alert" style={styles.toastCard} onPress={() => setCurrent(null)}>
          <View style={styles.toastBadge}>
            <SmileBrandIcon size={20} />
          </View>
          <View style={styles.toastBodyWrap}>
            <View style={styles.toastHead}>
              <Text style={styles.toastTitle} numberOfLines={1}>{current.title}</Text>
              <Text style={styles.toastTime}>сейчас</Text>
            </View>
            <Text style={styles.toastBody} numberOfLines={3}>{current.body}</Text>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toastWrapper: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 14 : 52,
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 9999,
    elevation: 20,
  },
  toastCardWrap: {
    width: '100%',
    maxWidth: 460,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#148F2C',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 10,
  },
  toastBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E6F3DC',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  toastBodyWrap: { flex: 1 },
  toastHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  toastTitle: { flex: 1, fontFamily: 'OpenSans_700Bold', fontSize: 14, color: '#102B25' },
  toastTime: { fontFamily: 'OpenSans_400Regular', fontSize: 11, color: '#64748B' },
  toastBody: { fontFamily: 'OpenSans_400Regular', fontSize: 12.5, lineHeight: 17, color: '#38534A', marginTop: 2 },
});

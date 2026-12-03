import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname } from 'expo-router';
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
  kind?: string;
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

interface NoticeTheme {
  bg: string;
  accent: string;
  iconBg: string;
  chipBg: string;
  label: string;
}

export function getNoticeTheme(kind?: string): NoticeTheme {
  switch (kind) {
    case 'lucky_win':
      return {
        bg: '#FFFBEB',
        accent: '#F59E0B',
        iconBg: '#FEF3C7',
        chipBg: '#FEF3C7',
        label: 'Выигрыш',
      };
    case 'nudge_card':
      return {
        bg: '#F0FDF4',
        accent: '#148F2C',
        iconBg: '#DCFCE7',
        chipBg: '#DCFCE7',
        label: 'Совет',
      };
    case 'refund_hold':
      return {
        bg: '#EFF6FF',
        accent: '#3B82F6',
        iconBg: '#DBEAFE',
        chipBg: '#DBEAFE',
        label: 'Возврат',
      };
    case 'coupon':
      return {
        bg: '#ECFDF5',
        accent: '#059669',
        iconBg: '#D1FAE5',
        chipBg: '#D1FAE5',
        label: 'Купон',
      };
    default:
      return {
        bg: '#F0FDF4',
        accent: '#148F2C',
        iconBg: '#DCFCE7',
        chipBg: '#DCFCE7',
        label: 'Оплата',
      };
  }
}

export function NoticeIcon({ kind, color, size = 18 }: { kind?: string; color: string; size?: number }) {
  switch (kind) {
    case 'lucky_win':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M8 4H16V10C16 12.2 14.2 14 12 14C9.8 14 8 12.2 8 10V4Z" stroke={color} strokeWidth={2} />
          <Path d="M8 6H5C5 8.8 6.4 10 8 10M16 6H19C19 8.8 17.6 10 16 10" stroke={color} strokeWidth={2} strokeLinecap="round" />
          <Path d="M12 14V18M8.5 20H15.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'nudge_card':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M6.5 13.5C8 16.5 10 18 12 18C14 18 16 16.5 17.5 13.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
          <Circle cx="9" cy="9.5" r="1.4" fill={color} />
          <Circle cx="15" cy="9.5" r="1.4" fill={color} />
        </Svg>
      );
    case 'refund_hold':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 3.5L18.5 6.2V11.4C18.5 15.6 15.7 19.1 12 20.5C8.3 19.1 5.5 15.6 5.5 11.4V6.2L12 3.5Z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M9.5 12H14.5M9.5 12L11.5 10M9.5 12L11.5 14" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'coupon':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 7.5C4 6.7 4.7 6 5.5 6H18.5C19.3 6 20 6.7 20 7.5V10C18.9 10 18 10.9 18 12C18 13.1 18.9 14 20 14V16.5C20 17.3 19.3 18 18.5 18H5.5C4.7 18 4 17.3 4 16.5V14C5.1 14 6 13.1 6 12C6 10.9 5.1 10 4 10V7.5Z"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path d="M10 9.5L14 14.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      );
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={2} />
          <Path d="M8.8 12.2L11 14.4L15.4 10" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
  }
}

export function NotificationBanner({
  title,
  body,
  kind,
  onDismiss,
  timeLabel,
}: {
  title: string;
  body: string;
  kind?: string;
  onDismiss: () => void;
  timeLabel?: string;
}) {
  const theme = getNoticeTheme(kind);

  return (
    <View style={[styles.toastCard, { backgroundColor: theme.bg }]} accessibilityLiveRegion="polite">
      <View style={[styles.leftStripe, { backgroundColor: theme.accent }]} />
      <View style={[styles.toastBadge, { backgroundColor: theme.iconBg }]}>
        <NoticeIcon kind={kind} color={theme.accent} size={18} />
      </View>
      <View style={styles.toastBodyWrap}>
        <View style={styles.toastHead}>
          <View style={[styles.kindChip, { backgroundColor: theme.chipBg }]}>
            <Text style={[styles.kindChipText, { color: theme.accent }]}>{theme.label}</Text>
          </View>
          {!!timeLabel && <Text style={styles.toastTime}>{timeLabel}</Text>}
        </View>
        <Text style={styles.toastTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.toastBody} numberOfLines={3}>{body}</Text>
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Закрыть уведомление"
        style={styles.closeBtn}
      >
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Path d="M6 6L18 18M18 6L6 18" stroke="#64748B" strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      </Pressable>
    </View>
  );
}

function ToastOverlayInner() {
  const [current, setCurrent] = useState<ToastPayload | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onToast: ToastListener = (toast) => {
      setCurrent(toast);
      triggerHaptic('success');
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setCurrent((prev) => (prev?.id === toast.id ? null : prev));
        timerRef.current = null;
      }, 2800);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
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
        <NotificationBanner
          title={current.title}
          body={current.body}
          kind={current.kind}
          timeLabel="сейчас"
          onDismiss={() => {
            if (timerRef.current) {
              clearTimeout(timerRef.current);
              timerRef.current = null;
            }
            setCurrent(null);
          }}
        />
      </Animated.View>
    </View>
  );
}

export function GlobalToastOverlay() {
  const pathname = usePathname();
  return <ToastOverlayInner key={pathname} />;
}

const styles = StyleSheet.create({
  toastWrapper: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 14 : 52,
    left: 16,
    right: 16,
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
    borderRadius: 20,
    paddingVertical: 12,
    paddingRight: 12,
    paddingLeft: 14,
    overflow: 'hidden',
    shadowColor: '#0F2A22',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 8,
  },
  leftStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  toastBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  toastBodyWrap: { flex: 1 },
  toastHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  kindChip: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  kindChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 11 },
  toastTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 14, color: '#102B25' },
  toastTime: { fontFamily: 'OpenSans_400Regular', fontSize: 11, color: '#64748B' },
  toastBody: { fontFamily: 'OpenSans_400Regular', fontSize: 12.5, lineHeight: 17, color: '#38534A', marginTop: 2 },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

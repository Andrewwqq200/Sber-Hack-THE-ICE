import React, { useEffect, useId, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname } from 'expo-router';
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeOutUp,
  ReduceMotion,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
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

export function SmileBrandIcon({ size = 38 }: { size?: number }) {
  const rawId = useId();
  const gradId = `smileBrandGrad_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 127 127" fill="none">
      <Defs>
        <LinearGradient id={gradId} x1="20" y1="62.1182" x2="108.024" y2="65.2632" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#17B342" />
          <Stop offset="0.52" stopColor="#148F2C" />
          <Stop offset="1" stopColor="#055E62" />
        </LinearGradient>
      </Defs>
      <Circle cx="63.5" cy="63.5" r="63.5" fill="#FFFFFF" />
      <Path
        d="M41 51V47C41 44.2386 43.2386 42 46 42C48.7614 42 51 44.2386 51 47V51C51 53.7614 48.7614 56 46 56C43.2386 56 41 53.7614 41 51ZM76 51V47C76 44.2386 78.2386 42 81 42C83.7614 42 86 44.2386 86 47V51C86 53.7614 83.7614 56 81 56C78.2386 56 76 53.7614 76 51Z"
        fill={`url(#${gradId})`}
      />
      <Path
        d="M96.0476 61.3125C96.4273 58.5773 98.9521 56.6682 101.687 57.0479C104.422 57.4276 106.332 59.9523 105.952 62.6875C104.372 74.0703 99.6797 83.2825 92.1365 89.6201C84.6157 95.9389 74.7388 99 63.4998 99C52.2607 99 42.3838 95.9389 34.8631 89.6201C27.3198 83.2825 22.6278 74.0703 21.0476 62.6875C20.6679 59.9523 22.5771 57.4276 25.3123 57.0479C28.0475 56.6682 30.5722 58.5773 30.9519 61.3125C32.2564 70.709 35.9783 77.4964 41.2957 81.9639C46.6354 86.4502 54.0658 89 63.4998 89C72.9337 89 80.3641 86.4502 85.7039 81.9639C91.0212 77.4964 94.7432 70.709 96.0476 61.3125Z"
        fill={`url(#${gradId})`}
      />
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
  isDark?: boolean;
  bg: string;
  borderColor: string;
  accent: string;
  iconBg: string;
  chipBg: string;
  chipText: string;
  titleColor: string;
  bodyColor: string;
  timeColor: string;
  closeBg: string;
  closeColor: string;
  label: string;
}

export function getNoticeTheme(kind?: string): NoticeTheme {
  switch (kind) {
    case 'lucky_win':
      return {
        isDark: true,
        bg: '#0E2920',
        borderColor: 'rgba(34,197,94,0.28)',
        accent: '#F59E0B',
        iconBg: 'rgba(245,158,11,0.16)',
        chipBg: 'rgba(245,158,11,0.18)',
        chipText: '#FBBF24',
        titleColor: '#FFFFFF',
        bodyColor: '#D1FAE5',
        timeColor: '#A7D7C2',
        closeBg: 'rgba(255,255,255,0.12)',
        closeColor: '#D1FAE5',
        label: 'Выигрыш',
      };
    case 'nudge_card':
      return {
        bg: '#FFFFFF',
        borderColor: 'rgba(15,42,34,0.08)',
        accent: '#148F2C',
        iconBg: '#E6F4EA',
        chipBg: '#E6F4EA',
        chipText: '#148F2C',
        titleColor: '#102B25',
        bodyColor: '#38534A',
        timeColor: '#64748B',
        closeBg: '#F1F5F9',
        closeColor: '#64748B',
        label: 'Совет',
      };
    case 'refund_hold':
      return {
        bg: '#FFFFFF',
        borderColor: 'rgba(15,42,34,0.08)',
        accent: '#2563EB',
        iconBg: '#DBEAFE',
        chipBg: '#DBEAFE',
        chipText: '#1D4ED8',
        titleColor: '#102B25',
        bodyColor: '#38534A',
        timeColor: '#64748B',
        closeBg: '#F1F5F9',
        closeColor: '#64748B',
        label: 'Возврат',
      };
    case 'coupon':
      return {
        bg: '#FFFFFF',
        borderColor: 'rgba(15,42,34,0.08)',
        accent: '#059669',
        iconBg: '#D1FAE5',
        chipBg: '#D1FAE5',
        chipText: '#047857',
        titleColor: '#102B25',
        bodyColor: '#38534A',
        timeColor: '#64748B',
        closeBg: '#F1F5F9',
        closeColor: '#64748B',
        label: 'Купон',
      };
    case 'admin':
    default:
      return {
        bg: '#FFFFFF',
        borderColor: 'rgba(15,42,34,0.08)',
        accent: '#148F2C',
        iconBg: '#E6F4EA',
        chipBg: '#E6F4EA',
        chipText: '#148F2C',
        titleColor: '#102B25',
        bodyColor: '#38534A',
        timeColor: '#64748B',
        closeBg: '#F1F5F9',
        closeColor: '#64748B',
        label: kind === 'admin' ? 'Админ-панель' : 'Оплата',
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
    <View
      style={[
        styles.toastCard,
        { backgroundColor: theme.bg, borderColor: theme.borderColor },
      ]}
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.toastBadge, { backgroundColor: theme.iconBg }]}>
        <NoticeIcon kind={kind} color={theme.accent} size={18} />
      </View>
      <View style={styles.toastBodyWrap}>
        <View style={styles.toastHead}>
          <View style={[styles.kindChip, { backgroundColor: theme.chipBg }]}>
            <Text style={[styles.kindChipText, { color: theme.chipText }]}>{theme.label}</Text>
          </View>
          {!!timeLabel && <Text style={[styles.toastTime, { color: theme.timeColor }]}>{timeLabel}</Text>}
        </View>
        <Text style={[styles.toastTitle, { color: theme.titleColor }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.toastBody, { color: theme.bodyColor }]} numberOfLines={3}>{body}</Text>
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Закрыть уведомление"
        style={[styles.closeBtn, { backgroundColor: theme.closeBg }]}
      >
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Path d="M6 6L18 18M18 6L6 18" stroke={theme.closeColor} strokeWidth={2.4} strokeLinecap="round" />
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
    borderRadius: 20,
    shadowColor: '#0F2A22',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    overflow: 'hidden',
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
  toastTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 14 },
  toastTime: { fontFamily: 'OpenSans_400Regular', fontSize: 11 },
  toastBody: { fontFamily: 'OpenSans_400Regular', fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

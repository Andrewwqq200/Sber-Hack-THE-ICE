import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import type { Profile } from '@/api/home';
import { ButtonLink } from './ui/button/Button';

export function hapticTap(kind: 'light' | 'medium' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (kind === 'medium') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Ignore on unsupported devices
  }
}

export function SpasiboLogo({ size = 24 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#148F2C',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Image
        source={require('@/assets/icons/svgs/spasibo.svg')}
        style={{ width: Math.round(size * 0.62), height: Math.round(size * 0.62) }}
        contentFit="contain"
      />
    </View>
  );
}

export function SpasiboPill({ bonus }: { bonus: number }) {
  return (
    <View accessibilityLabel={`Награда: ${bonus} бонусов «Спасибо»`} style={styles.spasiboPill}>
      <Image source={require('@/assets/icons/svgs/spasibo.svg')} style={{ width: 13, height: 13 }} contentFit="contain" />
      <Text style={styles.spasiboPillText}>+{bonus.toLocaleString('ru-RU')}</Text>
    </View>
  );
}

export function SmileBrandIcon({ size = 24 }: { size?: number }) {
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

export function GlowingAvatar({
  profile,
  size = 42,
  multiplier = 1,
  showBadge = true,
}: {
  profile: Pick<Profile, 'initials' | 'color'>;
  size?: number;
  multiplier?: number;
  showBadge?: boolean;
}) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400 }),
        withTiming(0, { duration: 1400 })
      ),
      -1,
      false
    );
  }, [pulse]);

  const glowColor =
    multiplier >= 3 ? '#F59E0B' : multiplier === 2 ? '#148F2C' : '#4DE3B8';

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, multiplier > 1 ? 1.13 : 1.07]) }],
    opacity: interpolate(pulse.value, [0, 1], [multiplier > 1 ? 0.65 : 0.35, 0.12]),
  }));

  return (
    <View style={{ width: size + 8, height: size + 8, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: size + 6,
            height: size + 6,
            borderRadius: (size + 6) / 2,
            borderWidth: multiplier >= 3 ? 2.5 : 2,
            borderColor: glowColor,
            backgroundColor: glowColor + '22',
          },
          ringStyle,
        ]}
      />
      <View
        style={{
          height: size,
          width: size,
          borderRadius: size / 2,
          backgroundColor: profile.color,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: multiplier >= 3 ? '#F59E0B' : multiplier === 2 ? '#148F2C' : '#FFFFFF',
        }}
      >
        <Text style={{ fontFamily: 'OpenSans_700Bold', color: '#102B25', fontSize: Math.floor(size * 0.36) }}>
          {profile.initials}
        </Text>
      </View>
      {showBadge && multiplier > 1 && (
        <View
          style={[
            styles.multBadge,
            { backgroundColor: multiplier >= 3 ? '#F59E0B' : '#148F2C' },
          ]}
        >
          <Text style={styles.multBadgeText}>×{multiplier}</Text>
        </View>
      )}
    </View>
  );
}

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

export function AnimatedSegmentTabs<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  style?: ViewStyle;
}) {
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);

  const activeLayout = layouts[value];

  useEffect(() => {
    if (activeLayout) {
      indicatorX.value = withSpring(activeLayout.x, { damping: 18, stiffness: 220, mass: 0.7 });
      indicatorW.value = withSpring(activeLayout.width, { damping: 18, stiffness: 220, mass: 0.7 });
    }
  }, [activeLayout, indicatorX, indicatorW]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: indicatorW.value,
    opacity: indicatorW.value > 0 ? 1 : 0,
  }));

  return (
    <View style={[styles.segTrack, style]}>
      <Animated.View pointerEvents="none" style={[styles.segPill, pillStyle]} />
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            accessibilityRole="button"
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setLayouts((prev) => {
                const cur = prev[opt.id];
                if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) {
                  return prev;
                }
                return { ...prev, [opt.id]: { x, width } };
              });
            }}
            onPress={() => {
              hapticTap('light');
              onChange(opt.id);
            }}
            style={styles.segButton}
          >
            <Text style={[styles.segLabel, active && styles.segLabelActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function CarouselCardWrapper({
  index,
  cardWidth,
  gap,
  scrollX,
  children,
}: {
  index: number;
  cardWidth: number;
  gap: number;
  scrollX: SharedValue<number>;
  children: React.ReactNode;
}) {
  const step = cardWidth + gap;
  const animStyle = useAnimatedStyle(() => {
    const center = index * step;
    const scale = interpolate(
      scrollX.value,
      [center - step, center, center + step],
      [0.95, 1.02, 0.95],
      Extrapolation.CLAMP
    );
    const opacity = interpolate(
      scrollX.value,
      [center - step, center, center + step],
      [0.86, 1, 0.86],
      Extrapolation.CLAMP
    );
    return { transform: [{ scale }], opacity };
  });

  return (
    <Animated.View style={[{ width: cardWidth, marginRight: gap }, animStyle]}>
      {children}
    </Animated.View>
  );
}

export function SwipeCardCarousel<T>({
  data,
  cardWidth = 172,
  gap = 10,
  keyExtractor,
  renderItem,
}: {
  data: T[];
  cardWidth?: number;
  gap?: number;
  keyExtractor: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
}) {
  const scrollX = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  return (
    <Animated.ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + gap}
      decelerationRate="fast"
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{ paddingVertical: 4, paddingRight: 8 }}
    >
      {data.map((item, index) => (
        <CarouselCardWrapper
          key={keyExtractor(item, index)}
          index={index}
          cardWidth={cardWidth}
          gap={gap}
          scrollX={scrollX}
        >
          {renderItem(item, index)}
        </CarouselCardWrapper>
      ))}
    </Animated.ScrollView>
  );
}

export function RewardCelebrationModal({
  visible,
  title,
  headline,
  subtitle,
  actionLabel,
  onAction,
  onClose,
}: {
  visible: boolean;
  title: string;
  headline: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}) {
  const bounce = useSharedValue(0.6);

  useEffect(() => {
    if (visible) {
      hapticTap('success');
      bounce.value = 0.6;
      bounce.value = withSpring(1, { damping: 10, stiffness: 180 });
    }
  }, [visible, bounce]);

  const badgeAnim = useAnimatedStyle(() => ({
    transform: [{ scale: bounce.value }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Закрыть" />
        <Animated.View entering={FadeInDown.duration(220)} style={styles.celebrationCard}>
          <View style={styles.celebrationHeader}>
            <Text style={styles.celebrationTitle}>{title}</Text>
            <Pressable onPress={onClose} style={styles.closeCircle} accessibilityLabel="Закрыть">
              <Text style={styles.closeX}>✕</Text>
            </Pressable>
          </View>

          <Animated.View style={[styles.coinHero, badgeAnim]}>
            <SpasiboLogo size={64} />
          </Animated.View>

          <Text style={styles.celebrationHeadline}>{headline}</Text>
          <Text style={styles.celebrationSub}>{subtitle}</Text>

          {actionLabel && onAction ? (
            <ButtonLink title={actionLabel} onPress={onAction} style={{ width: '100%' }} />
          ) : null}
          <Pressable onPress={onClose} style={styles.dismissBtn}>
            <Text style={styles.dismissText}>Отлично</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const ONBOARDING_STEPS = [
  {
    step: 'Шаг 1 из 3 · Старт',
    title: 'Добро пожаловать в СберУлыбку',
    body: 'Платите взглядом в камеру терминала без карты и телефона — получайте серии, бонусы Спасибо и призы в лиге.',
    icon: require('@/assets/icons/svgs/gift.svg'),
    bg: '#DCFCE7',
  },
  {
    step: 'Шаг 2 из 3 · Подключение',
    title: 'Подключение за минуту',
    body: 'Откройте СберБанк Онлайн → Профиль → Оплата улыбкой и подтвердите биометрию через Госуслуги.',
    icon: require('@/assets/icons/svgs/shield.svg'),
    bg: '#E0F2FE',
  },
  {
    step: 'Шаг 3 из 3 · На кассе',
    title: 'Оплата на кассе',
    body: 'Скажите кассиру «Оплачу улыбкой», посмотрите в камеру 1–2 секунды. Первые 3 оплаты дают шанс ×2!',
    icon: require('@/assets/icons/svgs/bolt.svg'),
    bg: '#FEF3C7',
  },
];

export function OnboardingModal({
  visible,
  onClose,
  onFinish,
}: {
  visible: boolean;
  onClose: () => void;
  onFinish?: () => void;
}) {
  const [step, setStep] = useState(0);
  const current = ONBOARDING_STEPS[step];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View entering={FadeInDown.duration(200)} style={styles.celebrationCard}>
          <View style={styles.celebrationHeader}>
            <Text style={styles.onbStep}>{current.step}</Text>
            <Pressable onPress={onClose} style={styles.closeCircle}>
              <Text style={styles.closeX}>✕</Text>
            </Pressable>
          </View>

          <View style={[styles.coinHero, { backgroundColor: current.bg }]}>
            <Image source={current.icon} style={{ width: 42, height: 42 }} contentFit="contain" />
          </View>

          <Text style={[styles.celebrationHeadline, { fontSize: 21 }]}>{current.title}</Text>
          <Text style={styles.celebrationSub}>{current.body}</Text>

          <View style={styles.dotsRow}>
            {ONBOARDING_STEPS.map((s, idx) => (
              <View key={s.step} style={[styles.dot, idx === step && styles.dotActive]} />
            ))}
          </View>

          <ButtonLink
            title={step < ONBOARDING_STEPS.length - 1 ? 'Далее' : 'Найти кассу рядом'}
            onPress={() => {
              hapticTap('light');
              if (step < ONBOARDING_STEPS.length - 1) {
                setStep((s) => s + 1);
              } else {
                setStep(0);
                onClose();
                onFinish?.();
              }
            }}
            style={{ width: '100%' }}
          />
          {step > 0 && (
            <Pressable onPress={() => setStep((s) => s - 1)} style={styles.dismissBtn}>
              <Text style={styles.dismissText}>Назад</Text>
            </Pressable>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function ShimmerCard({ height = 110, style }: { height?: number; style?: ViewStyle }) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(0.85, { duration: 750 }), withTiming(0.45, { duration: 750 })),
      -1,
      false
    );
  }, [opacity]);

  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[styles.shimmer, { height }, anim, style]} />;
}

const styles = StyleSheet.create({
  spasiboPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#148F2C',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  spasiboPillText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  multBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  multBadgeText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 9,
    color: '#FFFFFF',
  },
  segTrack: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  segPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
  },
  segButton: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segLabel: {
    fontFamily: 'OpenSans_600SemiBold',
    fontSize: 13,
    color: '#506761',
  },
  segLabelActive: {
    fontFamily: 'OpenSans_700Bold',
    color: '#148F2C',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 43, 37, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  celebrationCard: {
    width: '100%',
    maxWidth: 370,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 22,
    alignItems: 'center',
  },
  celebrationHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  celebrationTitle: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 20,
    color: '#102B25',
  },
  onbStep: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 13,
    color: '#148F2C',
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeX: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 14,
    color: '#148F2C',
  },
  coinHero: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#FEF9C3',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  celebrationHeadline: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 26,
    color: '#102B25',
    textAlign: 'center',
  },
  celebrationSub: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 14,
    color: '#506761',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 20,
    backgroundColor: '#148F2C',
  },
  dismissBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginTop: 4,
  },
  dismissText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 15,
    color: '#102B25',
  },
  shimmer: {
    backgroundColor: '#E4ECE8',
    borderRadius: 22,
    marginBottom: 12,
    width: '100%',
  },
});

import React, { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface SkeletonBoxProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  color?: string;
  style?: ViewStyle;
}

export function SkeletonBox({
  width = '100%',
  height,
  borderRadius = 10,
  color = 'rgba(15, 42, 34, 0.08)',
  style,
}: SkeletonBoxProps) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.set(
      withRepeat(
        withTiming(0.9, {
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          reduceMotion: ReduceMotion.Never,
        }),
        -1,
        true
      )
    );
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: color,
        },
        animStyle,
        style,
      ]}
    />
  );
}

export function HomeSkeleton() {
  const darkBone = 'rgba(255, 255, 255, 0.18)';
  return (
    <View style={styles.wrap}>
      {/* TopBar skeleton */}
      <View style={styles.topBarRow}>
        <View style={styles.rowGap8}>
          <SkeletonBox width={38} height={38} borderRadius={19} />
          <SkeletonBox width={104} height={18} borderRadius={8} />
        </View>
        <View style={styles.rowGap8}>
          <SkeletonBox width={120} height={36} borderRadius={18} />
          <SkeletonBox width={36} height={36} borderRadius={18} />
        </View>
      </View>

      {/* Week Header */}
      <View style={styles.spaceBetween}>
        <SkeletonBox width={160} height={28} borderRadius={10} />
        <SkeletonBox width={96} height={16} borderRadius={8} />
      </View>

      {/* Dark Hero skeleton */}
      <View style={styles.darkHero}>
        <View style={styles.spaceBetween}>
          <View style={{ gap: 6 }}>
            <SkeletonBox width={88} height={13} borderRadius={6} color={darkBone} />
            <SkeletonBox width={118} height={30} borderRadius={10} color={darkBone} />
          </View>
          <SkeletonBox width={94} height={28} borderRadius={14} color={darkBone} />
        </View>
        <View style={styles.nodesRow}>
          {Array.from({ length: 7 }).map((_, idx) => (
            <SkeletonBox key={idx} width={28} height={28} borderRadius={14} color={darkBone} />
          ))}
        </View>
        <SkeletonBox width="62%" height={14} borderRadius={6} color={darkBone} />
        <SkeletonBox width="100%" height={48} borderRadius={16} color={darkBone} />
      </View>

      {/* Benefit strip skeleton */}
      <View style={styles.card}>
        <SkeletonBox width="56%" height={13} borderRadius={6} />
        <View style={styles.benefitCols}>
          <View style={styles.benefitCol}>
            <SkeletonBox width={48} height={20} borderRadius={8} />
            <SkeletonBox width={68} height={12} borderRadius={6} />
          </View>
          <View style={styles.benefitCol}>
            <SkeletonBox width={72} height={20} borderRadius={8} />
            <SkeletonBox width={70} height={12} borderRadius={6} />
          </View>
          <View style={styles.benefitCol}>
            <SkeletonBox width={60} height={20} borderRadius={8} />
            <SkeletonBox width={66} height={12} borderRadius={6} />
          </View>
        </View>
      </View>

      {/* Lucky Check Speedometer card skeleton */}
      <View style={[styles.card, styles.rowGap14]}>
        <SkeletonBox width={116} height={74} borderRadius={18} />
        <View style={{ flex: 1, gap: 8 }}>
          <SkeletonBox width="70%" height={18} borderRadius={8} />
          <SkeletonBox width="92%" height={13} borderRadius={6} />
          <SkeletonBox width="65%" height={13} borderRadius={6} />
        </View>
      </View>

      {/* Quick row skeleton */}
      <View style={styles.rowGap8}>
        <View style={[styles.card, { flex: 1, gap: 8 }]}>
          <SkeletonBox width="78%" height={18} borderRadius={8} />
          <SkeletonBox width="64%" height={13} borderRadius={6} />
        </View>
        <View style={[styles.card, { flex: 1, gap: 8 }]}>
          <SkeletonBox width="78%" height={18} borderRadius={8} />
          <SkeletonBox width="64%" height={13} borderRadius={6} />
        </View>
      </View>

      {/* Payments skeleton */}
      <View style={styles.card}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={[styles.rowGap12, idx > 0 && styles.divider]}>
            <SkeletonBox width={38} height={38} borderRadius={12} />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBox width="58%" height={15} borderRadius={7} />
              <SkeletonBox width="42%" height={12} borderRadius={6} />
            </View>
            <View style={{ alignItems: 'flex-end', gap: 5 }}>
              <SkeletonBox width={54} height={15} borderRadius={7} />
              <SkeletonBox width={64} height={18} borderRadius={8} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.listWrap}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.listCard}>
          <SkeletonBox width={44} height={44} borderRadius={14} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonBox width="65%" height={16} borderRadius={8} />
            <SkeletonBox width="88%" height={13} borderRadius={6} />
            <SkeletonBox width="48%" height={8} borderRadius={4} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ProfileSkeleton() {
  return (
    <View style={styles.listWrap}>
      <View style={styles.listCard}>
        <SkeletonBox width={64} height={64} borderRadius={32} />
        <View style={{ flex: 1, gap: 8 }}>
          <SkeletonBox width="55%" height={20} borderRadius={8} />
          <SkeletonBox width="72%" height={13} borderRadius={6} />
          <SkeletonBox width="48%" height={13} borderRadius={6} />
        </View>
      </View>
      <View style={styles.rowGap10}>
        <View style={[styles.card, { flex: 1, gap: 8 }]}>
          <SkeletonBox width={46} height={26} borderRadius={8} />
          <SkeletonBox width="70%" height={13} borderRadius={6} />
        </View>
        <View style={[styles.card, { flex: 1, gap: 8 }]}>
          <SkeletonBox width={62} height={26} borderRadius={8} />
          <SkeletonBox width="70%" height={13} borderRadius={6} />
        </View>
      </View>
      <View style={styles.card}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={[styles.rowGap12, idx > 0 && styles.divider]}>
            <SkeletonBox width={44} height={44} borderRadius={14} />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBox width="52%" height={15} borderRadius={7} />
              <SkeletonBox width="68%" height={12} borderRadius={6} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
    paddingBottom: 24,
  },
  listWrap: {
    gap: 12,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 6,
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap8: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowGap10: {
    flexDirection: 'row',
    gap: 10,
  },
  rowGap12: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  rowGap14: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  darkHero: {
    backgroundColor: '#0E2920',
    borderRadius: 24,
    padding: 16,
    gap: 14,
  },
  nodesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
    padding: 14,
    gap: 10,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
    padding: 16,
  },
  benefitCols: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  benefitCol: {
    flex: 1,
    gap: 5,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
});

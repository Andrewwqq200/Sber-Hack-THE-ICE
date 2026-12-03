import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import {
  claimAchievement,
  formatBonuses,
  loadHome,
  type Achievement,
} from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import {
  AnimatedSegmentTabs,
  RewardCelebrationModal,
  ShimmerCard,
  SpasiboLogo,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { ButtonLink } from '@/components/ui/button/Button';

type AchFilter = 'all' | 'unlocked' | 'locked';

function achIcon(ach: Achievement) {
  switch (ach.icon) {
    case 'fire':
      return { src: require('@/assets/icons/svgs/fire.svg'), bg: '#FEF3C7' };
    case 'trophy':
      return { src: require('@/assets/icons/svgs/cup.svg'), bg: '#E0F2FE' };
    case 'gift':
      return { src: require('@/assets/icons/svgs/gift.svg'), bg: '#FCE7F3' };
    case 'bolt':
      return { src: require('@/assets/icons/svgs/bolt.svg'), bg: '#EDE9FE' };
    default:
      return { src: require('@/assets/icons/svgs/target.svg'), bg: '#DCFCE7' };
  }
}

export default function AchievementsScreen() {
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [filter, setFilter] = useState<AchFilter>('all');
  const [busy, setBusy] = useState(false);
  const [celebration, setCelebration] = useState<{ headline: string; subtitle: string } | null>(null);

  const items = data?.achievements ?? [];
  const unlockedCount = items.filter((a) => a.unlocked).length;

  const filtered = items.filter((a) => {
    if (filter === 'unlocked') return a.unlocked;
    if (filter === 'locked') return !a.unlocked;
    return true;
  });

  async function onClaim(ach: Achievement) {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await claimAchievement(ach.code);
      syncFromDashboard(updated);
      setCelebration({
        headline: `+${formatBonuses(ach.rewardBonuses)} Спасибо`,
        subtitle: `Достижение «${ach.title}» зачислено на баланс`,
      });
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.topRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Назад"
              onPress={() => {
                hapticTap('light');
                if (router.canGoBack()) router.back();
                else router.replace('/');
              }}
              style={styles.backCircle}
            >
              <Text style={styles.backArrow}>‹</Text>
            </Pressable>

            <Pressable
              onPress={() => router.navigate('/bonuses')}
              style={styles.balancePill}
            >
              <SpasiboLogo size={20} />
              <Text style={styles.balanceText}>
                {formatBonuses(data?.bonusBalance ?? 0)} Спасибо
              </Text>
            </Pressable>
          </View>

          <Text style={styles.title}>Достижения</Text>
          <Text style={styles.subtitle}>
            Открыто {unlockedCount} из {items.length}
          </Text>

          <AnimatedSegmentTabs
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'Все' },
              { id: 'unlocked', label: 'Открытые' },
              { id: 'locked', label: 'В процессе' },
            ]}
            style={{ marginBottom: 14 }}
          />

          {!data && !error ? (
            <>
              <ShimmerCard height={96} />
              <ShimmerCard height={96} />
              <ShimmerCard height={96} />
            </>
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </View>
          ) : (
            filtered.map((ach, idx) => {
              const vis = achIcon(ach);
              const pct = Math.max(0, Math.min(1, ach.progress / Math.max(1, ach.target)));
              const canTake = ach.unlocked && !ach.claimed;
              return (
                <Animated.View
                  key={ach.code}
                  entering={FadeInDown.delay(idx * 40).duration(220)}
                  style={styles.card}
                >
                  <View style={styles.cardRow}>
                    <View style={[styles.iconBox, { backgroundColor: ach.unlocked ? vis.bg : '#F1F5F9' }]}>
                      <Image
                        source={ach.unlocked ? vis.src : require('@/assets/icons/svgs/lock.svg')}
                        style={{ width: 24, height: 24 }}
                        contentFit="contain"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{ach.title}</Text>
                      <Text style={styles.cardDesc}>{ach.description}</Text>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${pct * 100}%` }]} />
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end', marginLeft: 10 }}>
                      <Text style={styles.rewardText}>+{formatBonuses(ach.rewardBonuses)}</Text>
                      {canTake ? (
                        <Pressable
                          disabled={busy}
                          onPress={() => {
                            hapticTap('medium');
                            void onClaim(ach);
                          }}
                          style={styles.claimBtn}
                        >
                          <Text style={styles.claimBtnText}>Забрать</Text>
                        </Pressable>
                      ) : (
                        <Text style={[styles.statusText, ach.claimed && { color: '#148F2C' }]}>
                          {ach.claimed ? 'Открыто ✓' : `${ach.progress}/${ach.target}`}
                        </Text>
                      )}
                    </View>
                  </View>
                </Animated.View>
              );
            })
          )}

          <ButtonLink
            title="В аккаунт"
            onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'me' } })}
            style={{ marginTop: 8 }}
          />

          <RewardCelebrationModal
            visible={celebration !== null}
            title="Достижение получено!"
            headline={celebration?.headline ?? ''}
            subtitle={celebration?.subtitle ?? ''}
            onClose={() => setCelebration(null)}
          />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 12 },
  backCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: green, marginTop: -2 },
  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  balanceText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: dark },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: dark },
  subtitle: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginTop: 2, marginBottom: 14 },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  cardDesc: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 2 },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: green, borderRadius: 3 },
  rewardText: { fontFamily: 'OpenSans_700Bold', fontSize: 14, color: green, marginBottom: 4 },
  claimBtn: {
    backgroundColor: green,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  claimBtnText: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: '#FFFFFF' },
  statusText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#64748B' },
});

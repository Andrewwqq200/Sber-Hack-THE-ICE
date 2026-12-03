import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { claimStreak, dayCount, loadHome, type StreakReward } from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import {
  RewardCelebrationModal,
  ShimmerCard,
  SpasiboLogo,
  SpasiboPill,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { ButtonLink } from '@/components/ui/button/Button';

export default function StreakScreen() {
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [claiming, setClaiming] = useState<number | null>(null);
  const [claimError, setClaimError] = useState('');
  const [celebration, setCelebration] = useState<{ headline: string; subtitle: string } | null>(null);

  const back = () => {
    hapticTap('light');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  async function onClaim(item: StreakReward) {
    if (claiming !== null) return;
    setClaiming(item.days);
    setClaimError('');
    try {
      const updated = await claimStreak(item.days);
      syncFromDashboard(updated);
      setCelebration({
        headline: `+${item.bonus} Спасибо`,
        subtitle: `Награда за серию ${dayCount(item.days)} зачислена`,
      });
      reload();
    } catch (e) {
      setClaimError(e instanceof Error ? e.message : 'Не удалось получить награду');
    } finally {
      setClaiming(null);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" onPress={back} style={styles.backCircle}>
              <Text style={styles.backArrow}>‹</Text>
            </Pressable>
            <Pressable onPress={() => router.navigate('/bonuses')} style={styles.balancePill}>
              <SpasiboLogo size={20} />
              <Text style={styles.balanceText}>{(data?.balance ?? 0).toLocaleString('ru-RU')} Спасибо</Text>
            </Pressable>
          </View>

          <Text style={styles.title}>Серия оплат</Text>
          {data && (
            <Text style={styles.subtitle}>
              Текущая серия: {dayCount(data.streak)} · платите улыбкой каждый день
            </Text>
          )}

          {!data && !error ? (
            <>
              <ShimmerCard height={110} />
              <ShimmerCard height={110} />
              <ShimmerCard height={110} />
            </>
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </View>
          ) : data ? (
            data.streakRewards.map((item, idx) => {
              const pct = Math.max(0, Math.min(1, item.progress / Math.max(1, item.days)));
              return (
                <Animated.View
                  key={item.days}
                  entering={FadeInDown.delay(idx * 50).duration(220)}
                >
                  <View style={[styles.card, !item.done && { opacity: 0.9 }]}>
                    <View style={styles.cardRow}>
                      <View style={[styles.iconBox, !item.done && { backgroundColor: '#F1F5F9' }]}>
                        <Image source={require('@/assets/icons/svgs/fire.svg')} style={{ width: 22, height: 22 }} contentFit="contain" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.cardTitle}>{dayCount(item.days)} подряд</Text>
                          <SpasiboPill bonus={item.bonus} />
                        </View>
                        <View style={styles.track}>
                          <View style={[styles.fill, { width: `${pct * 100}%` }]} />
                        </View>
                        <Text style={styles.status}>{item.progress} из {item.days} дн.</Text>
                      </View>
                    </View>

                    {item.claimed ? (
                      <View style={styles.doneBanner}>
                        <Text style={styles.doneText}>Награда получена ✓</Text>
                      </View>
                    ) : (
                      item.done && (
                        <ButtonLink
                          title="Забрать награду"
                          loading={claiming === item.days}
                          disabled={claiming !== null}
                          onPress={() => void onClaim(item)}
                        />
                      )
                    )}
                  </View>
                </Animated.View>
              );
            })
          ) : null}

          {!!claimError && <Text style={styles.errorText}>{claimError}</Text>}

          <RewardCelebrationModal
            visible={celebration !== null}
            title="Награда за серию!"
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
  backCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  backArrow: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: green, marginTop: -2 },
  balancePill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  balanceText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: dark },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: dark },
  subtitle: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 2, marginBottom: 14 },

  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E6ECE9' },
  cardRow: { flexDirection: 'row', gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  iconBox: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  track: { height: 7, borderRadius: 4, backgroundColor: '#E5E7EB', marginTop: 8, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: green, borderRadius: 4 },
  status: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green, marginTop: 4 },
  doneBanner: { marginTop: 10, backgroundColor: '#DCFCE7', borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  doneText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },
  errorText: { color: '#B91C1C', fontFamily: 'OpenSans_600SemiBold', fontSize: 13, marginTop: 8 },
});

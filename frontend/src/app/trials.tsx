import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { claimTrial, loadHome, type Trial } from '@/api/home';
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

export default function TrialsScreen() {
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimError, setClaimError] = useState('');
  const [celebration, setCelebration] = useState<{ title: string; headline: string; subtitle: string } | null>(null);

  const back = () => {
    hapticTap('light');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  async function onClaim(trial: Trial) {
    if (claiming) return;
    setClaiming(trial.id);
    setClaimError('');
    try {
      const updated = await claimTrial(trial.id);
      syncFromDashboard(updated);
      setCelebration({
        title: updated.challengeClaimed ? 'Испытания завершены!' : 'Награда получена!',
        headline: updated.challengeClaimed ? `+${trial.bonus} Спасибо и ×3` : `+${trial.bonus} Спасибо`,
        subtitle: updated.challengeClaimed
          ? 'Включён шанс ×3 до конца недели и добавлено +50 очков в лигу'
          : `Испытание «${trial.title}» зачислено`,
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

          <Text style={styles.title}>Испытания</Text>
          {data && (
            <Text style={styles.subtitle}>
              Выполнено {data.trials.filter((i) => i.done).length} из {data.trials.length} · обновляются раз в неделю
            </Text>
          )}

          {!data && !error ? (
            <>
              <ShimmerCard height={120} />
              <ShimmerCard height={120} />
            </>
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </View>
          ) : data ? (
            <>
              {data.trials.map((item, idx) => {
                const pct = Math.max(0, Math.min(1, item.progress / Math.max(1, item.target)));
                return (
                  <Animated.View key={item.id} entering={FadeInDown.delay(idx * 50).duration(220)} style={styles.card}>
                    <View style={styles.cardRow}>
                      <View style={styles.iconBox}>
                        <Image source={require('@/assets/icons/svgs/target.svg')} style={{ width: 22, height: 22 }} contentFit="contain" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.cardTitle}>{item.title}</Text>
                          <SpasiboPill bonus={item.bonus} />
                        </View>
                        <Text style={styles.cardDesc}>{item.description}</Text>
                        <View style={styles.track}>
                          <View style={[styles.fill, { width: `${pct * 100}%` }]} />
                        </View>
                        <Text style={styles.status}>{item.progress} из {item.target}</Text>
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
                          loading={claiming === item.id}
                          disabled={claiming !== null}
                          onPress={() => void onClaim(item)}
                        />
                      )
                    )}
                  </Animated.View>
                );
              })}

              <View style={styles.summaryCard}>
                <Text style={styles.cardTitle}>
                  {data.challengeClaimed ? 'Шанс ×3 активен!' : 'Суперприз недели'}
                </Text>
                <Text style={styles.cardDesc}>
                  {data.challengeClaimed
                    ? 'Все награды получены: до конца недели действует шанс ×3 и добавлено 50 очков в лигу.'
                    : 'Заберите оба испытания недели, чтобы включить шанс ×3 и получить +50 очков в лиге.'}
                </Text>
              </View>
            </>
          ) : null}

          {!!claimError && <Text style={styles.errorText}>{claimError}</Text>}

          <RewardCelebrationModal
            visible={celebration !== null}
            title={celebration?.title ?? ''}
            headline={celebration?.headline ?? ''}
            subtitle={celebration?.subtitle ?? ''}
            actionLabel="Смотреть лигу"
            onAction={() => {
              setCelebration(null);
              router.navigate('/league');
            }}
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
  iconBox: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark, flexShrink: 1 },
  cardDesc: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 3 },
  track: { height: 7, borderRadius: 4, backgroundColor: '#E5E7EB', marginTop: 8, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: green, borderRadius: 4 },
  status: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green, marginTop: 4 },
  doneBanner: { marginTop: 10, backgroundColor: '#DCFCE7', borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  doneText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },
  summaryCard: { backgroundColor: '#ECFDF3', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#BBF7D0' },
  errorText: { color: '#B91C1C', fontFamily: 'OpenSans_600SemiBold', fontSize: 13, marginTop: 8 },
});

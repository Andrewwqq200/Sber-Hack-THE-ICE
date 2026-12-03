import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { loadHome, type Achievement } from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import {
  AnimatedSegmentTabs,
  ShimmerCard,
  SpasiboLogo,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { ButtonLink } from '@/components/ui/button/Button';

type AchFilter = 'all' | 'earned' | 'progress';

function achIcon(ach: Achievement) {
  switch (ach.id) {
    case 'streak-3':
      return { src: require('@/assets/icons/svgs/fire.svg'), bg: '#FEF3C7' };
    case 'streak-7':
      return { src: require('@/assets/icons/svgs/calendar.svg'), bg: '#E0F2FE' };
    case 'five-shops':
      return { src: require('@/assets/icons/svgs/market.svg'), bg: '#EDE9FE' };
    case 'challenge':
      return { src: require('@/assets/icons/svgs/target.svg'), bg: '#FCE7F3' };
    default:
      return { src: require('@/assets/icons/svgs/cup.svg'), bg: '#DCFCE7' };
  }
}

export default function AchievementsScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const [filter, setFilter] = useState<AchFilter>('all');

  const items = data?.achievements ?? [];
  const earnedCount = items.filter((a) => a.earned).length;

  const filtered = items.filter((a) => {
    if (filter === 'earned') return a.earned;
    if (filter === 'progress') return !a.earned;
    return true;
  });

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

            <Pressable onPress={() => router.navigate('/bonuses')} style={styles.balancePill}>
              <SpasiboLogo size={20} />
              <Text style={styles.balanceText}>
                {(data?.balance ?? 0).toLocaleString('ru-RU')} Спасибо
              </Text>
            </Pressable>
          </View>

          <Text style={styles.title}>Достижения</Text>
          <Text style={styles.subtitle}>
            Получено {earnedCount} из {items.length}
          </Text>

          <AnimatedSegmentTabs
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'Все' },
              { id: 'earned', label: 'Получено' },
              { id: 'progress', label: 'В процессе' },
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
              return (
                <Animated.View
                  key={ach.id}
                  entering={FadeInDown.delay(idx * 40).duration(220)}
                >
                  <View style={[styles.card, !ach.earned && { opacity: 0.85 }]}>
                    <View style={styles.cardRow}>
                      <View style={[styles.iconBox, { backgroundColor: ach.earned ? vis.bg : '#F1F5F9' }]}>
                        <Image
                          source={ach.earned ? vis.src : require('@/assets/icons/svgs/lock.svg')}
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
                        <Text style={[styles.statusText, ach.earned && { color: green }]}>
                          {ach.earned ? 'Получено ✓' : `${ach.progress}/${ach.target}`}
                        </Text>
                      </View>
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
  subtitle: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginTop: 2, marginBottom: 14 },

  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#E6ECE9' },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  cardDesc: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 2 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: '#E5E7EB', marginTop: 8, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: green, borderRadius: 3 },
  statusText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#64748B' },
});

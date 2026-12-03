import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';

import {
  claimStreak,
  formatBonuses,
  loadHome,
  paymentDate,
  type BonusEntry,
} from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard';
import { TopBar } from '@/components/TopBar';
import {
  AnimatedSegmentTabs,
  RewardCelebrationModal,
  ShimmerCard,
  SpasiboLogo,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { DetailSheet } from '@/components/demo-ui';
import { ButtonLink } from '@/components/ui/button/Button';

type BonusFilter = 'all' | 'pending' | 'streak' | 'credited';

export default function BonusesScreen() {
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [filter, setFilter] = useState<BonusFilter>('all');
  const [selected, setSelected] = useState<BonusEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [celebration, setCelebration] = useState<{ headline: string; subtitle: string } | null>(null);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);

  const ledger = data?.bonusLedger ?? [];
  const filtered = ledger.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'pending') return item.status === 'pending';
    if (filter === 'streak') return item.kind === 'streak' || item.kind === 'achievement';
    return item.status === 'credited';
  });

  const nextMilestone =
    data?.streakMilestones.find((m) => m.canClaim) ??
    data?.streakMilestones.find((m) => !m.reached);

  async function handleClaimMilestone(days: number) {
    if (busy) return;
    setBusy(true);
    try {
      const prev = data?.bonusBalance ?? 0;
      const updated = await claimStreak(days);
      syncFromDashboard(updated);
      const gained = Math.max(0, updated.bonusBalance - prev);
      setCelebration({
        headline: `+${formatBonuses(gained)} Спасибо`,
        subtitle: `Награда за серию ${days} дн. подряд зачислена`,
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
          <TopBar
            bonusBalance={data?.bonusBalance}
            multiplier={data?.multiplier}
            hasPending={(data?.pendingBonuses ?? 0) > 0}
          />

          <Text style={styles.headerTitle}>Бонусы</Text>

          {!data && !error ? (
            <>
              <ShimmerCard height={160} />
              <ShimmerCard height={110} />
              <ShimmerCard height={140} />
            </>
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </View>
          ) : data ? (
            <>
              {/* Hero-карта баланса (как в Figma 147:719) */}
              <Animated.View entering={FadeInDown.duration(240)} style={styles.heroCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.spasiboRow}>
                    <SpasiboLogo size={26} />
                    <Text style={styles.heroLabel}>Доступный баланс</Text>
                  </View>
                  <View style={styles.multChip}>
                    <Text style={styles.multChipText}>Шанс ×{data.multiplier}</Text>
                  </View>
                </View>

                <Text style={styles.heroAmount}>{formatBonuses(data.bonusBalance)}</Text>
                <Text style={styles.heroUnit}>бонусов Спасибо</Text>

                <View style={styles.pendingStrip}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pendingLabel}>В обработке (холд 14 дней)</Text>
                    <Text style={styles.pendingValue}>
                      +{formatBonuses(data.pendingBonuses)} Спасибо
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      setDetail({
                        title: 'Бонусы в обработке',
                        body: 'Выигрыши по Счастливому чеку размораживаются через 14 дней после покупки — это защита от возвратов.',
                      })
                    }
                  >
                    <Text style={styles.moreLink}>Подробнее</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>

              {/* Ближайшая награда за серию */}
              <Text style={styles.sectionTitle}>Ближайшая награда</Text>
              <View style={styles.card}>
                {nextMilestone ? (
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.cardTitle}>
                        {nextMilestone.rewardLabel} Спасибо за {nextMilestone.days} дн. подряд
                      </Text>
                      <Text style={styles.cardSub}>
                        {nextMilestone.canClaim
                          ? 'Серия выполнена — можно забрать прямо сейчас'
                          : `Ваш прогресс: ${Math.min(data.streak, nextMilestone.days)} из ${nextMilestone.days} дн.`}
                      </Text>
                    </View>
                    {nextMilestone.canClaim ? (
                      <Pressable
                        disabled={busy}
                        onPress={() => {
                          hapticTap('medium');
                          void handleClaimMilestone(nextMilestone.days);
                        }}
                        style={styles.claimBtn}
                      >
                        <Text style={styles.claimBtnText}>Забрать</Text>
                      </Pressable>
                    ) : (
                      <View style={styles.daysBadge}>
                        <Text style={styles.daysBadgeText}>
                          {Math.min(data.streak, nextMilestone.days)}/{nextMilestone.days}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <Text style={styles.cardSub}>Все награды серии этой недели уже получены!</Text>
                )}
              </View>

              {/* Шансы Счастливого чека */}
              <View style={styles.luckyStrip}>
                <View style={styles.luckyBadge}>
                  <Image source={require('@/assets/icons/svgs/gift.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Счастливый чек · до 100%</Text>
                  <Text style={styles.cardSub}>До 2 000 Спасибо обратно с покупок от 150 ₽</Text>
                </View>
              </View>

              {/* История начислений */}
              <Text style={styles.sectionTitle}>История начислений</Text>
              <AnimatedSegmentTabs
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'all', label: 'Все' },
                  { id: 'pending', label: 'Холд' },
                  { id: 'streak', label: 'Награды' },
                  { id: 'credited', label: 'Зачислено' },
                ]}
                style={{ marginBottom: 12 }}
              />

              {filtered.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardSub}>В этой категории начислений пока нет</Text>
                </View>
              ) : (
                <View style={styles.ledgerCard}>
                  {filtered.map((row, idx) => (
                    <React.Fragment key={row.id}>
                      {idx > 0 && <View style={styles.divider} />}
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => setSelected(row)}
                        style={styles.ledgerRow}
                      >
                        <View
                          style={[
                            styles.ledgerIcon,
                            row.status === 'pending' ? { backgroundColor: '#FEF3C7' } : { backgroundColor: '#E6F4EA' },
                          ]}
                        >
                          <Image
                            source={
                              row.status === 'pending'
                                ? require('@/assets/icons/svgs/clock.svg')
                                : row.kind === 'streak'
                                  ? require('@/assets/icons/svgs/fire.svg')
                                  : require('@/assets/icons/svgs/gift.svg')
                            }
                            style={{ width: 20, height: 20 }}
                            contentFit="contain"
                          />
                        </View>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.ledgerTitle} numberOfLines={1}>{row.title}</Text>
                          <Text style={styles.ledgerSub} numberOfLines={1}>
                            {row.subtitle || paymentDate(row.createdAt)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={[styles.ledgerAmt, row.amount < 0 && { color: '#DC2626' }]}>
                            {row.amount >= 0 ? `+${formatBonuses(row.amount)}` : formatBonuses(row.amount)}
                          </Text>
                          <Text style={styles.ledgerStatus}>
                            {row.status === 'pending' ? 'В обработке' : 'Зачислено'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    </React.Fragment>
                  ))}
                </View>
              )}
            </>
          ) : null}

          <DetailSheet
            detail={
              selected
                ? {
                    title: selected.title,
                    body: `${selected.amount >= 0 ? '+' : ''}${formatBonuses(selected.amount)} Спасибо\n${selected.subtitle}\n${paymentDate(selected.createdAt)} · ${selected.status === 'pending' ? 'В обработке (14 дней)' : 'Зачислено на баланс'}`,
                  }
                : detail
            }
            onClose={() => {
              setSelected(null);
              setDetail(null);
            }}
          />

          <RewardCelebrationModal
            visible={celebration !== null}
            title="Награда получена!"
            headline={celebration?.headline ?? ''}
            subtitle={celebration?.subtitle ?? ''}
            onClose={() => setCelebration(null)}
          />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const darkInk = '#102B25';
const green = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 96 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: darkInk, marginBottom: 12 },

  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  spasiboRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroLabel: { fontFamily: 'OpenSans_600SemiBold', fontSize: 14, color: '#506761' },
  multChip: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  multChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green },
  heroAmount: { fontFamily: 'OpenSans_700Bold', fontSize: 40, color: darkInk, marginTop: 8 },
  heroUnit: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761' },

  pendingStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#F3F7F4',
  },
  pendingLabel: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761' },
  pendingValue: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk, marginTop: 1 },
  moreLink: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },

  sectionTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: darkInk, marginBottom: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: darkInk },
  cardSub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 2 },
  claimBtn: {
    backgroundColor: green,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  claimBtnText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#FFFFFF' },
  daysBadge: {
    backgroundColor: '#E6F4EA',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  daysBadgeText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },

  luckyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  luckyBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },

  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
  divider: { height: 1, backgroundColor: '#F1F5F9' },
  ledgerIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  ledgerTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk },
  ledgerSub: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#64748B', marginTop: 1 },
  ledgerAmt: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: green },
  ledgerStatus: { fontFamily: 'OpenSans_400Regular', fontSize: 11, color: '#64748B', marginTop: 1 },
});

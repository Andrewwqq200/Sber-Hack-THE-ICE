import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import Svg, { Path } from 'react-native-svg';

import { ThemedView } from '@/components/themed-view';
import { DetailSheet } from '@/components/demo-ui';
import { FadeInItem, NotificationBanner } from '@/components/Motion';
import { useSession } from '@/services/session';
import {
  formatPending,
  loadHome,
  markNotificationRead,
  paymentDate,
  rubles,
  type Dashboard,
  type InboxNotification,
} from '@/api/home';
import { ButtonLink } from '@/components/ui/button/Button';
import { CategoryIcon, inferCategory } from '@/components/ui/CategoryIcon';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { TopBar } from '@/components/ui/TopBar';

type PaymentStatusKind = 'refunded' | 'pending' | 'counted' | 'streak' | 'card';

const STATUS_STYLE: Record<PaymentStatusKind, { bg: string; border?: string; text: string; label: string }> = {
  refunded: { bg: '#FEE2E2', text: '#DC2626', label: 'Возврат' },
  pending: { bg: '#FEF9C3', border: '#FDE047', text: '#A16207', label: 'В обработке' },
  counted: { bg: '#DCFCE7', text: '#15803D', label: 'Учтено' },
  streak: { bg: '#E0F2FE', text: '#0369A1', label: 'Серия' },
  card: { bg: '#F1F5F9', text: '#64748B', label: 'Картой' },
};

export default function HomeScreen() {
  const { syncFromDashboard } = useSession();
  const [home, setHome] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await loadHome();
      setHome(data);
      syncFromDashboard(data);
      setError('');
    } catch {
      setError('Не удалось загрузить оплаты. Проверьте подключение к API.');
    }
  }, [syncFromDashboard]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadHome().then(
        (data) => {
          if (!active) return;
          setHome(data);
          syncFromDashboard(data);
          setError('');
        },
        () => {
          if (active) setError('Не удалось загрузить оплаты. Проверьте подключение к API.');
        }
      );
      return () => {
        active = false;
      };
    }, [syncFromDashboard])
  );

  async function dismissInbox(item: InboxNotification) {
    setHome((prev) =>
      prev ? { ...prev, inbox: (prev.inbox ?? []).filter((n) => n.id !== item.id) } : prev
    );
    await markNotificationRead(item.id).catch(() => undefined);
  }

  if (!home) {
    return (
      <ThemedView style={styles.container}>
        <GradientCard />
        <SafeAreaView style={styles.loadingWrap}>
          <Text style={styles.loadingText}>{error || 'Загружаем историю оплат…'}</Text>
          {!!error && <ButtonLink title="Повторить" onPress={() => void refresh()} />}
        </SafeAreaView>
      </ThemedView>
    );
  }

  const history = home.history ?? [];
  const payments = history.map((row) => {
    const statusKind: PaymentStatusKind = row.refunded
      ? 'refunded'
      : row.pending > 0
      ? 'pending'
      : row.method === 'card'
      ? 'card'
      : row.amount < 15000
      ? 'streak'
      : 'counted';

    return {
      id: row.id,
      title: row.shop,
      category: inferCategory(row.shop),
      meta: `${paymentDate(row.paidAt)} · ${row.method === 'smile' ? 'Улыбкой' : 'Картой'}`,
      amount: rubles(row.amount),
      refunded: !!row.refunded,
      statusKind,
      statusInfo: STATUS_STYLE[statusKind],
    };
  });

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 6);

  const inboxList = home.inbox ?? [];
  const streak = home.streak ?? 0;
  const multiplier = Math.max(1, Math.min(5, home.multiplier ?? 1));
  const chanceText = (0.5 * multiplier).toFixed(2).replace('.', ',');

  const streakRewards = home.streakRewards ?? [];
  const nextIdx = streakRewards.findIndex((s) => streak < s.days || !s.done);
  const nextMilestone = nextIdx >= 0 ? streakRewards[nextIdx] : undefined;
  const goalDays = nextMilestone ? nextMilestone.days : 100;
  const remainingDays = nextMilestone ? Math.max(1, nextMilestone.days - streak) : 0;
  const filledWeekDays = Math.min(7, Math.max(0, streak));

  const trials = home.trials ?? [];
  const trialsDone = trials.filter((t) => t.done).length;
  const achievements = home.achievements ?? [];
  const achEarned = achievements.filter((a) => a.earned).length;

  const happyBody = [
    'Оплатите покупку улыбкой от 150 ₽ и участвуйте в еженедельном розыгрыше до 2 000 бонусов Спасибо.',
    'Бонусы замораживаются на 14 дней (защита от возвратов), а затем автоматически зачисляются на баланс. При возврате товара замороженные бонусы сторнируются пропорционально.',
    (home.pendingBonuses ?? 0) > 0 ? `Сейчас в обработке: +${formatPending(home.pendingBonuses)} Спасибо.` : null,
    home.lastDraw
      ? `Последний розыгрыш: ${home.lastDraw.winnerName} (${home.lastDraw.shop}) · +${home.lastDraw.prizeBonuses} Спасибо (${home.lastDraw.status === 'credited' ? 'зачислено' : home.lastDraw.status === 'refunded' ? 'возврат' : 'заморожено'}).`
      : null,
  ]
    .filter(Boolean)
    .join('\n\n');

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <TopBar balance={home.balance} pendingBonuses={home.pendingBonuses} />

          {inboxList.length > 0 && (
            <View style={styles.inboxList}>
              {inboxList.map((item) => (
                <NotificationBanner
                  key={item.id}
                  title={item.title}
                  body={item.body}
                  kind={item.kind}
                  onDismiss={() => void dismissInbox(item)}
                />
              ))}
            </View>
          )}

          {/* Заголовок секции */}
          <View style={styles.weekHeader}>
            <Text style={styles.pageTitle}>Моя неделя</Text>
            <Text style={styles.weekDates}>
              {startDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} —{' '}
              {endDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            </Text>
          </View>

          {/* Карточка «Серия оплат» */}
          <FadeInItem delay={0}>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.streakTitleRow}>
                  <View style={styles.fireBox}>
                    <Image source={require('@/assets/icons/svgs/fire.svg')} style={styles.smallIcon} contentFit="contain" />
                  </View>
                  <Text style={styles.cardTitle}>Серия · {streak} дн.</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.goalChip}
                  onPress={() => router.push('/streak')}
                >
                  <Text style={styles.goalChipText}>Цель {goalDays} дн.</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.weekTrack}>
                {Array.from({ length: 7 }).map((_, idx) => {
                  const done = idx < filledWeekDays;
                  return (
                    <View key={idx} style={[styles.dayDot, done && styles.dayDotDone]}>
                      {done && (
                        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M5.5 12.5L10 17L18.5 7.5"
                            stroke="#FFFFFF"
                            strokeWidth={2.6}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      )}
                    </View>
                  );
                })}
              </View>

              <Text style={styles.streakHint}>
                {multiplier >= 5 || !nextMilestone
                  ? `Цель: ${goalDays} дн. · максимальный шанс ×5`
                  : `Цель: ${goalDays} дн. · до шанса ×${nextMilestone.multiplier} осталось ${remainingDays} дн.`}
              </Text>

              <ButtonLink
                title="Найти кассу рядом"
                variant="primary"
                onPress={() => router.push('/map')}
              />
            </View>
          </FadeInItem>

          {/* Карточка «Шанс выигрыша» */}
          <FadeInItem delay={60}>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.card}
              onPress={() => router.push('/streak')}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Шанс выигрыша</Text>
                <View style={styles.greenPill}>
                  <Text style={styles.greenPillText}>×{multiplier} · {chanceText}%</Text>
                </View>
              </View>

              <View style={styles.segmentsRow}>
                {[1, 2, 3, 4, 5].map((seg) => {
                  const active = seg <= multiplier;
                  return (
                    <View key={seg} style={[styles.segment, active && styles.segmentActive]}>
                      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>×{seg}</Text>
                    </View>
                  );
                })}
              </View>

              <Text style={styles.cardHint}>Растёт за серию оплат улыбкой</Text>
            </TouchableOpacity>
          </FadeInItem>

          {/* Испытания и Достижения */}
          <FadeInItem delay={110}>
            <View style={styles.quickRow}>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.card, styles.quickCard]}
                onPress={() => router.push('/trials')}
              >
                <View style={styles.quickHead}>
                  <View style={styles.quickIconBox}>
                    <Image source={require('@/assets/icons/svgs/target.svg')} style={styles.quickIcon} contentFit="contain" />
                  </View>
                  <Text style={styles.quickTitle} numberOfLines={1}>Испытания</Text>
                  <Text style={styles.chevron}>›</Text>
                </View>
                <Text style={styles.quickSub} numberOfLines={1}>
                  {trialsDone} из {trials.length} · купоны
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.card, styles.quickCard]}
                onPress={() => router.push('/achievements')}
              >
                <View style={styles.quickHead}>
                  <View style={styles.quickIconBox}>
                    <Image source={require('@/assets/icons/svgs/cup.svg')} style={styles.quickIcon} contentFit="contain" />
                  </View>
                  <Text style={styles.quickTitle} numberOfLines={1}>Достижения</Text>
                  <Text style={styles.chevron}>›</Text>
                </View>
                <Text style={styles.quickSub} numberOfLines={1}>
                  {achEarned} из {achievements.length} открыто
                </Text>
              </TouchableOpacity>
            </View>
          </FadeInItem>

          {/* Счастливый чек */}
          <FadeInItem delay={160}>
            <View style={[styles.card, styles.happyCheckCard]}>
              <View style={styles.happyCheckTextCol}>
                <Text style={styles.happyCheckTitle}>Счастливый чек</Text>
                <Text style={styles.happyCheckDesc}>
                  Верните до 2 000 бонусов Спасибо за покупку
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.howItWorksBtn}
                  onPress={() => setDetail({ title: 'Счастливый чек', body: happyBody })}
                >
                  <Text style={styles.howItWorksText}>Как это работает →</Text>
                </TouchableOpacity>
              </View>
              <Image source={require('@/assets/icons/svgs/verity.svg')} style={styles.coinIllustration} contentFit="contain" />
            </View>
          </FadeInItem>

          {/* Последние оплаты */}
          <FadeInItem delay={210}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Последние оплаты</Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() =>
                  setDetail({
                    title: 'История оплат',
                    body:
                      payments
                        .map((item) => `${item.title} · ${item.amount}\n${item.meta} · ${item.statusInfo.label}`)
                        .join('\n\n') || 'Покупок пока нет',
                  })
                }
              >
                <Text style={styles.allLink}>Все ›</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.paymentsCard}>
              {payments.length === 0 ? (
                <Text style={styles.emptyPayments}>Покупок пока нет</Text>
              ) : (
                payments.slice(0, 3).map((item, idx) => (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() =>
                      setDetail({
                        title: item.title,
                        body: [item.meta, item.amount, item.statusInfo.label].join('\n'),
                      })
                    }
                    key={item.id}
                    style={[
                      styles.paymentRow,
                      idx < Math.min(payments.length, 3) - 1 && styles.paymentDivider,
                    ]}
                  >
                    <CategoryIcon category={item.category} size={38} />
                    <View style={styles.paymentMain}>
                      <Text style={styles.paymentTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.paymentMeta} numberOfLines={1}>{item.meta}</Text>
                    </View>
                    <View style={styles.paymentRight}>
                      <Text style={[styles.paymentAmount, item.refunded && styles.paymentAmountRefunded]}>
                        {item.amount}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: item.statusInfo.bg },
                          item.statusInfo.border
                            ? { borderWidth: 1, borderColor: item.statusInfo.border }
                            : undefined,
                        ]}
                      >
                        <Text style={[styles.statusPillText, { color: item.statusInfo.text }]} numberOfLines={1}>
                          {item.statusInfo.label}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </FadeInItem>

          <DetailSheet detail={detail} onClose={() => setDetail(null)} />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const greenAccent = '#148F2C';

const cardShadow = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  shadowColor: '#0F2A22',
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F3F3' },
  safeArea: { flex: 1, zIndex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 100 },
  loadingWrap: { flex: 1, padding: 18, justifyContent: 'center', zIndex: 1 },
  loadingText: { fontFamily: fontRegular, fontSize: 15, color: '#102B25' },
  smallIcon: { width: 17, height: 17 },

  inboxList: { gap: 8, marginBottom: 10 },

  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  pageTitle: { fontFamily: fontBold, fontSize: 26, color: '#000000' },
  weekDates: { fontFamily: fontRegular, fontSize: 13, color: '#38534A' },

  card: {
    ...cardShadow,
    padding: 13,
    marginBottom: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streakTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fireBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontFamily: fontBold, fontSize: 16.5, color: '#102B25' },
  goalChip: {
    backgroundColor: '#E6F4EA',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  goalChipText: { fontFamily: fontBold, fontSize: 11.5, color: greenAccent },

  weekTrack: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 9,
  },
  dayDot: {
    flex: 1,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#EDF2EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotDone: {
    backgroundColor: greenAccent,
  },
  streakHint: {
    fontFamily: fontRegular,
    fontSize: 12.5,
    color: '#506761',
    marginTop: 7,
  },

  greenPill: {
    backgroundColor: '#E6F4EA',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  greenPillText: { fontFamily: fontBold, fontSize: 11.5, color: greenAccent },

  segmentsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  segment: {
    flex: 1,
    height: 28,
    borderRadius: 9,
    backgroundColor: '#E6ECE8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: greenAccent,
  },
  segmentText: {
    fontFamily: fontBold,
    fontSize: 12.5,
    color: '#506761',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  cardHint: {
    fontFamily: fontRegular,
    fontSize: 12,
    color: '#506761',
    marginTop: 6,
  },

  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickCard: {
    flex: 1,
    padding: 12,
  },
  quickHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  quickIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIcon: { width: 16, height: 16 },
  quickTitle: { fontFamily: fontBold, fontSize: 14, color: '#102B25', flex: 1 },
  quickSub: { fontFamily: fontRegular, fontSize: 12, color: '#506761', marginTop: 5 },
  chevron: { fontFamily: fontBold, fontSize: 18, color: greenAccent },

  happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  happyCheckTextCol: { flex: 1, paddingRight: 10 },
  happyCheckTitle: { fontFamily: fontBold, fontSize: 18, color: '#102B25', marginBottom: 2 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 12, lineHeight: 16, color: '#45665B', marginBottom: 5 },
  howItWorksBtn: { alignSelf: 'flex-start' },
  howItWorksText: { fontFamily: fontBold, fontSize: 13, color: '#102B25' },
  coinIllustration: { width: 68, height: 56 },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
    marginBottom: 8,
  },
  sectionTitle: { fontFamily: fontBold, fontSize: 19, color: '#000000' },
  allLink: { fontFamily: fontBold, fontSize: 14, color: greenAccent },

  paymentsCard: {
    ...cardShadow,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  emptyPayments: {
    fontFamily: fontRegular,
    fontSize: 14,
    color: '#506761',
    paddingVertical: 16,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  paymentDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  paymentMain: { flex: 1 },
  paymentTitle: { fontFamily: fontBold, fontSize: 14.5, color: '#102B25' },
  paymentMeta: { fontFamily: fontRegular, fontSize: 12, color: '#64748B', marginTop: 1 },
  paymentRight: { alignItems: 'flex-end', gap: 3 },
  paymentAmount: { fontFamily: fontBold, fontSize: 14.5, color: '#102B25' },
  paymentAmountRefunded: { color: '#94A3B8', textDecorationLine: 'line-through' },
  statusPill: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusPillText: { fontFamily: fontBold, fontSize: 10.5 },
});

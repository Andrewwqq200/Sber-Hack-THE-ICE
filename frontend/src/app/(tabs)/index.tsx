import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';

import { ThemedView } from '@/components/themed-view';
import { DetailSheet } from '@/components/demo-ui';
import { FadeInItem, NotificationBanner, triggerHaptic } from '@/components/Motion';
import { useSession } from '@/services/session';
import {
  dayCount,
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
import { HomeSkeleton } from '@/components/ui/Skeleton';
import { TopBar } from '@/components/ui/TopBar';

type PaymentStatusKind = 'refunded' | 'pending' | 'counted' | 'streak' | 'card';

const STATUS_STYLE: Record<PaymentStatusKind, { bg: string; border?: string; text: string; label: string }> = {
  refunded: { bg: '#FEE2E2', text: '#DC2626', label: 'Возврат' },
  pending: { bg: '#FEF9C3', border: '#FDE047', text: '#A16207', label: 'В обработке' },
  counted: { bg: '#DCFCE7', text: '#15803D', label: 'Учтено' },
  streak: { bg: '#E0F2FE', text: '#0369A1', label: 'Серия' },
  card: { bg: '#F1F5F9', text: '#64748B', label: 'Картой' },
};

const GAUGE_ARC_LEN = Math.PI * 44; // r = 44

function ChanceGauge({ multiplier, chanceText }: { multiplier: number; chanceText: string }) {
  const activeLen = Math.max(0, Math.min(1, multiplier / 5)) * GAUGE_ARC_LEN;

  return (
    <View style={styles.gaugeWrap}>
      <Svg width={116} height={74} viewBox="0 0 116 74" fill="none">
        <Defs>
          <SvgLinearGradient id="chanceGaugeGrad" x1="14" y1="58" x2="102" y2="20" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#148F2C" />
            <Stop offset="1" stopColor="#8CF436" />
          </SvgLinearGradient>
        </Defs>
        <Path
          d="M 14 58 A 44 44 0 0 1 102 58"
          stroke="#E6ECE8"
          strokeWidth={10}
          strokeLinecap="round"
        />
        <Path
          d="M 14 58 A 44 44 0 0 1 102 58"
          stroke="url(#chanceGaugeGrad)"
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={`${activeLen} ${GAUGE_ARC_LEN}`}
        />
      </Svg>
      <View style={styles.gaugeValueOverlay} pointerEvents="none">
        <Text style={styles.gaugeMult}>×{multiplier}</Text>
      </View>
      <View style={styles.gaugePercentPill}>
        <Text style={styles.gaugePercentText}>{chanceText}%</Text>
      </View>
    </View>
  );
}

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
        <SafeAreaView style={styles.safeArea}>
          {error ? (
            <View style={styles.errorWrap}>
              <View style={styles.errorCard}>
                <Text style={styles.loadingText} accessibilityRole="alert">{error}</Text>
                <ButtonLink title="Повторить" onPress={() => void refresh()} />
              </View>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
              <HomeSkeleton />
            </ScrollView>
          )}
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
  const connectedSegments = filledWeekDays <= 1 ? 0 : Math.min(6, filledWeekDays - 1);
  const progressLinePct = (connectedSegments / 6) * 100;

  const trials = home.trials ?? [];
  const trialsDone = trials.filter((t) => t.done).length;
  const previewTrial = trials.find((t) => !t.claimed) ?? trials[0];
  const trialPreviewText = previewTrial?.couponShop && previewTrial?.couponDiscount
    ? `${previewTrial.couponShop} ${previewTrial.couponDiscount}`
    : `${trialsDone} из ${trials.length}`;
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
              {startDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} –{' '}
              {endDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            </Text>
          </View>

          {/* Блок 1: Тёмный дофаминовый Hero «Серия оплат» */}
          <FadeInItem delay={0}>
            <View style={styles.heroWrap}>
              <LinearGradient
                colors={['#0E2920', '#144331']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroCard}
              >
                <View pointerEvents="none" style={styles.heroGlow} />

                <View style={styles.heroTopRow}>
                  <View>
                    <Text style={styles.heroOverline}>Серия оплат</Text>
                    <Text style={styles.heroStreakNum}>{dayCount(streak)}</Text>
                  </View>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.heroGoalBadge}
                    onPress={() => router.push('/streak')}
                  >
                    <Text style={styles.heroGoalText}>Цель {goalDays} дн. ›</Text>
                  </TouchableOpacity>
                </View>

                {/* Connected Node Timeline */}
                <View style={styles.timelineWrap}>
                  <View style={styles.timelineTrackBg} />
                  <View style={[styles.timelineTrackFill, { width: `${progressLinePct}%` }]} />
                  <View style={styles.timelineNodesRow}>
                    {Array.from({ length: 7 }).map((_, idx) => {
                      const done = idx < filledWeekDays;
                      const current = idx === filledWeekDays && filledWeekDays < 7;
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.nodeCircle,
                            done ? styles.nodeDone : current ? styles.nodeCurrent : styles.nodeFuture,
                          ]}
                        >
                          {done ? (
                            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                              <Path
                                d="M5.5 12.5L10 17L18.5 7.5"
                                stroke="#FFFFFF"
                                strokeWidth={2.8}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </Svg>
                          ) : (
                            <Text style={[styles.nodeNum, current && styles.nodeNumCurrent]}>
                              {idx + 1}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>

                <Text style={styles.heroHint}>
                  {multiplier >= 5 || !nextMilestone
                    ? `Максимальный шанс ×5 в Счастливом чеке`
                    : `Ещё ${dayCount(remainingDays)} до шанса ×${nextMilestone.multiplier}`}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Найти кассу рядом"
                  style={({ pressed }) => [styles.heroCta, pressed && styles.heroCtaPressed]}
                  onPress={() => {
                    triggerHaptic('light');
                    router.push('/map');
                  }}
                >
                  <Text style={styles.heroCtaText}>Найти кассу рядом</Text>
                </Pressable>
              </LinearGradient>
            </View>
          </FadeInItem>

          {/* Блок 2: Плашка ясной выгоды «За каждую улыбку от 150 ₽» */}
          <FadeInItem delay={50}>
            <View style={styles.benefitCard}>
              <Text style={styles.benefitOverline}>За каждую оплату улыбкой от 150 ₽</Text>
              <View style={styles.benefitScaleRow}>
                <View style={styles.benefitCol}>
                  <Text style={styles.benefitValue}>+50</Text>
                  <Text style={styles.benefitLabel}>очков лиги</Text>
                </View>
                <View style={styles.benefitDivider} />
                <View style={styles.benefitCol}>
                  <Text style={styles.benefitValue}>до 2 000 ₽</Text>
                  <Text style={styles.benefitLabel}>шанс на чек</Text>
                </View>
                <View style={styles.benefitDivider} />
                <View style={styles.benefitCol}>
                  <Text style={styles.benefitValue}>Купоны</Text>
                  <Text style={styles.benefitLabel}>Купер · Еда</Text>
                </View>
              </View>
            </View>
          </FadeInItem>

          {/* Блок 3: Уникальный визуал «Счастливый чек и шанс» (180° SVG-спидометр) */}
          <FadeInItem delay={95}>
            <View style={styles.luckyCard}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Шанс выигрыша ×${multiplier}, ${chanceText}%`}
                onPress={() => router.push('/streak')}
                activeOpacity={0.8}
              >
                <ChanceGauge multiplier={multiplier} chanceText={chanceText} />
              </TouchableOpacity>

              <View style={styles.luckyInfoCol}>
                <Text style={styles.luckyTitle}>Счастливый чек</Text>
                <Text style={styles.luckyDesc}>
                  Возврат до 2 000 Спасибо за покупку
                </Text>
                <Text style={styles.luckyMilestone}>
                  {multiplier < 5 && nextMilestone
                    ? `${nextMilestone.days} дн. серии: шанс ×${nextMilestone.multiplier}`
                    : 'Максимальный шанс ×5'}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.howItWorksBtn}
                  onPress={() => setDetail({ title: 'Счастливый чек', body: happyBody })}
                >
                  <Text style={styles.howItWorksText}>Как это работает ›</Text>
                </TouchableOpacity>
              </View>
            </View>
          </FadeInItem>

          {/* Блок 4: Компактная строка Испытания | Достижения */}
          <FadeInItem delay={140}>
            <View style={styles.quickRow}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.quickCard}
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
                  {trialPreviewText}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={styles.quickCard}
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
                  {achEarned} из {achievements.length}
                </Text>
              </TouchableOpacity>
            </View>
          </FadeInItem>

          {/* Блок 5: Последние оплаты */}
          <FadeInItem delay={185}>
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
const fontSemi = 'OpenSans_600SemiBold';
const fontRegular = 'OpenSans_400Regular';
const greenAccent = '#148F2C';

const flatCard = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(15,42,34,0.06)',
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F4F3' },
  safeArea: { flex: 1, zIndex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 100 },
  errorWrap: { flex: 1, padding: 16, justifyContent: 'center', zIndex: 1 },
  errorCard: { ...flatCard, padding: 18 },
  loadingText: { fontFamily: fontRegular, fontSize: 15, color: '#102B25' },

  inboxList: { gap: 8, marginBottom: 10 },

  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  pageTitle: { fontFamily: fontBold, fontSize: 26, color: '#102B25' },
  weekDates: { fontFamily: fontRegular, fontSize: 13, color: '#38534A' },

  // Блок 1 — Dark Hero
  heroWrap: {
    borderRadius: 24,
    marginBottom: 10,
    shadowColor: '#0E2920',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  heroCard: {
    borderRadius: 24,
    padding: 16,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    top: -46,
    right: -32,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#22C55E22',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroOverline: {
    fontFamily: fontSemi,
    fontSize: 12.5,
    color: '#A7D7C2',
  },
  heroStreakNum: {
    fontFamily: fontBold,
    fontSize: 30,
    lineHeight: 35,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  heroGoalBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(140,244,54,0.28)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroGoalText: {
    fontFamily: fontBold,
    fontSize: 12,
    color: '#E2FBE8',
    fontVariant: ['tabular-nums'],
  },

  timelineWrap: {
    marginTop: 14,
    justifyContent: 'center',
    position: 'relative',
  },
  timelineTrackBg: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  timelineTrackFill: {
    position: 'absolute',
    left: 14,
    height: 2,
    backgroundColor: '#22C55E',
  },
  timelineNodesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nodeCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: {
    backgroundColor: '#22C55E',
  },
  nodeCurrent: {
    backgroundColor: '#0E2920',
    borderWidth: 2.5,
    borderColor: '#8CF436',
  },
  nodeFuture: {
    backgroundColor: '#224538',
  },
  nodeNum: {
    fontFamily: fontBold,
    fontSize: 11.5,
    color: '#A7D7C2',
    fontVariant: ['tabular-nums'],
  },
  nodeNumCurrent: {
    color: '#8CF436',
  },
  heroHint: {
    fontFamily: fontRegular,
    fontSize: 12.5,
    color: '#A7D7C2',
    marginTop: 11,
  },
  heroCta: {
    backgroundColor: '#21A038',
    borderRadius: 16,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  heroCtaPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  heroCtaText: {
    fontFamily: fontBold,
    fontSize: 15,
    color: '#FFFFFF',
  },

  // Блок 2 — Плашка ясной выгоды
  benefitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  benefitOverline: {
    fontFamily: fontSemi,
    fontSize: 11.5,
    color: '#506761',
    marginBottom: 8,
  },
  benefitScaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  benefitCol: {
    flex: 1,
    alignItems: 'flex-start',
  },
  benefitDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(15,42,34,0.08)',
    marginHorizontal: 10,
  },
  benefitValue: {
    fontFamily: fontBold,
    fontSize: 15,
    color: '#102B25',
    fontVariant: ['tabular-nums'],
  },
  benefitLabel: {
    fontFamily: fontRegular,
    fontSize: 11.5,
    color: '#506761',
    marginTop: 1,
  },

  // Блок 3 — Спидометр + Счастливый чек
  luckyCard: {
    ...flatCard,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    marginBottom: 10,
  },
  gaugeWrap: {
    width: 116,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  gaugeValueOverlay: {
    position: 'absolute',
    top: 30,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  gaugeMult: {
    fontFamily: fontBold,
    fontSize: 21,
    color: '#102B25',
    fontVariant: ['tabular-nums'],
  },
  gaugePercentPill: {
    marginTop: -6,
    backgroundColor: '#E6F4EA',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  gaugePercentText: {
    fontFamily: fontBold,
    fontSize: 11.5,
    color: greenAccent,
    fontVariant: ['tabular-nums'],
  },
  luckyInfoCol: {
    flex: 1,
  },
  luckyTitle: {
    fontFamily: fontBold,
    fontSize: 17,
    color: '#102B25',
  },
  luckyDesc: {
    fontFamily: fontRegular,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#45665B',
    marginTop: 2,
  },
  luckyMilestone: {
    fontFamily: fontSemi,
    fontSize: 12,
    color: '#102B25',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  howItWorksBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  howItWorksText: {
    fontFamily: fontBold,
    fontSize: 13,
    color: greenAccent,
  },

  // Блок 4 — Испытания | Достижения
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  quickCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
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

  // Блок 5 — Последние оплаты
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
    marginBottom: 8,
  },
  sectionTitle: { fontFamily: fontBold, fontSize: 19, color: '#102B25' },
  allLink: { fontFamily: fontBold, fontSize: 14, color: greenAccent },

  paymentsCard: {
    ...flatCard,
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
  paymentAmount: {
    fontFamily: fontBold,
    fontSize: 14.5,
    color: '#102B25',
    fontVariant: ['tabular-nums'],
  },
  paymentAmountRefunded: { color: '#94A3B8', textDecorationLine: 'line-through' },
  statusPill: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusPillText: { fontFamily: fontBold, fontSize: 10.5 },
});

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { DetailSheet } from '@/components/demo-ui';
import { TopBar } from '@/components/TopBar';
import {
  RewardCelebrationModal,
  ShimmerCard,
  SwipeCardCarousel,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { useSession } from '@/services/session';
import { showSystemNotice } from '@/services/notifications';
import {
  claimAchievement,
  claimChallenge,
  claimStreak,
  demoId,
  formatBonuses,
  loadHome,
  paymentDate,
  rubles,
  submitPayment,
  type Achievement,
  type Dashboard,
  type Method,
  type PaymentNotice,
} from '@/api/home';
import { ButtonLink } from '@/components/ui/button/Button';
import { ProgressCircle } from '@/components/ui/progressCircle/ProgressCircle';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';

function ProgressRow({ label, valueText, progress }: { label: string; valueText: string; progress: number }) {
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View style={styles.progressBlock}>
      <View style={styles.rowBetween}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressValue}>{valueText}</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${clamped * 100}%` }]} />
      </View>
    </View>
  );
}

function shopIconSource(shop: string) {
  const s = shop.toLowerCase();
  if (s.includes('кофе')) return require('@/assets/icons/svgs/coffee.svg');
  if (s.includes('аптек')) return require('@/assets/icons/svgs/pharmacy.svg');
  return require('@/assets/icons/svgs/market.svg');
}

function achievementVisual(ach: Achievement) {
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

export default function HomeScreen() {
  const { syncFromDashboard } = useSession();
  const [home, setHome] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const [notice, setNotice] = useState<PaymentNotice | null>(null);
  const [celebration, setCelebration] = useState<{
    title: string;
    headline: string;
    subtitle: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const pending = useRef<Partial<Record<Method, string>>>({});
  const shown = useRef(new Set<string>());
  const locked = useRef(false);

  async function runAction(
    action?: Method | 'claim' | { streakDays: number } | { achievementCode: string; title: string; reward: number }
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      let result: Dashboard;
      if (action === 'claim') {
        result = await claimChallenge();
        setCelebration({
          title: 'Задание выполнено!',
          headline: 'Шанс ×3',
          subtitle: '+50 очков в мини-лигу на эту неделю',
          actionLabel: 'Смотреть место в лиге',
          onAction: () => {
            setCelebration(null);
            router.navigate('/league');
          },
        });
      } else if (typeof action === 'object' && action !== null && 'streakDays' in action) {
        const prevBalance = home?.bonusBalance ?? 0;
        result = await claimStreak(action.streakDays);
        const gained = Math.max(0, result.bonusBalance - prevBalance);
        setCelebration({
          title: 'Награда за серию!',
          headline: `+${formatBonuses(gained)} Спасибо`,
          subtitle: `Серия ${action.streakDays} дн. подряд — бонусы уже на балансе`,
          actionLabel: 'Открыть бонусы',
          onAction: () => {
            setCelebration(null);
            router.navigate('/bonuses');
          },
        });
      } else if (typeof action === 'object' && action !== null && 'achievementCode' in action) {
        result = await claimAchievement(action.achievementCode);
        setCelebration({
          title: 'Достижение открыто!',
          headline: `+${formatBonuses(action.reward)} Спасибо`,
          subtitle: action.title,
          actionLabel: 'Все достижения',
          onAction: () => {
            setCelebration(null);
            router.push('/achievements');
          },
        });
      } else if (action) {
        const id = (pending.current[action] ??= demoId());
        result = await submitPayment(id, action);
        delete pending.current[action];
        hapticTap(action === 'smile' ? 'success' : 'light');
        if (result.notification && !shown.current.has(result.notification.id)) {
          shown.current.add(result.notification.id);
          setNotice(result.notification);
          void showSystemNotice(result.notification).catch(() => undefined);
        }
      } else {
        result = await loadHome();
      }
      setHome(result);
      syncFromDashboard(result);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось связаться с API');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadHome().then(
        (data) => {
          if (active) {
            setHome(data);
            syncFromDashboard(data);
          }
        },
        () => {
          if (active) setError('Не удалось подключиться к серверу');
        }
      );
      return () => {
        active = false;
      };
    }, [syncFromDashboard])
  );

  if (!home) {
    return (
      <ThemedView style={styles.container}>
        <GradientCard />
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.scrollContent}>
            <TopBar />
            {error ? (
              <View style={styles.mainContainer}>
                <Text style={styles.cardTitle}>{error}</Text>
                <ButtonLink title="Повторить" onPress={() => runAction()} />
              </View>
            ) : (
              <>
                <ShimmerCard height={180} />
                <ShimmerCard height={150} />
                <ShimmerCard height={160} />
              </>
            )}
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const payments = home.history.map((row) => ({
    id: row.id,
    title: row.shop,
    icon: <Image source={shopIconSource(row.shop)} style={{ width: 20, height: 20 }} contentFit="contain" />,
    meta: paymentDate(row.paidAt) + ' · ' + (row.method === 'smile' ? 'Улыбкой' : 'Картой'),
    amount: rubles(row.amount),
    status: row.pending
      ? 'Чек выиграл · 14 дн.'
      : row.method === 'card'
        ? 'Без очков'
        : row.amount < 15000
          ? 'Серия сохранена'
          : 'Учтено',
  }));

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 6);
  const endDate = new Date();

  const claimableStreak = home.streakMilestones.find((m) => m.canClaim);
  const nextStreak = home.streakMilestones.find((m) => !m.reached);

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <TopBar
            bonusBalance={home.bonusBalance}
            multiplier={home.multiplier}
            hasPending={home.pendingBonuses > 0 || home.canClaim || !!claimableStreak}
          />

          <View style={[styles.rowBetween, { marginBottom: 12 }]}>
            <Text style={styles.pageTitle}>Моя неделя</Text>
            <Text style={styles.dateRange}>
              {startDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} —{' '}
              {endDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            </Text>
          </View>

          {/* Доля улыбок за неделю */}
          <Animated.View entering={FadeInDown.duration(260)} style={styles.mainCard}>
            <Text style={styles.containerTitle}>Доля улыбок за неделю</Text>
            <View style={styles.weekRow}>
              <ProgressCircle valueText={home.percent + '%'} progress={home.percent / 100} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bigCounter}>{home.smiles} из {home.total} оплат</Text>
                <Text style={styles.mutedText}>улыбкой за 7 дней</Text>
                <View style={styles.badgeRow}>
                  <View style={styles.badge}>
                    <Image source={require('@/assets/icons/svgs/fire.svg')} style={styles.badgeIcon} contentFit="contain" />
                    <Text style={styles.badgeText}>{home.streak} дн. подряд</Text>
                  </View>
                  <View style={[styles.badge, home.multiplier >= 3 && styles.badgeGold]}>
                    <Image source={require('@/assets/icons/svgs/bolt.svg')} style={styles.badgeIcon} contentFit="contain" />
                    <Text style={styles.badgeText}>
                      ×{home.multiplier} · {(0.5 * home.multiplier).toFixed(1).replace('.', ',')}%
                    </Text>
                  </View>
                </View>
              </View>
            </View>
            <ButtonLink
              title="Найти кассу рядом"
              variant="primary"
              onPress={() => {
                hapticTap('light');
                router.navigate('/map');
              }}
              style={{ width: '100%' }}
            />
          </Animated.View>

          {/* Панель серии оплат и наград */}
          <Animated.View entering={FadeInDown.delay(60).duration(260)} style={styles.streakCard}>
            <View style={styles.rowBetween}>
              <View style={styles.streakHeaderLeft}>
                <View style={styles.fireCircle}>
                  <Image source={require('@/assets/icons/svgs/fire.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                </View>
                <View>
                  <Text style={styles.cardTitle}>Серия оплат · {home.streak} дн.</Text>
                  <Text style={styles.mutedSmall}>
                    {claimableStreak
                      ? `Заберите +${formatBonuses(claimableStreak.rewardBonuses)} Спасибо`
                      : nextStreak
                        ? `До ${nextStreak.rewardLabel} Спасибо: ещё ${nextStreak.days - home.streak} дн.`
                        : 'Максимальная серия недели!'}
                  </Text>
                </View>
              </View>
              <View style={[styles.pillGreen, claimableStreak && styles.pillBright]}>
                <Text style={[styles.pillGreenText, claimableStreak && { color: '#FFFFFF' }]}>
                  {claimableStreak ? 'Награда!' : 'До +40'}
                </Text>
              </View>
            </View>

            {/* 7-дневная дорожка */}
            <View style={styles.daysTrack}>
              {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                const done = home.streak >= day;
                const milestone = home.streakMilestones.find((m) => m.days === day);
                return (
                  <View key={day} style={styles.dayCol}>
                    <View
                      style={[
                        styles.dayDot,
                        done && styles.dayDotDone,
                        milestone?.canClaim && styles.dayDotReward,
                      ]}
                    >
                      <Text style={[styles.dayNum, (done || milestone?.canClaim) && styles.dayNumDone]}>
                        {done ? '✓' : day}
                      </Text>
                    </View>
                    <Text style={styles.dayLabel}>
                      {milestone && milestone.days > 1 ? milestone.rewardLabel.split(' ')[0] : `${day}д`}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Карточки наград за серию */}
            <View style={styles.milestonesRow}>
              {home.streakMilestones
                .filter((m) => m.days > 1)
                .map((m) => (
                  <Pressable
                    key={m.days}
                    disabled={!m.canClaim || busy}
                    onPress={() => {
                      hapticTap('medium');
                      void runAction({ streakDays: m.days });
                    }}
                    style={[
                      styles.milestoneBox,
                      m.canClaim && styles.milestoneClaimable,
                      m.claimed && styles.milestoneClaimed,
                    ]}
                  >
                    <Text style={styles.milestoneDays}>{m.days === 3 ? '3 дня' : `${m.days} дней`}</Text>
                    <Text style={styles.milestoneReward}>{m.rewardLabel}</Text>
                    <View
                      style={[
                        styles.milestoneStatusPill,
                        m.canClaim && styles.milestoneBtnActive,
                        m.claimed && styles.milestoneBtnDone,
                      ]}
                    >
                      <Text
                        style={[
                          styles.milestoneStatusText,
                          m.canClaim && { color: '#FFFFFF' },
                          m.claimed && { color: '#148F2C' },
                        ]}
                      >
                        {m.claimed ? 'Получено' : m.canClaim ? 'Забрать' : `Ещё ${m.days - home.streak} д.`}
                      </Text>
                    </View>
                  </Pressable>
                ))}
            </View>
          </Animated.View>

          {/* Задание недели */}
          <Text style={styles.sectionHeading}>Задание недели</Text>
          <View style={styles.challengeCard}>
            <View style={styles.challengeTop}>
              <View style={styles.challengeLeft}>
                <View style={styles.targetIconBox}>
                  <Image source={require('@/assets/icons/svgs/target.svg')} style={styles.smallIcon} contentFit="contain" />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.cardTitle}>Челлендж «7 дней»</Text>
                  <Text style={styles.mutedSmall}>
                    {home.challengeClaimed
                      ? 'Выполнено на этой неделе'
                      : `${Number(home.shareMet) + Number(home.qualified >= 5)} из 2 условий`}
                  </Text>
                </View>
              </View>
            </View>

            <ProgressRow label="Доля улыбок от 70%" valueText={home.percent + '%'} progress={home.percent / 70} />
            <ProgressRow label="5 покупок от 150 ₽" valueText={Math.min(home.qualified, 5) + ' из 5'} progress={home.qualified / 5} />

            <View style={styles.challengeFooter}>
              <View style={styles.rewardRow}>
                <Image source={require('@/assets/icons/svgs/gift.svg')} style={{ width: 18, height: 18, marginRight: 6 }} contentFit="contain" />
                <Text style={styles.boldDarkText}>Шанс ×3 и 50 очков</Text>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                disabled={busy}
                style={[styles.rulesButton, home.canClaim && styles.rulesButtonReady]}
                onPress={() => {
                  hapticTap('medium');
                  if (home.canClaim) void runAction('claim');
                  else
                    setDetail({
                      title: home.challengeClaimed ? 'Награда получена' : 'Условия задания',
                      body: home.challengeClaimed
                        ? 'Шанс ×3 и 50 очков уже начислены на эту неделю.'
                        : 'Оплатите улыбкой от 70% покупок за неделю и сделайте 5 оплат от 150 ₽.',
                    });
                }}
              >
                <Text style={[styles.rulesButtonText, home.canClaim && { color: '#FFFFFF' }]}>
                  {home.challengeClaimed ? 'Получено ✓' : home.canClaim ? 'Забрать' : 'Условия'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Достижения (свайп-карусель) */}
          <View style={[styles.rowBetween, { marginTop: 6, marginBottom: 8 }]}>
            <Text style={[styles.sectionHeading, { marginBottom: 0 }]}>Достижения</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                hapticTap('light');
                router.push('/achievements');
              }}
            >
              <Text style={styles.allLink}>Все →</Text>
            </TouchableOpacity>
          </View>

          <SwipeCardCarousel
            data={home.achievements}
            cardWidth={154}
            gap={10}
            keyExtractor={(a) => a.code}
            renderItem={(ach) => {
              const vis = achievementVisual(ach);
              const canTake = ach.unlocked && !ach.claimed;
              return (
                <Pressable
                  disabled={busy}
                  onPress={() => {
                    hapticTap(canTake ? 'medium' : 'light');
                    if (canTake) {
                      void runAction({
                        achievementCode: ach.code,
                        title: ach.title,
                        reward: ach.rewardBonuses,
                      });
                    } else {
                      router.push('/achievements');
                    }
                  }}
                  style={[styles.achCard, !ach.unlocked && styles.achLocked]}
                >
                  <View style={[styles.achIconBox, { backgroundColor: ach.unlocked ? vis.bg : '#F1F5F9' }]}>
                    <Image
                      source={ach.unlocked ? vis.src : require('@/assets/icons/svgs/lock.svg')}
                      style={{ width: 22, height: 22 }}
                      contentFit="contain"
                    />
                  </View>
                  <Text style={styles.achTitle} numberOfLines={1}>{ach.title}</Text>
                  <Text style={styles.achReward}>+{formatBonuses(ach.rewardBonuses)} Спасибо</Text>
                  <View style={[styles.achPill, canTake && styles.achPillReady, ach.claimed && styles.achPillDone]}>
                    <Text
                      style={[
                        styles.achPillText,
                        canTake && { color: '#FFFFFF' },
                        ach.claimed && { color: '#148F2C' },
                      ]}
                    >
                      {ach.claimed ? 'Открыто ✓' : canTake ? 'Забрать' : `${ach.progress}/${ach.target}`}
                    </Text>
                  </View>
                </Pressable>
              );
            }}
          />

          {/* Счастливый чек */}
          <View style={[styles.happyCheckCard, { marginTop: 10 }]}>
            <View style={styles.happyCheckTextCol}>
              <Text style={[styles.cardTitle, { fontSize: 20, marginBottom: 4 }]}>Счастливый чек</Text>
              <Text style={styles.happyCheckDesc}>До 2 000 Спасибо обратно за одну покупку от 150 ₽</Text>
              <TouchableOpacity
                onPress={() =>
                  setDetail({
                    title: 'Счастливый чек',
                    body: 'Каждая оплата улыбкой от 150 ₽ участвует в возврате до 2 000 бонусов Спасибо. Серия повышает шанс до ×3.',
                  })
                }
              >
                <Text style={styles.allLink}>Как это работает →</Text>
              </TouchableOpacity>
            </View>
            <Image source={require('@/assets/icons/svgs/verity.svg')} style={{ width: 84, height: 70 }} contentFit="contain" />
          </View>

          {/* Последние оплаты */}
          <View style={[styles.rowBetween, { marginBottom: 10, marginTop: 4 }]}>
            <Text style={[styles.sectionHeading, { marginBottom: 0 }]}>Последние оплаты</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() =>
                setDetail({
                  title: 'История оплат',
                  body: payments.map((item) => `${item.title} · ${item.amount}\n${item.meta} · ${item.status}`).join('\n\n') || 'Покупок пока нет',
                })
              }
            >
              <Text style={styles.allLink}>Все ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.paymentsCard}>
            {payments.slice(0, 3).map((item, idx) => (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setDetail({ title: item.title, body: [item.meta, item.amount, item.status].join('\n') })}
                key={item.id}
                style={[styles.paymentRow, idx < Math.min(payments.length, 3) - 1 && styles.paymentDivider]}
              >
                <View style={styles.paymentIconBox}>{item.icon}</View>
                <View style={styles.paymentMain}>
                  <Text style={styles.paymentTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.paymentMeta} numberOfLines={1}>{item.meta}</Text>
                </View>
                <View style={styles.paymentRight}>
                  <Text style={styles.paymentAmount}>{item.amount}</Text>
                  <Text style={styles.paymentStatus} numberOfLines={1}>{item.status}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Демо терминала */}
          <View style={styles.demoCard}>
            <Text style={styles.cardTitle}>Быстрая проверка на кассе</Text>
            <Text style={styles.mutedSmall}>Попробуйте оплатить покупку 250 ₽ в демо-режиме</Text>
            <View style={styles.demoBtnRow}>
              <ButtonLink
                title="Улыбкой · 250 ₽"
                disabled={busy}
                onPress={() => runAction('smile')}
                style={{ flex: 1 }}
              />
              <ButtonLink
                title="Картой · 250 ₽"
                variant="outline"
                disabled={busy}
                onPress={() => runAction('card')}
                style={{ flex: 1 }}
              />
            </View>
            {notice && (
              <View style={styles.noticeBox} accessibilityLiveRegion="polite">
                <Text style={styles.boldDarkText}>{notice.title}</Text>
                <Text style={styles.mutedSmall}>{notice.body}</Text>
                <TouchableOpacity onPress={() => setNotice(null)} style={{ marginTop: 6 }}>
                  <Text style={styles.allLink}>Скрыть</Text>
                </TouchableOpacity>
              </View>
            )}
            {!!error && (
              <Text style={styles.errorText} accessibilityRole="alert">
                {error}
              </Text>
            )}
          </View>

          <DetailSheet detail={detail} onClose={() => setDetail(null)} />
          <RewardCelebrationModal
            visible={celebration !== null}
            title={celebration?.title ?? ''}
            headline={celebration?.headline ?? ''}
            subtitle={celebration?.subtitle ?? ''}
            actionLabel={celebration?.actionLabel}
            onAction={celebration?.onAction}
            onClose={() => setCelebration(null)}
          />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontSemi = 'OpenSans_600SemiBold';
const fontRegular = 'OpenSans_400Regular';
const darkInk = '#102B25';
const greenAccent = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 96 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pageTitle: { fontFamily: fontBold, fontSize: 28, color: darkInk },
  dateRange: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  sectionHeading: { fontFamily: fontBold, fontSize: 21, color: darkInk, marginBottom: 10 },
  containerTitle: { fontFamily: fontBold, fontSize: 18, color: darkInk, marginBottom: 12 },
  cardTitle: { fontFamily: fontBold, fontSize: 17, color: darkInk },
  boldDarkText: { fontFamily: fontBold, fontSize: 14, color: darkInk },
  mutedText: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  mutedSmall: { fontFamily: fontRegular, fontSize: 12, color: '#506761', marginTop: 2 },
  allLink: { fontFamily: fontBold, fontSize: 14, color: greenAccent },

  mainCard: {
    padding: 18,
    marginBottom: 14,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0D3B2E',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  mainContainer: {
    padding: 18,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bigCounter: { fontFamily: fontBold, fontSize: 20, color: darkInk },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#E6F3DC',
    borderRadius: 10,
  },
  badgeGold: { backgroundColor: '#FEF3C7' },
  badgeIcon: { width: 13, height: 13, marginRight: 4 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: darkInk },

  streakCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  streakHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 8 },
  fireCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillGreen: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  pillBright: { backgroundColor: greenAccent },
  pillGreenText: { fontFamily: fontBold, fontSize: 12, color: greenAccent },

  daysTrack: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  dayCol: { alignItems: 'center', gap: 4 },
  dayDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotDone: { backgroundColor: greenAccent },
  dayDotReward: { backgroundColor: '#F59E0B' },
  dayNum: { fontFamily: fontBold, fontSize: 13, color: '#64748B' },
  dayNumDone: { color: '#FFFFFF' },
  dayLabel: { fontFamily: fontSemi, fontSize: 11, color: '#506761' },

  milestonesRow: { flexDirection: 'row', gap: 8 },
  milestoneBox: {
    flex: 1,
    backgroundColor: '#F7FAF8',
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  milestoneClaimable: { backgroundColor: '#ECFDF3', borderColor: greenAccent },
  milestoneClaimed: { backgroundColor: '#F4F9F5' },
  milestoneDays: { fontFamily: fontBold, fontSize: 13, color: darkInk },
  milestoneReward: { fontFamily: fontBold, fontSize: 12, color: greenAccent, marginTop: 2 },
  milestoneStatusPill: {
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    width: '100%',
    alignItems: 'center',
  },
  milestoneBtnActive: { backgroundColor: greenAccent },
  milestoneBtnDone: { backgroundColor: '#DCFCE7' },
  milestoneStatusText: { fontFamily: fontBold, fontSize: 11, color: '#475569' },

  challengeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  challengeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  challengeLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  targetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#E6F3DC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  smallIcon: { width: 20, height: 20 },
  progressBlock: { marginBottom: 10 },
  progressLabel: { fontFamily: fontRegular, fontSize: 13, color: '#2B3A35', marginBottom: 5 },
  progressValue: { fontFamily: fontBold, fontSize: 13, color: darkInk, marginBottom: 5 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#E5E7EB', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: greenAccent },
  challengeFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rulesButton: { backgroundColor: '#DCFCE7', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  rulesButtonReady: { backgroundColor: greenAccent },
  rulesButtonText: { fontFamily: fontBold, fontSize: 13, color: '#14532D' },

  achCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  achLocked: { opacity: 0.85 },
  achIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  achTitle: { fontFamily: fontBold, fontSize: 13, color: darkInk, textAlign: 'center' },
  achReward: { fontFamily: fontSemi, fontSize: 11, color: greenAccent, marginTop: 2 },
  achPill: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  achPillReady: { backgroundColor: greenAccent },
  achPillDone: { backgroundColor: '#DCFCE7' },
  achPillText: { fontFamily: fontBold, fontSize: 11, color: '#475569' },

  happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  happyCheckTextCol: { flex: 1, paddingRight: 12 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#506761', marginBottom: 8 },

  paymentsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
  paymentDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  paymentIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentMain: { flex: 1, paddingRight: 8 },
  paymentTitle: { fontFamily: fontBold, fontSize: 15, color: darkInk },
  paymentMeta: { fontFamily: fontRegular, fontSize: 12, color: '#64748B', marginTop: 2 },
  paymentRight: { alignItems: 'flex-end' },
  paymentAmount: { fontFamily: fontBold, fontSize: 15, color: darkInk },
  paymentStatus: { fontFamily: fontRegular, fontSize: 11, color: greenAccent, marginTop: 2 },

  demoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  demoBtnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  noticeBox: {
    marginTop: 12,
    backgroundColor: '#ECFDF3',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  errorText: { marginTop: 10, color: '#B91C1C', fontFamily: fontSemi, fontSize: 13 },
});

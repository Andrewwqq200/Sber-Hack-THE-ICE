import React, { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Avatar, DetailSheet } from '@/components/demo-ui';
import { FadeInItem } from '@/components/Motion';
import { SpasiboBadge } from '@/components/spasibo-badge';
import { useSession } from '@/services/session';
import { showSystemNotice } from '@/services/notifications';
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
import { ProgressCircle } from '@/components/ui/progressCircle/ProgressCircle';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';

interface LinkCardProps {
  icon: number;
  title: string;
  subtitle: string;
  reward?: number;
  onPress: () => void;
}

function LinkCard({ icon, title, subtitle, reward, onPress }: LinkCardProps) {
  return (
    <TouchableOpacity accessibilityRole="button" style={[styles.challengeCard, styles.rowBetween]} onPress={onPress}>
      <View style={styles.challengeLeft}>
        <View style={styles.targetIconBox}>
          <Image source={icon} style={styles.smallIcon} contentFit="contain" />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.challengeSubtitle}>{subtitle}</Text>
        </View>
      </View>
      {reward ? <SpasiboBadge bonus={reward} /> : <Text style={styles.allLink}>Все ›</Text>}
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const { account } = useSession();
  const [home, setHome] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const shownInbox = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    try {
      const data = await loadHome();
      setHome(data);
      setError('');
      for (const item of data.inbox ?? []) {
        if (!shownInbox.current.has(item.id)) {
          shownInbox.current.add(item.id);
          void showSystemNotice({ id: item.id, title: item.title, body: item.body }).catch(() => undefined);
        }
      }
    } catch {
      setError('Не удалось загрузить оплаты. Проверьте подключение к API.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadHome().then(
        (data) => {
          if (!active) return;
          setHome(data);
          setError('');
          for (const item of data.inbox ?? []) {
            if (!shownInbox.current.has(item.id)) {
              shownInbox.current.add(item.id);
              void showSystemNotice({ id: item.id, title: item.title, body: item.body }).catch(() => undefined);
            }
          }
        },
        () => {
          if (active) setError('Не удалось загрузить оплаты. Проверьте подключение к API.');
        }
      );
      return () => {
        active = false;
      };
    }, [])
  );

  async function dismissInbox(item: InboxNotification) {
    setHome((prev) =>
      prev ? { ...prev, inbox: (prev.inbox ?? []).filter((n) => n.id !== item.id) } : prev
    );
    await markNotificationRead(item.id).catch(() => undefined);
  }

  if (!home) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 18 }}>
        <Text>{error || 'Загружаем историю оплат…'}</Text>
        {!!error && <ButtonLink title="Повторить" onPress={() => void refresh()} />}
      </SafeAreaView>
    );
  }

  const payments = home.history.map((row) => ({
    id: row.id,
    title: row.shop,
    icon: <Image source={require('@/assets/icons/svgs/market.svg')} style={{ width: 18, height: 18 }} />,
    meta: paymentDate(row.paidAt) + ' · ' + (row.method === 'smile' ? 'Улыбкой' : 'Картой'),
    amount: rubles(row.amount),
    refunded: !!row.refunded,
    frozen: !row.refunded && row.pending > 0,
    status: row.refunded
      ? 'Возврат'
      : row.pending > 0
      ? `Заморожено · +${formatPending(row.pending)}`
      : row.method === 'card'
      ? 'Оплата картой'
      : row.amount < 15000
      ? 'Серия сохранена'
      : 'Учтено',
  }));

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 6);

  const inboxList = home.inbox ?? [];
  const nextMilestone = home.streakRewards.find((s) => !s.done) ?? home.streakRewards[home.streakRewards.length - 1];
  const streakLabel = nextMilestone
    ? `${dayCount(home.streak)} · цель ${nextMilestone.days} дн. (+${nextMilestone.bonus})`
    : dayCount(home.streak);

  const happyBody = [
    'Оплатите покупку улыбкой от 150 ₽ и участвуйте в еженедельном розыгрыше до 2 000 бонусов Спасибо.',
    'Бонусы замораживаются на 14 дней (защита от возвратов), а затем автоматически зачисляются на баланс. При возврате товара замороженные бонусы сторнируются пропорционально.',
    home.pendingBonuses > 0 ? `Сейчас в обработке: +${formatPending(home.pendingBonuses)} Спасибо.` : null,
    home.lastDraw
      ? `Последний розыгрыш: ${home.lastDraw.winnerName} (${home.lastDraw.shop}) · +${home.lastDraw.prizeBonuses} Спасибо (${home.lastDraw.status === 'credited' ? 'зачислено' : home.lastDraw.status === 'refunded' ? 'возврат' : 'заморожено'}).`
      : null,
  ]
    .filter(Boolean)
    .join('\n\n');

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <GradientCard />
        <SafeAreaView style={styles.safeArea}>
          {/* Хэдер */}
          <View style={[styles.header, styles.rowBetween]}>
            <Text style={styles.headerTitle}>СберУлыбка</Text>
            <View style={styles.headerRight}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Баланс бонусов «Спасибо»: ${home.balance}`}
                style={styles.balance}
                onPress={() => router.push('/bonuses')}
              >
                <Image source={require('@/assets/icons/svgs/spasibo.svg')} style={styles.smallIcon} contentFit="contain" />
                <Text style={styles.balanceText}>{home.balance.toLocaleString('ru-RU')}</Text>
              </Pressable>
              {account && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Мой профиль"
                  onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'me' } })}
                >
                  <Avatar profile={account} size={44} />
                </Pressable>
              )}
            </View>
          </View>

          {inboxList.map((item) => (
            <View key={item.id} style={styles.noticeCard} accessibilityLiveRegion="polite">
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={[styles.challengeSubtitle, { marginTop: 4 }]}>{item.body}</Text>
              <ButtonLink title="Понятно" variant="outline" onPress={() => void dismissInbox(item)} />
            </View>
          ))}

          <View style={[styles.rowBetween, { marginBottom: 12 }]}>
            <Text style={[styles.headerTitle, { marginBottom: 0 }]}>Моя неделя</Text>
            <Text style={styles.data}>
              {startDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} –{' '}
              {endDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
            </Text>
          </View>

          {/* Доля улыбок за неделю */}
          <FadeInItem delay={0}>
            <View style={styles.mainContainer}>
              <View style={{ flex: 1 }}>
                <Text style={styles.containerTitle}>Доля улыбок за неделю</Text>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <ProgressCircle valueText={home.percent + '%'} progress={home.percent / 100} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{home.smiles} из {home.total} оплат</Text>
                    <View style={styles.badgesRow}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Открыть серию оплат"
                        style={styles.badge}
                        onPress={() => router.push('/streak')}
                      >
                        <Image source={require('@/assets/icons/svgs/fire.svg')} style={styles.badgeIcon} contentFit="contain" />
                        <Text style={styles.badgeText}>Серия · {home.streak} дн. ›</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Открыть испытания и множитель"
                        style={styles.badge}
                        onPress={() => router.push('/trials')}
                      >
                        <Image source={require('@/assets/icons/svgs/bolt.svg')} style={styles.badgeIcon} contentFit="contain" />
                        <Text style={styles.badgeText}>
                          Шанс ×{home.multiplier} · {(0.5 * home.multiplier).toFixed(2).replace('.', ',')}% ›
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <ButtonLink
                  title="Найти кассу рядом"
                  variant="primary"
                  onPress={() => router.push('/map')}
                  style={{ width: '100%' }}
                />
              </View>
            </View>
          </FadeInItem>

          {/* Серия, испытания и достижения */}
          <FadeInItem delay={60}>
            <LinkCard
              icon={require('@/assets/icons/svgs/fire.svg')}
              title="Серия"
              subtitle={streakLabel}
              onPress={() => router.push('/streak')}
            />
            <LinkCard
              icon={require('@/assets/icons/svgs/target.svg')}
              title="Испытания"
              subtitle={`Выполнено ${home.trials.filter((item) => item.done).length} из ${home.trials.length}`}
              reward={home.trials.reduce((sum, item) => (item.claimed ? sum : sum + item.bonus), 0)}
              onPress={() => router.push('/trials')}
            />
            <LinkCard
              icon={require('@/assets/icons/svgs/cup.svg')}
              title="Достижения"
              subtitle={`Получено ${home.achievements.filter((item) => item.earned).length} из ${home.achievements.length}`}
              onPress={() => router.push('/achievements')}
            />
          </FadeInItem>

          {/* Счастливый чек */}
          <FadeInItem delay={120}>
            <View style={styles.happyCheckCard}>
              <View style={styles.happyCheckTextCol}>
                <Text style={[styles.cardTitle, { fontSize: 21, marginBottom: 6 }]}>Счастливый чек</Text>
                <Text style={styles.happyCheckDesc}>
                  Верните до 2 000 бонусов{'\n'}Спасибо за одну покупку
                </Text>
                {home.pendingBonuses > 0 && (
                  <View style={styles.frozenPill}>
                    <Text style={styles.frozenPillText}>
                      Заморожено на 14 дн.: +{formatPending(home.pendingBonuses)} Спасибо
                    </Text>
                  </View>
                )}
                {home.lastDraw && (
                  <Text style={styles.lastDrawText} numberOfLines={1}>
                    Недавно: {home.lastDraw.winnerName} · +{home.lastDraw.prizeBonuses} Спасибо
                  </Text>
                )}
                <TouchableOpacity
                  style={styles.howItWorksBtn}
                  onPress={() => setDetail({ title: 'Счастливый чек', body: happyBody })}
                >
                  <Text style={styles.boldDarkText}>Как это работает →</Text>
                </TouchableOpacity>
              </View>

              <View>
                <Image source={require('@/assets/icons/svgs/verity.svg')} style={{ width: 90, height: 74 }} contentFit="contain" />
              </View>
            </View>
          </FadeInItem>

          {/* История */}
          <View style={[styles.rowBetween, { marginBottom: 12, marginTop: 4 }]}>
            <Text style={[styles.headerTitle, { marginBottom: 0 }]}>История</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() =>
                setDetail({
                  title: 'История оплат',
                  body:
                    payments.map((item) => `${item.title} · ${item.amount}\n${item.meta} · ${item.status}`).join('\n\n') ||
                    'Покупок пока нет',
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
                  <Text
                    style={[
                      styles.paymentStatus,
                      item.refunded && { color: '#B91C1C' },
                      item.frozen && { color: '#B45309' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.status}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <DetailSheet detail={detail} onClose={() => setDetail(null)} />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const greenAccent = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  header: { marginVertical: 12 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: greenAccent },
  balanceText: { fontFamily: fontBold, fontSize: 15, color: '#FFFFFF' },
  containerTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
  headerTitle: { fontFamily: fontBold, fontSize: 24, color: '#000000', marginBottom: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fontBold, fontSize: 17, color: '#000000' },
  boldDarkText: { fontFamily: fontBold, fontSize: 14, color: '#000000' },

  noticeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#148F2C',
  },

  mainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  title: { fontFamily: fontBold, fontSize: 18, color: '#000000' },
  data: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: '#E6F3DC',
    borderRadius: 12,
  },
  badgeIcon: { width: 14, height: 14, marginRight: 4 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#000000' },

  challengeCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  challengeLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 },
  targetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E6F3DC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  smallIcon: { width: 20, height: 20 },
  challengeSubtitle: { fontFamily: fontRegular, fontSize: 13, color: '#000000' },

  happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  happyCheckTextCol: { flex: 1, paddingRight: 12 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#4B4428', marginBottom: 8 },
  frozenPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 6,
  },
  frozenPillText: { fontFamily: fontBold, fontSize: 12, color: '#92400E' },
  lastDrawText: { fontFamily: fontRegular, fontSize: 12, color: '#506761', marginBottom: 8 },
  howItWorksBtn: { alignSelf: 'flex-start' },

  allLink: { fontFamily: fontBold, fontSize: 15, color: greenAccent },
  paymentsCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  paymentDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  paymentIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentMain: { flex: 1, paddingRight: 8 },
  paymentTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  paymentMeta: { fontFamily: fontRegular, fontSize: 13, color: '#64748B', marginTop: 2 },
  paymentRight: { alignItems: 'flex-end' },
  paymentAmount: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  paymentStatus: { fontFamily: fontRegular, fontSize: 12, color: greenAccent, marginTop: 2 },
});

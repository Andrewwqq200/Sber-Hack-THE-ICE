import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { loadLeague, type Profile } from '@/api/home';
import { getLeagueReward, LEAGUE_REWARD_DESCRIPTION } from '@/constants/league-rewards';
import { useDemoData } from '@/hooks/use-demo-data';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { TopBar } from '@/components/TopBar';
import {
  AnimatedSegmentTabs,
  GlowingAvatar,
  ShimmerCard,
  SpasiboPill,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { Avatar } from '@/components/demo-ui';
import { ButtonLink } from '@/components/ui/button/Button';

type LeagueTab = 'top' | 'accounts';

const FAQ_ITEMS = [
  { id: 'prize', question: 'Как делится призовой фонд?', answer: LEAGUE_REWARD_DESCRIPTION },
  {
    id: 'season',
    question: 'Как устроен сезон?',
    answer: 'Каждые 14 дней стартует новый рейтинг мини-лиги. До 3 оплат в день от 150 ₽ приносят по 50 очков.',
  },
];

export default function LeagueScreen() {
  const { data: ranking, error, reload } = useDemoData(loadLeague);
  const [tab, setTab] = useState<LeagueTab>('top');
  const [visibleCount, setVisibleCount] = useState(10);
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const me = ranking?.members.find((person) => person.isMe);
  const opens = (person: Profile) => () => {
    hapticTap('light');
    router.push({ pathname: '/profile/[id]', params: { id: person.id } });
  };
  const leaders = ranking?.members.slice(0, visibleCount) ?? [];
  const accounts = ranking?.members.filter((person) => person.isAccount) ?? [];
  const meInLeaders = me ? leaders.some((p) => p.id === me.id) : true;

  const rewardFor = (person: Profile) =>
    person.expectedReward > 0 ? person.expectedReward : getLeagueReward(person.rank, person.points);

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <TopBar />

          <Text style={styles.headerTitle}>Лига улыбок</Text>

          {!ranking && !error ? (
            <>
              <ShimmerCard height={160} />
              <ShimmerCard height={180} />
            </>
          ) : (
            <>
              {/* Личный рейтинг */}
              <Animated.View entering={FadeInDown.duration(240)} style={styles.mainContainer}>
                <View style={styles.topHeaderRow}>
                  <View style={styles.badge}>
                    <Image source={require('@/assets/icons/svgs/cup.svg')} style={{ width: 14, height: 14 }} contentFit="contain" />
                    <Text style={styles.badgeText}>Личный рейтинг</Text>
                  </View>
                  {me && rewardFor(me) > 0 && <SpasiboPill bonus={rewardFor(me)} />}
                </View>

                <Text style={styles.rankBig}>{me ? `${me.rank}-е место` : 'Личный рейтинг'}</Text>
                <Text style={styles.subText}>
                  {me ? `${me.points} очков среди ${ranking?.size} участников` : error || 'Загружаем…'}
                </Text>
                {me && rewardFor(me) > 0 ? (
                  <Text style={styles.myRewardText}>
                    Ожидаемая награда в конце сезона: +{rewardFor(me).toLocaleString('ru-RU')} Спасибо
                  </Text>
                ) : (
                  <Text style={styles.hintToTop}>Совершите оплату улыбкой от 150 ₽, чтобы войти в призовую зону</Text>
                )}

                {!!error && <ButtonLink title="Повторить" onPress={reload} />}

                <View style={styles.chipsRow}>
                  <View style={styles.metaChip}>
                    <Image source={require('@/assets/icons/svgs/clock.svg')} style={{ width: 13, height: 13 }} contentFit="contain" />
                    <Text style={styles.metaChipText}>
                      {ranking ? 'До ' + new Date(ranking.endsAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '14 дней'}
                    </Text>
                  </View>
                  <View style={styles.metaChip}>
                    <Image source={require('@/assets/icons/svgs/calendar.svg')} style={{ width: 13, height: 13 }} contentFit="contain" />
                    <Text style={styles.metaChipText}>Сезон 14 дней</Text>
                  </View>
                </View>
              </Animated.View>

              {/* Лидеры сезона (Подиум с ожидаемой наградой) */}
              <View style={styles.surfaceCard}>
                <View style={styles.seasonHeader}>
                  <Text style={styles.cardHeading}>Лидеры сезона</Text>
                  <Image source={require('@/assets/icons/svgs/cup.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                </View>

                <View style={styles.podiumRow}>
                  {ranking &&
                    [1, 0, 2].map((index, column) => {
                      const person = ranking.members[index];
                      if (!person) return null;
                      const rw = rewardFor(person);
                      return (
                        <TouchableOpacity
                          key={person.id}
                          accessibilityRole="button"
                          onPress={opens(person)}
                          style={[
                            styles.podiumSlot,
                            [styles.podiumSecond, styles.podiumFirst, styles.podiumThird][column],
                          ]}
                        >
                          <Avatar profile={person} size={34} />
                          <Text style={styles.podiumRank}>{person.rank}</Text>
                          <Text style={styles.podiumName} numberOfLines={1}>{person.name}</Text>
                          <Text style={styles.podiumScore}>{person.points} оч.</Text>
                          {rw > 0 && (
                            <View style={{ marginTop: 4 }}>
                              <SpasiboPill bonus={rw} />
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                </View>
              </View>

              {/* Анимированный переключатель Топ / Участники */}
              <AnimatedSegmentTabs
                value={tab}
                onChange={setTab}
                options={[
                  { id: 'top', label: 'Топ лиги' },
                  { id: 'accounts', label: `Аккаунты (${accounts.length})` },
                ]}
                style={{ marginBottom: 12 }}
              />

              {tab === 'top' ? (
                <View style={styles.leaderboardCard}>
                  {leaders.map((person, i) => {
                    const rw = rewardFor(person);
                    return (
                      <React.Fragment key={person.id}>
                        {i > 0 && !person.isMe && <View style={styles.separator} />}
                        <TouchableOpacity
                          accessibilityRole="button"
                          onPress={opens(person)}
                          style={person.isMe ? styles.myRow : styles.leaderRow}
                        >
                          <Text style={styles.leaderRank}>{person.rank}</Text>
                          {person.isMe ? (
                            <GlowingAvatar profile={person} size={34} multiplier={person.multiplier ?? 1} showBadge={false} />
                          ) : (
                            <Avatar profile={person} size={34} />
                          )}
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={[styles.leaderName, person.isMe && styles.myText]} numberOfLines={1}>
                              {person.isMe ? `Вы · ${person.name}` : person.name}
                            </Text>
                            <Text style={styles.leaderScore}>{person.points} оч.</Text>
                          </View>
                          {rw > 0 && <SpasiboPill bonus={rw} />}
                        </TouchableOpacity>
                      </React.Fragment>
                    );
                  })}

                  {me && !meInLeaders && (
                    <TouchableOpacity onPress={opens(me)} style={styles.myRow}>
                      <Text style={styles.leaderRank}>{me.rank}</Text>
                      <GlowingAvatar profile={me} size={34} multiplier={me.multiplier ?? 1} showBadge={false} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.leaderName, styles.myText]} numberOfLines={1}>Вы · {me.name}</Text>
                        <Text style={styles.leaderScore}>{me.points} оч.</Text>
                      </View>
                      {rewardFor(me) > 0 && <SpasiboPill bonus={rewardFor(me)} />}
                    </TouchableOpacity>
                  )}

                  {ranking && visibleCount < ranking.size && (
                    <ButtonLink
                      title="Показать ещё"
                      variant="outline"
                      onPress={() => setVisibleCount((c) => c + 15)}
                    />
                  )}
                </View>
              ) : (
                <View style={styles.leaderboardCard}>
                  {accounts.map((person, i) => {
                    const rw = rewardFor(person);
                    return (
                      <React.Fragment key={person.id}>
                        {i > 0 && !person.isMe && <View style={styles.separator} />}
                        <TouchableOpacity
                          accessibilityRole="button"
                          onPress={opens(person)}
                          style={person.isMe ? styles.myRow : styles.leaderRow}
                        >
                          <Text style={styles.leaderRank}>{person.rank}</Text>
                          {person.isMe ? (
                            <GlowingAvatar profile={person} size={34} multiplier={person.multiplier ?? 1} showBadge={false} />
                          ) : (
                            <Avatar profile={person} size={34} />
                          )}
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={[styles.leaderName, person.isMe && styles.myText]} numberOfLines={1}>
                              {person.name}{person.isMe ? ' · Вы' : ''}
                            </Text>
                            <Text style={styles.leaderScore}>{person.points} оч.</Text>
                          </View>
                          {rw > 0 && <SpasiboPill bonus={rw} />}
                        </TouchableOpacity>
                      </React.Fragment>
                    );
                  })}
                  <ButtonLink title="Обновить рейтинг" variant="outline" onPress={reload} />
                </View>
              )}

              {/* Компактная плашка честной игры */}
              <View style={styles.fairPlayRow}>
                <View style={styles.fairChip}>
                  <Text style={styles.fairNum}>до 3</Text>
                  <Text style={styles.fairCap}>оплат в день</Text>
                </View>
                <View style={styles.fairChip}>
                  <Text style={styles.fairNum}>от 150 ₽</Text>
                  <Text style={styles.fairCap}>чек в зачёт</Text>
                </View>
                <View style={styles.fairChip}>
                  <Text style={styles.fairNum}>+50</Text>
                  <Text style={styles.fairCap}>очков за чек</Text>
                </View>
              </View>

              {/* FAQ */}
              <View style={styles.surfaceCard}>
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = !!openIds[item.id];
                  return (
                    <View key={item.id}>
                      {idx > 0 && <View style={styles.faqDivider} />}
                      <TouchableOpacity
                        style={styles.faqHeader}
                        onPress={() => {
                          hapticTap('light');
                          setOpenIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                        }}
                      >
                        <Text style={styles.faqQuestion}>{item.question}</Text>
                        <Text style={styles.faqChevron}>{isOpen ? '⌃' : '⌄'}</Text>
                      </TouchableOpacity>
                      {isOpen && <Text style={styles.faqAnswer}>{item.answer}</Text>}
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontSemi = 'OpenSans_600SemiBold';
const fontRegular = 'OpenSans_400Regular';
const darkText = '#102B25';
const greenAccent = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 96 },
  headerTitle: { fontFamily: fontBold, fontSize: 28, color: darkText, marginBottom: 12 },

  mainContainer: {
    padding: 18,
    marginBottom: 14,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  topHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  badgeText: { color: '#14532D', fontFamily: fontBold, fontSize: 12 },
  rankBig: { fontFamily: fontBold, fontSize: 34, color: darkText },
  subText: { fontFamily: fontRegular, fontSize: 14, color: '#506761', marginTop: 2 },
  myRewardText: { fontFamily: fontBold, fontSize: 12, color: greenAccent, marginTop: 8 },
  hintToTop: { fontFamily: fontSemi, fontSize: 12, color: '#506761', marginTop: 8 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F3F7F4',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  metaChipText: { fontFamily: fontSemi, fontSize: 12, color: darkText },

  surfaceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  seasonHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardHeading: { fontFamily: fontBold, fontSize: 19, color: darkText },
  podiumRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  podiumSlot: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  podiumSecond: { backgroundColor: '#EFF2ED', minHeight: 136, justifyContent: 'center' },
  podiumFirst: { backgroundColor: '#FFE298', minHeight: 160, justifyContent: 'center' },
  podiumThird: { backgroundColor: '#F8E7DB', minHeight: 124, justifyContent: 'center' },
  podiumRank: { fontFamily: fontBold, fontSize: 15, color: darkText, marginTop: 4 },
  podiumName: { fontFamily: fontBold, fontSize: 13, color: darkText },
  podiumScore: { fontFamily: fontRegular, fontSize: 12, color: '#475569' },

  leaderboardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  leaderRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  myRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: '#E6F7E8',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: greenAccent,
    marginVertical: 4,
  },
  leaderRank: { fontFamily: fontBold, fontSize: 15, color: '#14684D', width: 32 },
  leaderName: { fontFamily: fontSemi, fontSize: 15, color: darkText },
  myText: { fontFamily: fontBold, color: darkText },
  leaderScore: { fontFamily: fontRegular, fontSize: 12, color: '#506761' },
  separator: { height: 1, backgroundColor: '#F1F5F9', width: '100%' },

  fairPlayRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  fairChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  fairNum: { fontFamily: fontBold, fontSize: 16, color: greenAccent },
  fairCap: { fontFamily: fontRegular, fontSize: 11, color: '#506761', marginTop: 2 },

  faqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  faqQuestion: { fontFamily: fontBold, fontSize: 15, color: darkText, flex: 1, paddingRight: 12 },
  faqChevron: { fontFamily: fontBold, fontSize: 18, color: greenAccent },
  faqAnswer: { fontFamily: fontRegular, fontSize: 13, lineHeight: 19, color: '#506761', marginTop: 6 },
  faqDivider: { height: 1, backgroundColor: '#E8ECEB', marginVertical: 10 },
});

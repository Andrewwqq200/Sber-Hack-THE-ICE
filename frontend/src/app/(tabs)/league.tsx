import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { loadLeague, type Profile } from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { Avatar } from '@/components/demo-ui';
import { ButtonLink } from '@/components/ui/button/Button';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ThemedView } from '@/components/themed-view';
import { Image } from 'expo-image';
import { formatReward, getLeagueReward, LEAGUE_REWARD_DESCRIPTION } from '@/constants/league-rewards';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'prize',
    question: 'Как делится призовый фонд?',
    answer: LEAGUE_REWARD_DESCRIPTION,
  },
  {
    id: 'season',
    question: 'Как устроен сезон?',
    answer:
      'Каждые 14 дней начинается новый личный рейтинг. В мини-лиге от 150 до 500 участников с похожей частотой оплат. За челлендж можно получить ещё 50 очков.',
  },
];

export default function LeagueScreen() {
  const { data: ranking, error, reload } = useDemoData(loadLeague);
  const [visibleCount, setVisibleCount] = useState(5);
  const me = ranking?.members.find(person => person.isMe);
  const opens = (person: Profile) => () => router.push({ pathname: '/profile/[id]', params: { id: person.id } });
  const leaders = ranking?.members.slice(0, visibleCount) ?? [];
  const accounts = ranking?.members.filter(person => person.isAccount) ?? [];
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    prize: true,
    season: true,
  });

  const rewardOf = (person: Profile) => getLeagueReward(person.rank, person.points);
  const myReward = me ? rewardOf(me) : 0;

  const toggleFaq = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <ThemedView style={styles.container}><GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Лига улыбок</Text>
          </View>

          <View style={styles.mainContainer}>
            <View style={styles.cardTopRow}>
              <View style={[styles.badge, {display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 4}]}>
                <Image
                  source={require('@/assets/icons/svgs/cup.svg')}
                  style={[styles.cupIcon, {width: 14, height: 14}]}
                  contentFit="contain"
                />
                <Text style={styles.badgeText}>Личный рейтинг</Text>
              </View>
            </View>

            <View style={styles.cardContent}>
              <Text style={styles.title}>{me ? me.rank + '-е место' : 'Личный рейтинг'}</Text>
              <Text style={styles.textP}>{me ? me.points + ' очков · ' + ranking?.size + ' участников' : error || 'Загружаем рейтинг…'}</Text>
              {!!me && myReward > 0 && <Text style={styles.myReward}>Награда сейчас: {formatReward(myReward)}</Text>}
              {!!error && <ButtonLink title="Повторить" onPress={reload} />}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={[styles.badge, {display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 4}]}>
                <Image
                  source={require('@/assets/icons/svgs/clock.svg')}
                  style={{width: 14, height: 14}}
                  contentFit="contain"
                />
                <Text style={styles.badgeText}>{ranking ? 'До ' + new Date(ranking.endsAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long'}) : 'Текущий сезон'}</Text>
              </View>
              <View style={[styles.badge, {display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 4}]}>
                <Image
                  source={require('@/assets/icons/svgs/calendar.svg')}
                  style={{width: 14, height: 14}}
                  contentFit="contain"
                />
                <Text style={styles.badgeText}>Сезон 14 дней</Text>
              </View>
            </View>
          </View>

          {/* Лидеры сезона */}
          <View style={styles.surfaceCard}>
            <View style={styles.seasonHeader}>
              <Text style={styles.cardHeading}>Лидеры сезона</Text>
              <Image
                source={require('@/assets/icons/svgs/cup.svg')}
                style={styles.cupIcon}
              />
            </View>

            <View style={styles.podiumRow}>
              {ranking && [1, 0, 2].map((index, column) => {
                const person = ranking.members[index];
                return (
                  <TouchableOpacity key={person.id} accessibilityRole="button" accessibilityLabel={'Открыть профиль ' + person.name}
                    onPress={opens(person)} style={[styles.podiumSlot, [styles.podiumSecond, styles.podiumFirst, styles.podiumThird][column]]}>
                    <Avatar profile={person} />
                    <Text style={styles.podiumRank}>{person.rank}</Text>
                    <Text style={styles.podiumName} numberOfLines={1}>{person.name}</Text>
                    <Text style={styles.podiumScore}>{person.points} оч.</Text>
                    {rewardOf(person) > 0 && <Text style={styles.podiumReward}>{formatReward(rewardOf(person))}</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Лидерборд */}
          <View style={styles.leaderboardSection}>
            <Text style={styles.sectionTitle}>Лидерборд</Text>

            <View style={styles.leaderboardCard}>
              {leaders.map((person, i) => <React.Fragment key={person.id}>
                {i > 0 && <View style={styles.separator} />}
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Открыть профиль ' + person.name}
                  onPress={opens(person)} style={person.isMe ? styles.myRow : styles.leaderRow}>
                  <Text style={styles.leaderRank}>{person.rank}</Text>
                  <Avatar profile={person} />
                  <Text style={[styles.leaderName, { flex: 1 }, person.isMe && styles.myText]} numberOfLines={1}>{person.isMe ? 'Вы · ' : ''}{person.name}</Text>
                  <View style={styles.scoreColumn}>
                    <Text style={styles.leaderScore}>{person.points} оч.</Text>
                    {rewardOf(person) > 0 && <Text style={styles.rewardBadge}>{formatReward(rewardOf(person))}</Text>}
                  </View>
                </TouchableOpacity>
              </React.Fragment>)}
              {!!ranking && visibleCount < ranking.size &&
                <ButtonLink title="Показать ещё" variant="outline" onPress={() => setVisibleCount(count => count + 12)} />}
            </View>
          </View>

          <View style={styles.leaderboardSection}>
            <Text style={styles.sectionTitle}>Аккаунты участников</Text>
            <View style={styles.leaderboardCard}>
              {accounts.map(person => <TouchableOpacity key={person.id} accessibilityRole="button"
                accessibilityLabel={'Открыть профиль ' + person.name} onPress={opens(person)} style={person.isMe ? styles.myRow : styles.leaderRow}>
                <Text style={styles.leaderRank}>{person.rank}</Text><Avatar profile={person} />
                <Text style={[styles.leaderName, { flex: 1 }]} numberOfLines={1}>{person.name}{person.isMe ? ' · Вы' : ''}</Text>
                <View style={styles.scoreColumn}>
                    <Text style={styles.leaderScore}>{person.points} оч.</Text>
                    {rewardOf(person) > 0 && <Text style={styles.rewardBadge}>{formatReward(rewardOf(person))}</Text>}
                  </View>
              </TouchableOpacity>)}
            </View>
            <ButtonLink title="Обновить рейтинг" variant="outline" onPress={reload} />
          </View>
          {/* Честная игра */}
          <View style={styles.fairPlayCard}>
            <Text style={styles.fairPlayTitle}>Честная игра</Text>
            <Text style={styles.fairPlayText}>
              За день засчитаем до 3 оплат улыбкой от 150 ₽, в том числе до 2 в одной точке. Каждая приносит 50 очков.
            </Text>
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
                    onPress={() => toggleFaq(item.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.faqQuestion}>{item.question}</Text>
                    <Text style={styles.faqChevron}>{isOpen ? '^' : '⌄'}</Text>
                  </TouchableOpacity>
                  {isOpen && <Text style={styles.faqAnswer}>{item.answer}</Text>}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const darkText = '#102B25';
const greenAccent = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: 16 },
  scrollContent: { paddingBottom: 28 },
  header: { marginTop: 12, marginBottom: 12 },
  headerTitle: { fontFamily: fontBold, fontSize: 24, color: darkText },

  mainContainer: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#ffffff',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    backgroundColor: '#d8f7a6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  badgeText: { color: '#1c492b', fontFamily: fontBold, fontSize: 12 },
  cupIcon: { width: 20, height: 20},
  cardContent: { marginBottom: 16 },
  title: { fontFamily: fontBold, fontSize: 38, color: '#000000', marginBottom: 4 },
  textP: { fontFamily: fontRegular, fontSize: 14, color: '#000000' },

  surfaceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E8ECEB',
  },
  cardHeading: { fontFamily: fontBold, fontSize: 19, color: darkText },
  seasonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  trophyEmoji: { fontSize: 20 },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  podiumSlot: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  podiumSecond: { backgroundColor: '#EFF2ED', minHeight: 112, justifyContent: 'center' },
  podiumFirst: { backgroundColor: '#FFE298', minHeight: 136, justifyContent: 'center' },
  podiumThird: { backgroundColor: '#F8E7DB', minHeight: 102, justifyContent: 'center' },
  podiumRank: { fontFamily: fontBold, fontSize: 16, color: darkText, marginBottom: 4 },
  podiumName: { fontFamily: fontBold, fontSize: 14, color: darkText, marginBottom: 2 },
  podiumScore: { fontFamily: fontRegular, fontSize: 13, color: '#475569' },

  leaderboardSection: { marginBottom: 16 },
  sectionTitle: { fontFamily: fontBold, fontSize: 21, color: darkText, marginBottom: 12 },
  leaderboardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E8ECEB',
  },
  leaderRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  myRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#E6F3DC',
    borderRadius: 16,
    marginTop: 8,
  },
  leaderRank: { fontFamily: fontBold, fontSize: 16, color: '#14684D', width: 36 },
  leaderName: { fontFamily: 'OpenSans_600SemiBold', fontSize: 16, color: darkText, flex: 1 },
  leaderScore: { fontFamily: fontRegular, fontSize: 14, color: '#506761' },
  myText: { color: darkText, fontFamily: fontBold },
  scoreColumn: { alignItems: 'flex-end', gap: 4 },
  rewardBadge: {
    fontFamily: fontBold,
    fontSize: 11,
    color: '#1c492b',
    backgroundColor: '#d8f7a6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
  podiumReward: { fontFamily: fontBold, fontSize: 11, color: greenAccent, marginTop: 4, textAlign: 'center' },
  myReward: { fontFamily: fontBold, fontSize: 14, color: greenAccent, marginTop: 6 },
  separator: { height: 1, backgroundColor: '#E8ECEB', width: '100%' },

  fairPlayCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  fairPlayTitle: { fontFamily: fontBold, fontSize: 15, color: '#000', marginBottom: 4 },
  fairPlayText: { fontFamily: fontRegular, fontSize: 14, lineHeight: 20, color: '#000000' },

  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  faqQuestion: { fontFamily: fontBold, fontSize: 16, color: darkText, flex: 1, paddingRight: 12 },
  faqChevron: { fontFamily: fontBold, fontSize: 16, color: greenAccent },
  faqAnswer: {
    fontFamily: fontRegular,
    fontSize: 14,
    lineHeight: 20,
    color: '#475569',
    marginTop: 8,
    marginBottom: 6,
  },
  faqDivider: { height: 1, backgroundColor: '#E8ECEB', marginVertical: 12 },
});

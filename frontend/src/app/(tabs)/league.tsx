import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loadLeague, type Profile } from '@/api/home';
import { Avatar, DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { FadeInItem } from '@/components/Motion';
import { SpasiboBadge } from '@/components/spasibo-badge';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';
import { getLeagueReward, LEAGUE_REWARD_DESCRIPTION } from '@/constants/league-rewards';
import { useDemoData } from '@/hooks/use-demo-data';

const rules: InfoItem[] = [
  {
    title: 'Как начисляются очки?',
    subtitle: '+50 за чек от 150 ₽ · +50 за все испытания',
    icon: require('@/assets/icons/svgs/bolt.svg'),
    body: '• Оплата улыбкой от 150 ₽: +50 очков\n• Выполнение всех испытаний недели: +50 очков\n• Оплата картой или чек до 150 ₽: 0 очков (но сохраняют серию дней)\n\nВ зачёт идут до 3 оплат улыбкой в день и до 2 в одной торговой точке.',
  },
  { title: 'Как делится призовый фонд?', icon: require('@/assets/icons/svgs/gift.svg'), body: LEAGUE_REWARD_DESCRIPTION },
  {
    title: 'Как устроен сезон?',
    icon: require('@/assets/icons/svgs/calendar.svg'),
    body: 'Каждые 14 дней начинается новый личный рейтинг. В мини-лиге от 150 до 500 участников с похожей частотой оплат.',
  },
  {
    title: 'Честная игра',
    icon: require('@/assets/icons/svgs/shield.svg'),
    body: 'За день засчитаем до 3 оплат улыбкой от 150 ₽, в том числе до 2 в одной точке. При возврате покупки очки за этот чек снимаются.',
  },
];

const openProfile = (person: Profile) => router.push({ pathname: '/profile/[id]', params: { id: person.id } });
const rewardOf = (person: Profile) => getLeagueReward(person.rank, person.points);

function Reward({ person }: { person: Profile }) {
  const bonus = rewardOf(person);
  return bonus > 0 ? <SpasiboBadge bonus={bonus} /> : null;
}

function PeopleList({ people }: { people: Profile[] }) {
  return (
    <View style={styles.list}>
      {people.map((person, index) => (
        <TouchableOpacity
          key={person.id}
          accessibilityRole="button"
          accessibilityLabel={'Открыть профиль ' + person.name}
          style={[styles.row, index > 0 && styles.divider, person.isMe && styles.myRow]}
          onPress={() => openProfile(person)}
        >
          <Text style={styles.rank}>{person.rank}</Text>
          <Avatar profile={person} size={44} />
          <View style={styles.main}>
            <Text style={styles.name} numberOfLines={1}>{person.name}{person.isMe ? ' · Вы' : ''}</Text>
            <Text style={styles.muted}>{person.points} очков</Text>
          </View>
          <Reward person={person} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function LeagueScreen() {
  const { data: ranking, error, reload } = useDemoData(loadLeague);
  const [visibleCount, setVisibleCount] = useState(5);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const me = ranking?.members.find((person) => person.isMe);

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.page}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Text style={styles.title}>Лига улыбок</Text>

          {!!error && (
            <>
              <Text style={styles.muted} accessibilityRole="alert">{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </>
          )}
          {!ranking && !error && <Text style={styles.muted}>Загружаем рейтинг…</Text>}

          {ranking && (
            <>
              {/* Моё место */}
              <FadeInItem delay={0}>
                {me && (
                  <View style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={styles.iconBox}>
                        <Image source={require('@/assets/icons/svgs/cup.svg')} style={styles.icon} contentFit="contain" />
                      </View>
                      <View style={styles.main}>
                        <Text style={styles.place}>{me.rank}-е место</Text>
                        <Text style={styles.muted}>{me.points} очков · {ranking.size} участников</Text>
                      </View>
                      <Reward person={me} />
                    </View>
                    <View style={styles.badges}>
                      <View style={styles.badge}>
                        <Image source={require('@/assets/icons/svgs/clock.svg')} style={styles.badgeIcon} contentFit="contain" />
                        <Text style={styles.badgeText}>До {new Date(ranking.endsAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</Text>
                      </View>
                      <View style={styles.badge}>
                        <Image source={require('@/assets/icons/svgs/calendar.svg')} style={styles.badgeIcon} contentFit="contain" />
                        <Text style={styles.badgeText}>Сезон 14 дней</Text>
                      </View>
                    </View>
                  </View>
                )}
              </FadeInItem>

              {/* Лидеры сезона */}
              <FadeInItem delay={70}>
                <Text style={styles.section}>Лидеры сезона</Text>
                <View style={[styles.card, styles.podium]}>
                  {[1, 0, 2].map((index) => {
                    const person = ranking.members[index];
                    return (
                      person && (
                        <TouchableOpacity
                          key={person.id}
                          accessibilityRole="button"
                          accessibilityLabel={'Открыть профиль ' + person.name}
                          style={[styles.podiumSlot, index === 0 && styles.podiumFirst]}
                          onPress={() => openProfile(person)}
                        >
                          <Avatar profile={person} size={44} />
                          <Text style={styles.name} numberOfLines={1}>{person.name}</Text>
                          <Text style={styles.muted}>{person.rank}-е место</Text>
                          <Reward person={person} />
                        </TouchableOpacity>
                      )
                    );
                  })}
                </View>
              </FadeInItem>

              <FadeInItem delay={130}>
                <Text style={styles.section}>Лидерборд</Text>
                <PeopleList people={ranking.members.slice(0, visibleCount)} />
                {visibleCount < ranking.size && (
                  <ButtonLink title="Показать ещё" variant="outline" onPress={() => setVisibleCount((count) => count + 12)} />
                )}
              </FadeInItem>

              <Text style={styles.section}>Аккаунты участников</Text>
              <PeopleList people={ranking.members.filter((person) => person.isAccount)} />
              <ButtonLink title="Обновить рейтинг" variant="outline" onPress={reload} />
            </>
          )}

          <Text style={styles.section}>Правила</Text>
          <InfoList items={rules} onSelect={setDetail} />
        </ScrollView>
      </SafeAreaView>
      <DetailSheet detail={detail} onClose={() => setDetail(null)} />
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const greenAccent = '#148F2C';

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  title: { fontFamily: fontBold, fontSize: 24, color: '#000000', marginBottom: 12 },
  section: { fontFamily: fontBold, fontSize: 21, color: '#000000', marginTop: 16, marginBottom: 12 },
  muted: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },

  card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  place: { fontFamily: fontBold, fontSize: 21, color: '#000000' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E6F3DC', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  badgeIcon: { width: 14, height: 14 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#000000' },

  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12 },
  podiumSlot: { flex: 1, alignItems: 'center', gap: 4, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 4, backgroundColor: '#F3F7F1' },
  podiumFirst: { backgroundColor: '#FFE49C', paddingVertical: 24 },

  list: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 14 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  myRow: { backgroundColor: '#E6F3DC' },
  rank: { fontFamily: fontBold, fontSize: 15, color: greenAccent, minWidth: 28 },
  main: { flex: 1 },
  name: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
});

import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { loadLeague, type Profile } from '@/api/home';
import { Avatar, DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { FadeInItem } from '@/components/Motion';
import { SpasiboBadge } from '@/components/spasibo-badge';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { TopBar } from '@/components/ui/TopBar';
import { getLeagueReward, LEAGUE_REWARD_DESCRIPTION } from '@/constants/league-rewards';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';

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

function GoldCupIcon({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 4H17V10C17 12.7614 14.7614 15 12 15C9.23858 15 7 12.7614 7 10V4Z"
        fill="#FBBF24"
        stroke="#D97706"
        strokeWidth={1.6}
      />
      <Path d="M7 6H4.5C4.5 9 5.8 10.5 7 10.5M17 6H19.5C19.5 9 18.2 10.5 17 10.5" stroke="#D97706" strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M12 15V19M8.5 20.5H15.5" stroke="#D97706" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function GoldCrownIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.5 17.5L5 8.5L9.5 12L12 6.5L14.5 12L19 8.5L20.5 17.5H3.5Z"
        fill="#F59E0B"
        stroke="#B45309"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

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
          <Avatar profile={person} size={42} />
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

const MEDAL_STYLES = {
  0: { bg: '#FFE49C', badgeBg: '#F59E0B', badgeText: '#FFFFFF', label: '1', height: 184 },
  1: { bg: '#E8ECEF', badgeBg: '#94A3B8', badgeText: '#FFFFFF', label: '2', height: 150 },
  2: { bg: '#F5E3D5', badgeBg: '#D97706', badgeText: '#FFFFFF', label: '3', height: 134 },
} as const;

export default function LeagueScreen() {
  const { stats, refreshStats } = useSession();
  const { data: ranking, error, reload } = useDemoData(loadLeague);
  const [visibleCount, setVisibleCount] = useState(5);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const members = ranking?.members ?? [];
  const me = members.find((person) => person.isMe);

  useFocusEffect(
    useCallback(() => {
      void refreshStats();
    }, [refreshStats])
  );

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <TopBar balance={stats.balance} pendingBonuses={stats.pendingBonuses} />
          <Text style={styles.title}>Лига улыбок</Text>

          {!!error && (
            <>
              <Text style={styles.muted} accessibilityRole="alert">{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </>
          )}
          {!ranking && !error && <ListSkeleton count={4} />}

          {ranking && (
            <>
              {/* Личный рейтинг */}
              <FadeInItem delay={0}>
                {me && (
                  <View style={styles.card}>
                    <View style={styles.ratingLabelRow}>
                      <Image source={require('@/assets/icons/svgs/cup.svg')} style={styles.ratingLabelIcon} contentFit="contain" />
                      <Text style={styles.ratingLabel}>Личный рейтинг</Text>
                    </View>
                    <View style={styles.cardTop}>
                      <View style={styles.main}>
                        <Text style={styles.place}>{me.rank}-е место</Text>
                        <Text style={styles.muted}>{me.points} очков среди {ranking.size} участников</Text>
                        {rewardOf(me) === 0 && <Text style={styles.muted}>Бонусы получают первые 5 мест</Text>}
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
                <View style={styles.sectionHeader}>
                  <Text style={styles.section}>Лидеры сезона</Text>
                  <GoldCupIcon size={22} />
                </View>
                <View style={[styles.card, styles.podium]}>
                  {([1, 0, 2] as const).map((index) => {
                    const person = members[index];
                    if (!person) return null;
                    const medal = MEDAL_STYLES[index];
                    const isFirst = index === 0;
                    return (
                      <TouchableOpacity
                        key={person.id}
                        accessibilityRole="button"
                        accessibilityLabel={'Открыть профиль ' + person.name}
                        style={[
                          styles.podiumSlot,
                          { backgroundColor: medal.bg, minHeight: medal.height },
                        ]}
                        onPress={() => openProfile(person)}
                      >
                        {isFirst && (
                          <View style={styles.crownWrap}>
                            <GoldCrownIcon size={20} />
                          </View>
                        )}
                        <View style={isFirst ? styles.firstAvatarWrap : undefined}>
                          <Avatar profile={person} size={isFirst ? 52 : 42} />
                        </View>
                        <View style={[styles.medalBadge, { backgroundColor: medal.badgeBg }]}>
                          <Text style={[styles.medalText, { color: medal.badgeText }]}>{medal.label}</Text>
                        </View>
                        <Text style={styles.podiumName} numberOfLines={1}>{person.name}</Text>
                        <Text style={styles.podiumPoints}>{person.points} оч.</Text>
                        <Reward person={person} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </FadeInItem>

              <FadeInItem delay={130}>
                <Text style={styles.section}>Лидерборд</Text>
                <PeopleList people={members.slice(0, visibleCount)} />
                {visibleCount < ranking.size && (
                  <ButtonLink title="Показать ещё" variant="outline" onPress={() => setVisibleCount((count) => count + 12)} />
                )}
              </FadeInItem>

              <Text style={styles.section}>Аккаунты участников</Text>
              <PeopleList people={members.filter((person) => person.isAccount)} />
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

const cardFlat = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(15,42,34,0.06)',
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F4F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 100 },
  title: { fontFamily: fontBold, fontSize: 30, color: '#000000', marginBottom: 12 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 12,
  },
  section: { fontFamily: fontBold, fontSize: 21, color: '#000000', marginTop: 16, marginBottom: 12 },
  muted: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },

  card: { ...cardFlat, padding: 18 },
  ratingLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  ratingLabelIcon: { width: 16, height: 16 },
  ratingLabel: { fontFamily: fontBold, fontSize: 13, color: '#102B25' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  place: { fontFamily: fontBold, fontSize: 28, color: '#000000' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#E6F4EA', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  badgeIcon: { width: 14, height: 14 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#102B25' },

  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12 },
  podiumSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  crownWrap: { marginBottom: -2 },
  firstAvatarWrap: {
    borderRadius: 30,
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    padding: 1,
  },
  medalBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  medalText: { fontFamily: fontBold, fontSize: 12 },
  podiumName: { fontFamily: fontBold, fontSize: 13, color: '#102B25', textAlign: 'center', width: '100%' },
  podiumPoints: { fontFamily: fontRegular, fontSize: 12, color: '#38534A' },

  list: { ...cardFlat, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  myRow: { backgroundColor: '#E6F4EA' },
  rank: { fontFamily: fontBold, fontSize: 15, color: greenAccent, minWidth: 28 },
  main: { flex: 1 },
  name: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
});

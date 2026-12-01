import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ThemedView } from '@/components/themed-view';
import { Image } from 'expo-image';
import { GradientCard } from '@/components/ui/gradientCard';
import { commonStyles } from '@/styles/commonStyles';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'prize',
    question: 'Как делится призовый фонд?',
    answer:
      'Первое место получает 50% фонда мини-лиги, второе — 30%, третье — 20%. Личный лимит призов лиги — 4 000 бонусов Спасибо в год.',
  },
  {
    id: 'season',
    question: 'Как устроен сезон?',
    answer:
      'Каждые 14 дней начинается новый личный рейтинг. В мини-лиге от 150 до 500 участников с похожей частотой оплат. За челлендж можно получить ещё 50 очков.',
  },
];

export default function LeagueScreen() {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    prize: true,
    season: true,
  });

  const toggleFaq = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <ThemedView style={commonStyles.container}>
      <GradientCard/>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={commonStyles.scrollContent}>
        <SafeAreaView style={commonStyles.safeArea}>
          <View style={commonStyles.header}>
            <Text style={commonStyles.headerTitle}>Лига улыбок</Text>
          </View>

          <View style={styles.mainContainer}>
            <View style={styles.cardTopRow}>
              <View style={commonStyles.badge}>
                <Text style={styles.badgeText}>Личный рейтинг</Text>
              </View>
              <Image
                source={require('@/assets/icons/svgs/cup.svg')}
                style={styles.cupIcon}
              />
            </View>

            <View style={styles.cardContent}>
              <Text style={[commonStyles.title, { fontSize: 25}]}>94-е место</Text>
              <Text style={[commonStyles.textP, { fontSize: 14 }]}>200 очков среди 200 участников</Text>
            </View>

            <View style={{ flexDirection: 'row'}}>
              <View style={commonStyles.badge}>
                <Text style={commonStyles.badgeText}>До конца 6 дн. 1 ч.</Text>
              </View>
              <View style={commonStyles.badge}>
                <Text style={commonStyles.badgeText}>Сезон 14 дней</Text>
              </View>
            </View>
          </View>

          {/* Лидеры сезона */}
          <View style={styles.surfaceCard}>
            <View style={styles.seasonHeader}>
              <Text style={styles.cardHeading}>Лидеры сезона</Text>
            </View>

            <View style={styles.podiumRow}>
              <View style={[styles.podiumSlot, styles.podiumSecond]}>
                <Text style={styles.podiumRank}>2</Text>
                <Text style={styles.podiumName} numberOfLines={1}>Елена С.</Text>
                <Text style={styles.podiumScore}>650 оч.</Text>
              </View>

              <View style={[styles.podiumSlot, styles.podiumFirst]}>
                <Text style={styles.podiumRank}>1</Text>
                <Text style={styles.podiumName} numberOfLines={1}>Михаил В.</Text>
                <Text style={styles.podiumScore}>750 оч.</Text>
              </View>

              <View style={[styles.podiumSlot, styles.podiumThird]}>
                <Text style={styles.podiumRank}>3</Text>
                <Text style={styles.podiumName} numberOfLines={1}>Анна К.</Text>
                <Text style={styles.podiumScore}>600 оч.</Text>
              </View>
            </View>
          </View>

          {/* Лидерборд */}
          <View style={styles.leaderboardSection}>
            <Text style={styles.sectionTitle}>Лидерборд</Text>

            <View style={styles.leaderboardCard}>
              <View style={styles.leaderRow}>
                <Text style={styles.leaderRank}>1</Text>
                <Text style={styles.leaderName}>Михаил В.</Text>
                <Text style={styles.leaderScore}>750 оч.</Text>
              </View>
              <View style={styles.separator} />

              <View style={styles.leaderRow}>
                <Text style={styles.leaderRank}>2</Text>
                <Text style={styles.leaderName}>Елена С.</Text>
                <Text style={styles.leaderScore}>650 оч.</Text>
              </View>
              <View style={styles.separator} />

              <View style={styles.leaderRow}>
                <Text style={styles.leaderRank}>3</Text>
                <Text style={styles.leaderName}>Анна К.</Text>
                <Text style={styles.leaderScore}>600 оч.</Text>
              </View>

              <View style={styles.myRow}>
                <Text style={styles.leaderRank}>94</Text>
                <Text style={[styles.leaderName, styles.myText]}>Вы</Text>
                <Text style={[styles.leaderScore, styles.myText]}>200 оч.</Text>
              </View>
            </View>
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
                    <Text style={styles.faqChevron}>{isOpen ? 'v' : '>'}</Text>
                  </TouchableOpacity>
                  {isOpen && <Text style={styles.faqAnswer}>{item.answer}</Text>}
                </View>
              );
            })}
          </View>
        </SafeAreaView>
      </ScrollView>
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
  cupIcon: { width: 36, height: 36, tintColor: '#ffffff' },
  cardContent: { marginBottom: 16 },
  title: { fontFamily: fontBold, fontSize: 38, color: '#ffffff', marginBottom: 4 },
  textP: { fontFamily: fontRegular, fontSize: 14, color: '#B8D9C7' },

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

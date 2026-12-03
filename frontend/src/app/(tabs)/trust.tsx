import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';

const controls: InfoItem[] = [
  {
    title: 'Лимит без кода улыбки', subtitle: 'Сейчас до 1 000 ₽', icon: require('@/assets/icons/svgs/lock.svg'),
    body: 'Лимит меняется в настройках Сбер ID. В демонстрации отображается пример 1 000 ₽.',
  },
  {
    title: 'Пауза оплаты улыбкой', subtitle: 'Оплата доступна', icon: require('@/assets/icons/svgs/shield.svg'),
    body: 'Приостановить или возобновить оплату можно в настройках Сбер ID.',
  },
];

const questions: InfoItem[] = [
  {
    title: 'Как оплатить на кассе?', icon: require('@/assets/icons/svgs/market.svg'),
    body: 'Выберите оплату улыбкой на терминале или попросите кассира. Посмотрите в камеру и дождитесь подтверждения.',
  },
  {
    title: 'Кто видит моё лицо?', icon: require('@/assets/icons/svgs/search.svg'),
    body: 'Кассир и магазин не получают ваше фото — терминал только сверяет биометрию и передаёт результат оплаты.',
  },
  {
    title: 'Когда придут бонусы?', icon: require('@/assets/icons/svgs/gift.svg'),
    body: 'Бонусы начисляются после подтверждения оплаты. Прогресс и чек видны на «Главной».',
  },
];

export default function TrustScreen() {
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.page}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Text style={styles.title}>Доверие</Text>

          {/* Первая оплата улыбкой */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Первая оплата улыбкой</Text>
            <View style={styles.badge}>
              <Image source={require('@/assets/icons/svgs/clock.svg')} style={styles.badgeIcon} contentFit="contain" />
              <Text style={styles.badgeText}>Около минуты</Text>
            </View>
            <ButtonLink title="Открыть памятку" onPress={() => setDetail({
              title: 'Как оплатить улыбкой',
              body: '1. Найдите кассу на карте.\n2. Выберите оплату улыбкой на терминале.\n3. После оплаты откройте «Главную», чтобы увидеть чек и прогресс.',
            })} />
          </View>

          <Text style={styles.section}>Контроль оплаты</Text>
          <InfoList items={controls} onSelect={setDetail} />

          <Text style={styles.section}>Частые вопросы</Text>
          <InfoList items={questions} onSelect={setDetail} />
        </ScrollView>
      </SafeAreaView>
      <DetailSheet detail={detail} onClose={() => setDetail(null)} />
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  title: { fontFamily: fontBold, fontSize: 24, color: '#000000', marginBottom: 12 },
  section: { fontFamily: fontBold, fontSize: 21, color: '#000000', marginTop: 16, marginBottom: 12 },
  muted: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 },
  cardTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000' },
  badge: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 10,
    backgroundColor: '#E6F3DC', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5,
  },
  badgeIcon: { width: 14, height: 14 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#000000' },
});

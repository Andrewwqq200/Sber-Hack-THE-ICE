import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatPending, loadHome, paymentDate } from '@/api/home';
import { DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';
import { useDemoData } from '@/hooks/use-demo-data';

// Демонстрационные промокоды: на кассе не применяются
const promoCodes: { code: string; discount: string; shop: string; terms?: string; icon: number }[] = [
  { code: 'KUPERTHX', discount: '−20%', shop: 'Купер', terms: 'При заказе от 1 000 ₽', icon: require('@/assets/icons/pngs/partners/kuper.png') },
  { code: 'YNDXTHX', discount: '−15%', shop: 'Яндекс Еда', terms: 'При заказе от 800 ₽', icon: require('@/assets/icons/pngs/partners/yandexeda.jpg') },
  { code: 'OKKOTHX26', discount: 'Подписка на 30 дней', shop: 'Окко', icon: require('@/assets/icons/pngs/partners/okko.png') },
];

export default function BonusesScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);

  const earnWays: InfoItem[] = [
    {
      title: 'Серия оплат',
      subtitle: '+15, +40, +100 и +1 000 Спасибо за дни подряд',
      icon: require('@/assets/icons/svgs/fire.svg'),
      body: 'streak',
    },
    {
      title: 'Испытания недели',
      subtitle: '+150 Спасибо и шанс ×3 за выполнение заданий',
      icon: require('@/assets/icons/svgs/target.svg'),
      body: 'trials',
    },
    {
      title: 'Счастливый чек',
      subtitle: 'Розыгрыш до 2 000 Спасибо с холдом 14 дней',
      icon: require('@/assets/icons/svgs/gift.svg'),
      body: 'Каждый чек улыбкой от 150 ₽ участвует в розыгрыше. Выигрыш замораживается на 14 дней: если товар возвращён, замороженные бонусы сторнируются пропорционально сумме возврата.',
    },
  ];

  const history =
    data &&
    [
      ...data.rewards.map((row) => ({
        id: row.id,
        title: row.title,
        bonus: row.bonus,
        date: row.claimedAt,
        status: row.status === 'refunded' ? 'Возврат / сторно' : 'Начислено',
        kind: row.status === 'refunded' ? ('refunded' as const) : ('credited' as const),
        icon: require('@/assets/icons/svgs/gift.svg'),
      })),
      ...data.history
        .filter((row) => row.pending > 0 && !row.refunded)
        .map((row) => ({
          id: row.id,
          title: row.shop,
          bonus: row.pending / 100,
          date: row.paidAt,
          status: 'Заморожено (холд 14 дн.)',
          kind: 'frozen' as const,
          icon: require('@/assets/icons/svgs/clock.svg'),
        })),
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.page}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Text style={styles.title}>Бонусы</Text>

          {data && (
            <View style={styles.summaryCard}>
              <View style={styles.summaryCol}>
                <Text style={styles.muted}>Доступно Спасибо</Text>
                <View style={styles.balanceRow}>
                  <Image source={require('@/assets/icons/svgs/spasibo.svg')} style={styles.spasiboIcon} contentFit="contain" />
                  <Text style={styles.balanceValue}>{data.balance.toLocaleString('ru-RU')}</Text>
                </View>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCol}>
                <Text style={styles.muted}>Заморожено на 14 дн.</Text>
                <Text style={styles.frozenValue}>
                  +{formatPending(data.pendingBonuses)}
                </Text>
                <Text style={styles.hint}>Защита от возвратов</Text>
              </View>
            </View>
          )}

          <Text style={styles.section}>Как получить бонусы</Text>
          <InfoList
            items={earnWays}
            onSelect={(item) => {
              if (item.body === 'streak') router.push('/streak');
              else if (item.body === 'trials') router.push('/trials');
              else setDetail({ title: item.title, body: item.body });
            }}
          />

          <Text style={styles.section}>Промокоды</Text>
          <View style={styles.promoList}>
            {promoCodes.map((promo) => (
              <View key={promo.code} style={styles.promo}>
                <Image source={promo.icon} style={styles.partnerLogo} contentFit="cover" />
                <View style={styles.rowMain}>
                  <Text style={styles.muted}>{promo.shop}</Text>
                  <Text style={styles.discount}>{promo.discount}</Text>
                  {!!promo.terms && <Text style={styles.muted}>{promo.terms}</Text>}
                </View>
                <Text selectable style={styles.code}>{promo.code}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.section}>История начислений</Text>
          {!!error && (
            <>
              <Text style={styles.muted} accessibilityRole="alert">{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </>
          )}
          {!history ? (
            !error && <Text style={styles.muted}>Загружаем бонусы…</Text>
          ) : !history.length ? (
            <Text style={styles.muted}>Начислений пока нет</Text>
          ) : (
            <View style={styles.history}>
              {history.map((row, index) => (
                <View key={row.id} style={[styles.row, index > 0 && styles.divider]}>
                  <View style={styles.iconBox}>
                    <Image source={row.icon} style={styles.icon} contentFit="contain" />
                  </View>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>{row.title}</Text>
                    <Text style={styles.muted}>{paymentDate(row.date)} · {row.status}</Text>
                  </View>
                  <Text
                    style={[
                      styles.bonus,
                      row.kind === 'frozen' && { color: '#B45309' },
                      row.kind === 'refunded' && { color: '#B91C1C' },
                    ]}
                  >
                    {row.bonus >= 0 ? `+${row.bonus.toLocaleString('ru-RU')}` : row.bonus.toLocaleString('ru-RU')}
                  </Text>
                </View>
              ))}
            </View>
          )}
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
  hint: { fontFamily: fontRegular, fontSize: 11, color: '#64748B', marginTop: 2 },

  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
  },
  summaryCol: { flex: 1 },
  summaryDivider: { width: 1, height: 42, backgroundColor: '#E5E7EB', marginHorizontal: 14 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  spasiboIcon: { width: 20, height: 20 },
  balanceValue: { fontFamily: fontBold, fontSize: 24, color: '#148F2C' },
  frozenValue: { fontFamily: fontBold, fontSize: 20, color: '#B45309', marginTop: 4 },

  promoList: { gap: 12 },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  partnerLogo: { width: 52, height: 52, borderRadius: 14 },
  discount: { fontFamily: fontBold, fontSize: 17, color: '#000000' },
  code: {
    fontFamily: fontBold,
    fontSize: 13,
    color: '#148F2C',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#148F2C',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  history: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
  rowMain: { flex: 1 },
  rowTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  bonus: { fontFamily: fontBold, fontSize: 16, color: '#148F2C' },
});

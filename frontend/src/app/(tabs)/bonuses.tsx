import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { formatPending, loadHome, paymentDate } from '@/api/home';
import { DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { FadeInItem } from '@/components/Motion';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';
import { TopBar } from '@/components/ui/TopBar';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';

const PARTNER_LOGOS: Record<string, number> = {
  kuper: require('@/assets/icons/pngs/partners/kuper.png'),
  yandexeda: require('@/assets/icons/pngs/partners/yandexeda.jpg'),
  okko: require('@/assets/icons/pngs/partners/okko.png'),
};

function YellowClockIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke="#CA8A04" strokeWidth={2} />
      <Path d="M12 7.5V12L15 13.8" stroke="#CA8A04" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function RefundShieldIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5L18.5 6.2V11.4C18.5 15.6 15.7 19.1 12 20.5C8.3 19.1 5.5 15.6 5.5 11.4V6.2L12 3.5Z"
        stroke="#DC2626"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M9.5 12H14.5M9.5 12L11.5 10M9.5 12L11.5 14"
        stroke="#DC2626"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function BonusesScreen() {
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (data) syncFromDashboard(data);
  }, [data, syncFromDashboard]);

  const earnWays: InfoItem[] = [
    {
      title: 'Серия оплат',
      subtitle: 'Шанс выигрыша до ×5 в Счастливом чеке за дни подряд',
      icon: require('@/assets/icons/svgs/fire.svg'),
      body: 'streak',
    },
    {
      title: 'Испытания недели',
      subtitle: 'Купоны партнёров и +50 очков лиги за задания',
      icon: require('@/assets/icons/svgs/target.svg'),
      body: 'trials',
    },
    {
      title: 'Счастливый чек',
      subtitle: 'Розыгрыш до 2 000 Спасибо за оплату от 150 ₽',
      icon: require('@/assets/icons/svgs/gift.svg'),
      body: 'Каждый чек улыбкой от 150 ₽ участвует в розыгрыше с шансом до ×5 за серию оплат. Приз держится 14 дней (защита от возвратов), а уже зачисленные бонусы, серия и достижения не аннулируются.',
    },
  ];

  const coupons = data?.coupons ?? [];

  const history =
    data &&
    [
      ...(data.rewards ?? []).map((row) => ({
        id: row.id,
        title: row.title,
        bonus: row.bonus,
        date: row.claimedAt,
        status: row.status === 'refunded' ? 'Возврат' : 'Начислено',
        kind: row.status === 'refunded' ? ('refunded' as const) : ('credited' as const),
      })),
      ...(data.history ?? [])
        .filter((row) => row.pending > 0 && !row.refunded)
        .map((row) => ({
          id: row.id,
          title: row.shop,
          bonus: row.pending / 100,
          date: row.paidAt,
          status: 'В обработке',
          kind: 'frozen' as const,
        })),
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const pendingBonuses = data?.pendingBonuses ?? 0;

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <TopBar balance={data?.balance} pendingBonuses={data?.pendingBonuses} />
          <Text style={styles.title}>Бонусы</Text>

          {pendingBonuses > 0 && (
            <FadeInItem delay={0}>
              <View style={styles.pendingCard}>
                <View style={styles.pendingTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pendingLabel}>В обработке</Text>
                    <Text style={styles.pendingValue}>{formatPending(pendingBonuses)}</Text>
                    <Text style={styles.pendingUnit}>бонусов Спасибо</Text>
                  </View>
                  <View style={styles.pendingIconBox}>
                    <Image source={require('@/assets/icons/svgs/gift.svg')} style={styles.icon} contentFit="contain" />
                  </View>
                </View>
                <Text style={styles.pendingDesc}>
                  Выигрыш обрабатывается 14 дней с даты покупки.
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() =>
                    setDetail({
                      title: 'Бонусы в обработке',
                      body: 'Приз за «Счастливый чек» резервируется на 14 дней для защиты от возвратов товара, после чего автоматически зачисляется на баланс Спасибо.',
                    })
                  }
                >
                  <Text style={styles.moreLink}>Подробнее</Text>
                </TouchableOpacity>
              </View>
            </FadeInItem>
          )}

          <FadeInItem delay={40}>
            <Text style={styles.section}>Купоны за испытания</Text>
            {!coupons.length ? (
              <View style={styles.emptyCard}>
                <Text style={styles.muted}>Купоны появятся после выполнения испытаний недели</Text>
              </View>
            ) : (
              <View style={styles.promoList}>
                {coupons.map((coupon) => {
                  const logo = PARTNER_LOGOS[coupon.partnerKey] ?? require('@/assets/icons/svgs/gift.svg');
                  const content = (
                    <View style={styles.promo}>
                      <Image source={logo} style={styles.partnerLogo} contentFit="cover" />
                      <View style={styles.rowMain}>
                        <Text style={styles.muted}>{coupon.shop}</Text>
                        <Text style={styles.discount}>{coupon.discount}</Text>
                        {!!coupon.terms && <Text style={styles.muted}>{coupon.terms}</Text>}
                      </View>
                      {coupon.unlocked ? (
                        <Text selectable style={styles.code}>{coupon.code}</Text>
                      ) : (
                        <View style={styles.lockedChip}>
                          <Text style={styles.lockedChipText}>За испытание</Text>
                        </View>
                      )}
                    </View>
                  );

                  return coupon.unlocked ? (
                    <View key={coupon.id}>{content}</View>
                  ) : (
                    <TouchableOpacity
                      key={coupon.id}
                      accessibilityRole="button"
                      onPress={() => router.push('/trials')}
                    >
                      {content}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </FadeInItem>

          <FadeInItem delay={90}>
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
              <View style={styles.emptyCard}>
                <Text style={styles.muted}>Начислений пока нет</Text>
              </View>
            ) : (
              <View style={styles.history}>
                {history.map((row, index) => {
                  const isFrozen = row.kind === 'frozen';
                  const isRefunded = row.kind === 'refunded';
                  return (
                    <View key={row.id} style={[styles.row, index > 0 && styles.divider]}>
                      <View
                        style={[
                          styles.iconBox,
                          isFrozen && { backgroundColor: '#FEF9C3' },
                          isRefunded && { backgroundColor: '#FEE2E2' },
                        ]}
                      >
                        {isFrozen ? (
                          <YellowClockIcon size={20} />
                        ) : isRefunded ? (
                          <RefundShieldIcon size={20} />
                        ) : (
                          <Image
                            source={require('@/assets/icons/svgs/gift.svg')}
                            style={styles.icon}
                            contentFit="contain"
                          />
                        )}
                      </View>
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{row.title}</Text>
                        <Text style={styles.muted}>{paymentDate(row.date)}</Text>
                      </View>
                      <View style={styles.rowRight}>
                        <Text
                          style={[
                            styles.bonus,
                            isFrozen && { color: '#CA8A04' },
                            isRefunded && { color: '#DC2626' },
                            isRefunded && row.bonus === 0 && styles.bonusNoDeduction,
                          ]}
                        >
                          {isRefunded
                            ? row.bonus < 0
                              ? row.bonus.toLocaleString('ru-RU')
                              : 'Без списания'
                            : row.bonus > 0
                            ? `+${row.bonus.toLocaleString('ru-RU')}`
                            : row.bonus.toLocaleString('ru-RU')}
                        </Text>
                        <View
                          style={[
                            styles.statusPill,
                            isFrozen
                              ? styles.statusPillFrozen
                              : isRefunded
                              ? styles.statusPillRefunded
                              : styles.statusPillCredited,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              isFrozen
                                ? { color: '#A16207' }
                                : isRefunded
                                ? { color: '#DC2626' }
                                : { color: '#15803D' },
                            ]}
                          >
                            {row.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </FadeInItem>

          <FadeInItem delay={140}>
            <Text style={styles.section}>Как получить бонусы</Text>
            <InfoList
              items={earnWays}
              onSelect={(item) => {
                if (item.body === 'streak') router.push('/streak');
                else if (item.body === 'trials') router.push('/trials');
                else setDetail({ title: item.title, body: item.body });
              }}
            />
          </FadeInItem>
        </ScrollView>
      </SafeAreaView>
      <DetailSheet detail={detail} onClose={() => setDetail(null)} />
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';

const cardShadow = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  shadowColor: '#0F2A22',
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F3F3F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 100 },
  title: { fontFamily: fontBold, fontSize: 30, color: '#000000', marginBottom: 12 },
  section: { fontFamily: fontBold, fontSize: 21, color: '#000000', marginTop: 18, marginBottom: 12 },
  muted: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },

  pendingCard: { ...cardShadow, padding: 18 },
  pendingTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  pendingLabel: { fontFamily: fontBold, fontSize: 17, color: '#102B25' },
  pendingValue: { fontFamily: fontBold, fontSize: 34, color: '#000000', marginTop: 4 },
  pendingUnit: { fontFamily: fontBold, fontSize: 15, color: '#102B25' },
  pendingIconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  pendingDesc: { fontFamily: fontRegular, fontSize: 13, color: '#506761', marginTop: 10, lineHeight: 19 },
  moreLink: { fontFamily: fontBold, fontSize: 14, color: '#148F2C', marginTop: 8 },

  emptyCard: { ...cardShadow, padding: 16 },

  promoList: { gap: 12 },
  promo: {
    ...cardShadow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  partnerLogo: { width: 52, height: 52, borderRadius: 14 },
  discount: { fontFamily: fontBold, fontSize: 17, color: '#000000' },
  code: {
    fontFamily: fontBold,
    fontSize: 13,
    color: '#148F2C',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#148F2C',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F0FDF4',
  },
  lockedChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  lockedChipText: {
    fontFamily: fontBold,
    fontSize: 12,
    color: '#64748B',
  },

  history: { ...cardShadow, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
  rowMain: { flex: 1 },
  rowTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  bonus: { fontFamily: fontBold, fontSize: 16, color: '#148F2C' },
  bonusNoDeduction: { fontSize: 13 },
  statusPill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  statusPillFrozen: { backgroundColor: '#FEF9C3', borderWidth: 1, borderColor: '#FDE047' },
  statusPillRefunded: { backgroundColor: '#FEE2E2' },
  statusPillCredited: { backgroundColor: '#DCFCE7' },
  statusPillText: { fontFamily: fontBold, fontSize: 11 },
});

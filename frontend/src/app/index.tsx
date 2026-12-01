import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';
import { ButtonLink } from '@/components/ui/button/Button';
import { ProgressCircle } from '@/components/ui/progressCircle/ProgressCircle';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';

interface ProgressBarProps {
  label: string;
  valueText: string;
  progress: number; // 0..1
}

interface PaymentItem {
  id: string;
  title: string;
  meta: string;
  amount: string;
  status: string;
  icon?: React.ReactElement<Image>;
}

const PAYMENTS: PaymentItem[] = [
  { id: '1', title: 'Зелёный маркет', meta: 'Сегодня · Улыбкой', amount: '868,22 ₽', status: 'Чек выиграл · 14 дней', icon: <Image source={require('@/assets/icons/svgs/market.svg')} style={{ width: 18, height: 18 }} contentFit="contain" /> },
  { id: '2', title: 'Кофе с собой', meta: 'Вчера · Улыбкой', amount: '120 ₽', status: 'Серия сохранена', icon: <Image source={require('@/assets/icons/svgs/coffee.svg')} style={{ width: 18, height: 18 }} contentFit="contain" /> },
  { id: '3', title: 'Аптека у сквера', meta: '28 нояб. · Улыбкой', amount: '420 ₽', status: 'Участие в розыгрыше', icon: <Image source={require('@/assets/icons/svgs/pharmacy.svg')} style={{ width: 18, height: 18 }} contentFit="contain" /> },
];

function ProgressRow({ label, valueText, progress }: ProgressBarProps) {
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

export default function HomeScreen() {
  return (
    <ThemedView style={styles.container}>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <GradientCard />
        <SafeAreaView style={styles.safeArea}>
          {/* <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}> */}
          {/* Хэдер */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>СберУлыбка</Text>
          </View>
          <View style={{display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
            <Text style={styles.headerTitle}>Моя неделя</Text>
            <Text style={styles.data}>24 нояб. - 30 нояб.</Text>
          </View>

          {/* Доля улыбок за неделю */}
          <View style={styles.mainContainer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.containerTitle}>Доля улыбок за неделю</Text>
              <View style={{ flexDirection: 'row', gap: 22 }}>
                <ProgressCircle valueText="75%" progress={0.75} />
                <View>
                  <Text style={styles.title}>5 из 7 оплат</Text>
                  <Text style={styles.textP}>улыбкой за 7 дней</Text>
                  <View style={{display: 'flex', flexDirection: 'row'}}>
                    <View style={styles.badge}>
                      <Image
                        source={require('@/assets/icons/svgs/fire.svg')}
                        style={styles.badgeIcon}
                        contentFit="contain"
                      />
                      <Text style={styles.badgeText}>5 дней подряд</Text>
                    </View>
                    <View style={styles.badge}>
                      <Image
                        source={require('@/assets/icons/svgs/bolt.svg')}
                        style={styles.badgeIcon}
                        contentFit="contain"
                      />
                      <Text style={styles.badgeText}>×2 · 1,00%</Text>
                    </View>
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
          
          {/* Задание недели */}
          <Text style={styles.headerTitle}>Задание недели</Text>

          <View style={styles.challengeCard}>
            <View style={styles.challengeTop}>
              <View style={styles.challengeLeft}>
                <View style={styles.targetIconBox}>
                  <Image
                    source={require('@/assets/icons/svgs/target.svg')}
                    style={styles.smallIcon}
                    contentFit="contain"
                  />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.cardTitle}>Челлендж «7 дней»</Text>
                  <Text style={styles.challengeSubtitle}>Оба условия выполнены</Text>
                </View>
              </View>

            </View>

            <ProgressRow label="Доля улыбок от 70%" valueText="75%" progress={1} />
            <ProgressRow label="Покупки улыбкой от 150 ₽" valueText="5 из 5" progress={1} />

            <View style={styles.challengeFooter}>
              <View style={styles.rewardRow}>
                <Text style={styles.rewardIcon}></Text>
                <Text style={styles.boldDarkText}></Text>
              </View>

              <TouchableOpacity style={styles.rulesButton} onPress={() => {}}>
                <Text style={styles.rulesButtonText}>Условия</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Счастливый чек */}
          <View style={styles.happyCheckCard}>
            <View style={styles.happyCheckTextCol}>
              <Text style={[styles.cardTitle, { fontSize: 21, marginBottom: 6 }]}>Счастливый чек</Text>
              <Text style={styles.happyCheckDesc}>
                Верните до 2 000 бонусов{'\n'}Спасибо за одну покупку
              </Text>
              <TouchableOpacity style={styles.howItWorksBtn} onPress={() => {}}>
                <Text style={styles.boldDarkText}>Как это работает →</Text>
              </TouchableOpacity>
            </View>

            <View>
              <Image
                source={require('@/assets/icons/svgs/verity.svg')}
                style={{ width: 90, height: 74 }}
              />
            </View>
          </View>

          {/* Достижения */}
          <View>

          </View>

          {/* История */}
          <View style={[styles.rowBetween, { marginBottom: 12, marginTop: 4 }]}>
            <Text style={[styles.headerTitle, { marginBottom: 0 }]}>История</Text>
            <TouchableOpacity onPress={() => {}}>
              <Text style={styles.allLink}>Все ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.paymentsCard}>
            {PAYMENTS.map((item, idx) => (
              <View
                key={item.id}
                style={[styles.paymentRow, idx < PAYMENTS.length - 1 && styles.paymentDivider]}
              >
                <View style={styles.paymentIconBox}>
                  {item.icon}
                </View>

                <View style={styles.paymentMain}>
                  <Text style={styles.paymentTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.paymentMeta} numberOfLines={1}>{item.meta}</Text>
                </View>

                <View style={styles.paymentRight}>
                  <Text style={styles.paymentAmount}>{item.amount}</Text>
                  <Text style={styles.paymentStatus} numberOfLines={1}>{item.status}</Text>
                </View>
              </View>
            ))}
          </View>


        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const darkGreenText = '#102B25';
const greenAccent = '#148F2C';
const softGreenBg = '#DCFCE7';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  header: { marginVertical: 12 },
  containerTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
  headerTitle: { fontFamily: fontBold, fontSize: 24, color: '#000000', marginBottom: 8 },
  headerText: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#506761' },
  sectionTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fontBold, fontSize: 17, color: '#000000' },
  boldDarkText: { fontFamily: fontBold, fontSize: 14, color: '#000000' },
  pillGreen: { backgroundColor: softGreenBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  pillGreenText: { fontFamily: fontBold, fontSize: 12, color: greenAccent },

  mainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#ffffff',
  },
  title: { fontFamily: fontBold, fontSize: 18, color: '#000000' },
  textP: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
  data: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
  percent: { fontFamily: fontBold, fontSize: 58, color: '#000000' },
  badge: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    marginTop: 6,
    marginBottom: 6,
    marginRight: 6,
    backgroundColor: '#E6F3DC',
    borderRadius: 12,
  },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#000000' },

  challengeCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  challengeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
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
  badgeIcon: {width: 14, height: 14, marginRight: 4},
  smallIcon: { width: 20, height: 20 },
  challengeSubtitle: { fontFamily: fontRegular, fontSize: 13, color: '#000000' },

  progressBlock: { marginBottom: 12 },
  progressLabel: { fontFamily: fontRegular, fontSize: 14, color: '#2B3A35', marginBottom: 6 },
  progressValue: { fontFamily: fontBold, fontSize: 14, color: '#000000', marginBottom: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E5E7EB', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: greenAccent },

  challengeFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rewardIcon: { fontSize: 15, marginRight: 6 },
  rulesButton: { backgroundColor: softGreenBg, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  rulesButtonText: { fontFamily: fontBold, fontSize: 14, color: '#14532D' },

  happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
  },
  happyCheckTextCol: { flex: 1, paddingRight: 12 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#4B4428', marginBottom: 10 },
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

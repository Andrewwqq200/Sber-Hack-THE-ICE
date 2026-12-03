import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';

import { loadHome, updateTrust } from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { TopBar } from '@/components/TopBar';
import { ButtonLink } from '@/components/ui/button/Button';
import { DetailSheet } from '@/components/demo-ui';
import { SwipeCardCarousel, hapticTap } from '@/components/AnimatedPrimitives';

const LIMIT_OPTIONS = [500, 1000, 2500, 5000] as const;

const MYTH_CARDS = [
  {
    id: '3d',
    title: '3D-скан лица',
    text: 'Камера проверяет глубину — фото и видео не сработают.',
    bg: '#E6F4EA',
    icon: require('@/assets/icons/svgs/shield.svg'),
  },
  {
    id: 'code',
    title: 'Код улыбки',
    text: 'При сомнении или выше лимита терминал попросит секретный код.',
    bg: '#E0F2FE',
    icon: require('@/assets/icons/svgs/lock.svg'),
  },
  {
    id: 'pause',
    title: 'Пауза в 1 тап',
    text: 'Оплату улыбкой можно отключить и вернуть в любой момент.',
    bg: '#FEF3C7',
    icon: require('@/assets/icons/svgs/bolt.svg'),
  },
];

const FAQ = [
  {
    id: 'pos',
    q: 'Как оплатить на кассе?',
    a: 'Скажите кассиру «Оплачу улыбкой», посмотрите в камеру терминала 1–2 секунды и готово.',
  },
  {
    id: 'face',
    q: 'Кто видит моё лицо?',
    a: 'Биометрический шаблон хранится в защищённом контуре Сбер ID и не передаётся магазинам.',
  },
  {
    id: 'bonus',
    q: 'Когда придут бонусы?',
    a: 'Награды за серию и достижения приходят сразу, а Счастливый чек — через 14 дней после покупки.',
  },
];

export default function TrustScreen() {
  const { data, reload } = useDemoData(loadHome);
  const [noPinLimit, setNoPinLimit] = useState<number | null>(null);
  const [smilePaused, setSmilePaused] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [limitModal, setLimitModal] = useState(false);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<Record<string, boolean>>({});

  const currentLimit = noPinLimit ?? data?.trust.noPinLimit ?? 1000;
  const isPaused = smilePaused ?? data?.trust.smilePaused ?? false;

  async function savePatch(patch: { noPinLimit?: number; smilePaused?: boolean }) {
    setSaving(true);
    try {
      const updated = await updateTrust(patch);
      setNoPinLimit(updated.noPinLimit);
      setSmilePaused(updated.smilePaused);
      reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <TopBar bonusBalance={data?.bonusBalance} multiplier={data?.multiplier} />

          <Text style={styles.headerTitle}>Доверие</Text>

          {/* Hero-карточка */}
          <Animated.View entering={FadeInDown.duration(240)} style={styles.heroCard}>
            <View style={styles.timeBadge}>
              <Image source={require('@/assets/icons/svgs/clock.svg')} style={{ width: 14, height: 14 }} contentFit="contain" />
              <Text style={styles.timeText}>Около минуты</Text>
            </View>
            <Text style={styles.heroTitle}>Первая оплата улыбкой</Text>
            <Text style={styles.heroSub}>3 простых шага и шанс ×2 на первые три оплаты.</Text>
            <ButtonLink
              title="Открыть памятку"
              variant="primary"
              onPress={() =>
                setDetail({
                  title: 'Как подключить и оплатить',
                  body: '1. Откройте СберБанк Онлайн → Профиль → Оплата улыбкой.\n2. Подтвердите биометрию через Госуслуги.\n3. Найдите кассу на карте и посмотрите в камеру терминала.',
                })
              }
            />
          </Animated.View>

          {/* Свайп-карусель мифбастера */}
          <Text style={styles.sectionTitle}>Как работает защита</Text>
          <SwipeCardCarousel
            data={MYTH_CARDS}
            cardWidth={210}
            gap={10}
            keyExtractor={(item) => item.id}
            renderItem={(card) => (
              <View style={styles.mythCard}>
                <View style={[styles.mythIcon, { backgroundColor: card.bg }]}>
                  <Image source={card.icon} style={{ width: 22, height: 22 }} contentFit="contain" />
                </View>
                <Text style={styles.mythTitle}>{card.title}</Text>
                <Text style={styles.mythText}>{card.text}</Text>
              </View>
            )}
          />

          {/* Контроль оплаты (интерактивный) */}
          <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Контроль оплаты</Text>
          <View style={styles.controlCard}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                hapticTap('light');
                setLimitModal(true);
              }}
              style={styles.controlRow}
            >
              <View style={styles.badgeIcon}>
                <Image source={require('@/assets/icons/svgs/lock.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.controlTitle}>Лимит без кода улыбки</Text>
                <Text style={styles.controlSub}>Сейчас до {currentLimit.toLocaleString('ru-RU')} ₽</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.divider} />

            <View style={styles.controlRow}>
              <View style={[styles.badgeIcon, isPaused && { backgroundColor: '#FEF3C7' }]}>
                <Image source={require('@/assets/icons/svgs/shield.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.controlTitle}>Пауза оплаты улыбкой</Text>
                <Text style={[styles.controlSub, isPaused && { color: '#D97706' }]}>
                  {isPaused ? 'Оплата на паузе' : 'Оплата доступна'}
                </Text>
              </View>
              <Switch
                value={isPaused}
                disabled={saving}
                trackColor={{ false: '#CBD5E1', true: '#F59E0B' }}
                thumbColor="#FFFFFF"
                onValueChange={(next) => {
                  hapticTap('medium');
                  setSmilePaused(next);
                  void savePatch({ smilePaused: next });
                }}
              />
            </View>
          </View>

          {/* Частые вопросы */}
          <Text style={styles.sectionTitle}>Частые вопросы</Text>
          <View style={styles.faqCard}>
            {FAQ.map((item, idx) => {
              const open = !!openFaq[item.id];
              return (
                <View key={item.id}>
                  {idx > 0 && <View style={styles.divider} />}
                  <TouchableOpacity
                    style={styles.faqRow}
                    onPress={() => {
                      hapticTap('light');
                      setOpenFaq((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                    }}
                  >
                    <Text style={styles.faqQ}>{item.q}</Text>
                    <Text style={styles.chevron}>{open ? '⌃' : '›'}</Text>
                  </TouchableOpacity>
                  {open && <Text style={styles.faqA}>{item.a}</Text>}
                </View>
              );
            })}
          </View>

          {/* Модал выбора лимита */}
          <Modal visible={limitModal} transparent animationType="fade" onRequestClose={() => setLimitModal(false)}>
            <View style={styles.modalOverlay}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setLimitModal(false)} />
              <View style={styles.limitSheet}>
                <Text style={styles.limitTitle}>Лимит без кода улыбки</Text>
                <Text style={styles.limitSub}>Для покупок выше лимита терминал попросит код</Text>
                <View style={styles.limitGrid}>
                  {LIMIT_OPTIONS.map((val) => {
                    const active = val === currentLimit;
                    return (
                      <Pressable
                        key={val}
                        disabled={saving}
                        onPress={() => {
                          hapticTap('light');
                          setNoPinLimit(val);
                          setLimitModal(false);
                          void savePatch({ noPinLimit: val });
                        }}
                        style={[styles.limitChip, active && styles.limitChipActive]}
                      >
                        <Text style={[styles.limitChipText, active && { color: '#FFFFFF' }]}>
                          {val.toLocaleString('ru-RU')} ₽
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <ButtonLink title="Закрыть" variant="outline" onPress={() => setLimitModal(false)} />
              </View>
            </View>
          </Modal>

          <DetailSheet detail={detail} onClose={() => setDetail(null)} />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const darkInk = '#102B25';
const green = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 96 },
  headerTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: darkInk, marginBottom: 12 },

  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  timeText: { fontFamily: 'OpenSans_600SemiBold', fontSize: 12, color: darkInk },
  heroTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 22, color: darkInk },
  heroSub: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginTop: 4 },

  sectionTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: darkInk, marginBottom: 10 },

  mythCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    minHeight: 136,
  },
  mythIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  mythTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk, marginBottom: 4 },
  mythText: { fontFamily: 'OpenSans_400Regular', fontSize: 12, lineHeight: 17, color: '#506761' },

  controlCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  badgeIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#E6F3DC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk },
  controlSub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 1 },
  chevron: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: green },
  divider: { height: 1, backgroundColor: '#F1F5F9' },

  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  faqRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  faqQ: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk, flex: 1, paddingRight: 10 },
  faqA: { fontFamily: 'OpenSans_400Regular', fontSize: 13, lineHeight: 19, color: '#506761', paddingBottom: 14 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 43, 37, 0.45)',
    justifyContent: 'flex-end',
  },
  limitSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    paddingBottom: 28,
  },
  limitTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: darkInk },
  limitSub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 4, marginBottom: 14 },
  limitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  limitChip: {
    flexBasis: '48%',
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  limitChipActive: { backgroundColor: green },
  limitChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk },
});

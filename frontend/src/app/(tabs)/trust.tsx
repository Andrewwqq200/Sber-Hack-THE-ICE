import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { loadHome, updateTrust } from '@/api/home';
import { DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { FadeInItem } from '@/components/Motion';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { TopBar } from '@/components/ui/TopBar';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';

const LIMIT_PRESETS = [
  { value: 0, label: 'Без лимита' },
  { value: 500, label: '500 ₽' },
  { value: 1000, label: '1 000 ₽' },
  { value: 2500, label: '2 500 ₽' },
  { value: 5000, label: '5 000 ₽' },
] as const;

const formatLimit = (val: number) => val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const formatLimitLabel = (val: number) => (val === 0 ? 'Без лимита' : `${formatLimit(val)} ₽`);

const LIMIT_HINT = 'Введите 0 (без лимита) или сумму от 100 до 100 000 ₽';

const questions: InfoItem[] = [
  {
    title: 'Как оплатить на кассе?',
    icon: require('@/assets/icons/svgs/market.svg'),
    body: 'Выберите оплату улыбкой на терминале или попросите кассира. Посмотрите в камеру и дождитесь подтверждения.',
  },
  {
    title: 'Кто видит моё лицо?',
    icon: require('@/assets/icons/svgs/search.svg'),
    body: 'Кассир и магазин не получают ваше фото: терминал сверяет 3D-биометрию и передаёт только результат оплаты.',
  },
  {
    title: 'Что будет при возврате товара?',
    icon: require('@/assets/icons/svgs/shield.svg'),
    body: 'По правилам СберСпасибо кэшбэк за возвращённую покупку не должен уводить счёт в минус, поэтому в «СберУлыбке» мы не списываем уже зачисленные бонусы, не сбрасываем серию и не отбираем достижения. Заморозка 14 дней действует только на призы «Счастливого чека».',
  },
  {
    title: 'Когда придут бонусы?',
    icon: require('@/assets/icons/svgs/gift.svg'),
    body: 'Купоны партнёров за испытания открываются сразу после выполнения задания, серия оплат повышает шанс в «Счастливом чеке» до ×5, а призы «Счастливого чека» зачисляются после 14-дневного холда.',
  },
];

export default function TrustScreen() {
  const { top } = useSafeAreaInsets();
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [limitModalOpen, setLimitModalOpen] = useState(false);
  const [limitInput, setLimitInput] = useState('1000');
  const [limitInvalid, setLimitInvalid] = useState(false);

  useEffect(() => {
    if (data) syncFromDashboard(data);
  }, [data, syncFromDashboard]);

  const limit = data?.trust?.noPinLimit ?? 1000;
  const paused = data?.trust?.smilePaused ?? false;

  function openLimitSheet() {
    setLimitInput(String(limit));
    setLimitInvalid(false);
    setLimitModalOpen(true);
  }

  const trimmed = limitInput.trim();
  const parsedInput = trimmed === '' ? NaN : Number(trimmed);
  const isInputValid = Number.isInteger(parsedInput) && (parsedInput === 0 || (parsedInput >= 100 && parsedInput <= 100000));

  async function saveCustomLimit() {
    if (saving) return;
    if (!isInputValid) {
      setLimitInvalid(true);
      return;
    }
    setSaving(true);
    try {
      await updateTrust({ noPinLimit: parsedInput });
      reload();
      setLimitModalOpen(false);
    } catch {
      setLimitInvalid(true);
    } finally {
      setSaving(false);
    }
  }

  async function togglePause(val: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      await updateTrust({ smilePaused: val });
      reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <View style={[styles.safeArea, { paddingTop: top }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <TopBar balance={data?.balance} pendingBonuses={data?.pendingBonuses} />
          <Text style={styles.title}>Доверие</Text>

          {!data && !error ? (
            <ListSkeleton count={3} />
          ) : !data && error ? (
            <View style={styles.card}>
              <Text style={styles.muted} accessibilityRole="alert">{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </View>
          ) : (
            <>
              {/* Первая оплата улыбкой */}
              <FadeInItem delay={0}>
                <View style={styles.card}>
                  <View style={styles.badge}>
                    <Image source={require('@/assets/icons/svgs/clock.svg')} style={styles.badgeIcon} contentFit="contain" />
                    <Text style={styles.badgeText}>Около минуты</Text>
                  </View>
                  <Text style={styles.cardTitle}>Первая оплата улыбкой</Text>
                  <Text style={styles.cardDesc}>Три простых шага и уверенность на кассе с первой покупки.</Text>
                  <ButtonLink
                    title="Открыть памятку"
                    onPress={() =>
                      setDetail({
                        title: 'Как оплатить улыбкой',
                        body: '1. Найдите кассу на карте.\n2. Выберите оплату улыбкой на терминале.\n3. После оплаты проверьте баланс и историю на «Главной».',
                      })
                    }
                  />
                </View>
              </FadeInItem>

              <FadeInItem delay={70}>
                <Text style={styles.section}>Контроль оплаты</Text>
                <View style={styles.listCard}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Настроить лимит без кода улыбки"
                    style={styles.controlRow}
                    disabled={saving}
                    onPress={openLimitSheet}
                  >
                    <View style={styles.iconBox}>
                      <Image source={require('@/assets/icons/svgs/lock.svg')} style={styles.icon} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>Лимит без кода улыбки</Text>
                      <Text style={styles.muted}>
                        {limit === 0
                          ? 'Без подтверждения кодом · нажмите для смены'
                          : `Сейчас до ${formatLimit(limit)} ₽ · нажмите для смены`}
                      </Text>
                    </View>
                    <Text style={styles.limitChip}>{formatLimitLabel(limit)}</Text>
                  </TouchableOpacity>

                  <View style={[styles.controlRow, styles.divider]}>
                    <View style={styles.iconBox}>
                      <Image source={require('@/assets/icons/svgs/shield.svg')} style={styles.icon} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>Пауза оплаты улыбкой</Text>
                      <Text style={styles.muted}>{paused ? 'Оплата приостановлена' : 'Оплата доступна'}</Text>
                    </View>
                    <Switch
                      value={paused}
                      disabled={saving}
                      trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                      thumbColor={paused ? '#148F2C' : '#F8FAFC'}
                      onValueChange={(v) => void togglePause(v)}
                    />
                  </View>
                </View>
              </FadeInItem>

              <FadeInItem delay={140}>
                <Text style={styles.section}>Частые вопросы</Text>
                <InfoList
                  items={questions}
                  expandedTitle={expandedQuestion}
                  onSelect={(item) => setExpandedQuestion((current) => current === item.title ? null : item.title)}
                />
              </FadeInItem>
            </>
          )}
        </ScrollView>
      </View>

      <DetailSheet detail={detail} onClose={() => setDetail(null)} />

      <Modal
        visible={limitModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!saving) setLimitModalOpen(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!saving) setLimitModalOpen(false);
            }}
            accessibilityLabel="Закрыть настройку лимита"
          />
          <View style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Лимит без кода улыбки</Text>
            <Text style={styles.sheetSub}>
              Выберите быстрый пресет или укажите свою сумму в рублях
            </Text>

            <View style={styles.presetsRow}>
              {LIMIT_PRESETS.map((preset) => {
                const active = isInputValid && parsedInput === preset.value;
                return (
                  <TouchableOpacity
                    key={preset.value}
                    accessibilityRole="button"
                    style={[styles.presetPill, active && styles.presetPillActive]}
                    onPress={() => {
                      setLimitInput(String(preset.value));
                      setLimitInvalid(false);
                    }}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>Своя сумма (₽)</Text>
            <TextInput
              accessibilityLabel="Сумма лимита без кода в рублях"
              value={limitInput}
              onChangeText={(val) => {
                setLimitInput(val.replace(/[^0-9]/g, ''));
                setLimitInvalid(false);
              }}
              keyboardType="number-pad"
              placeholder="Например, 1500"
              placeholderTextColor="#94A3B8"
              maxLength={6}
              style={[styles.limitInput, limitInvalid && styles.limitInputError]}
            />
            <Text style={[styles.helperText, limitInvalid && styles.helperTextError]}>
              {LIMIT_HINT}
            </Text>

            <ButtonLink
              title="Сохранить"
              variant="primary"
              loading={saving}
              onPress={() => void saveCustomLimit()}
            />
            <ButtonLink
              title="Отмена"
              variant="outline"
              disabled={saving}
              onPress={() => setLimitModalOpen(false)}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontSemi = 'OpenSans_600SemiBold';
const fontRegular = 'OpenSans_400Regular';

const cardFlat = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(15,42,34,0.06)',
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F4F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 112 },
  title: { fontFamily: fontBold, fontSize: 30, color: '#000000', marginBottom: 12 },
  section: { fontFamily: fontBold, fontSize: 21, color: '#000000', marginTop: 18, marginBottom: 12 },
  muted: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  card: { ...cardFlat, padding: 18 },
  cardTitle: { fontFamily: fontBold, fontSize: 20, color: '#000000', marginTop: 8 },
  cardDesc: { fontFamily: fontRegular, fontSize: 14, color: '#506761', marginTop: 4, lineHeight: 20 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#E6F4EA',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeIcon: { width: 14, height: 14 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#102B25' },

  listCard: { ...cardFlat, overflow: 'hidden' },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
  rowTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  limitChip: {
    fontFamily: fontBold,
    fontSize: 13,
    color: '#148F2C',
    backgroundColor: '#E6F4EA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    fontVariant: ['tabular-nums'],
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 41, 32, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    fontFamily: fontBold,
    fontSize: 20,
    color: '#102B25',
  },
  sheetSub: {
    fontFamily: fontRegular,
    fontSize: 13,
    color: '#506761',
    marginTop: 4,
    marginBottom: 14,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  presetPill: {
    backgroundColor: '#F2F4F3',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  presetPillActive: {
    backgroundColor: '#E6F4EA',
    borderColor: '#148F2C',
  },
  presetText: {
    fontFamily: fontBold,
    fontSize: 13,
    color: '#102B25',
    fontVariant: ['tabular-nums'],
  },
  presetTextActive: {
    color: '#148F2C',
  },
  inputLabel: {
    fontFamily: fontSemi,
    fontSize: 12.5,
    color: '#45665B',
    marginBottom: 6,
  },
  limitInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: fontBold,
    fontSize: 16,
    color: '#102B25',
    fontVariant: ['tabular-nums'],
  },
  limitInputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  helperText: {
    fontFamily: fontRegular,
    fontSize: 12,
    color: '#506761',
    marginTop: 6,
  },
  helperTextError: {
    color: '#DC2626',
    fontFamily: fontSemi,
  },
});

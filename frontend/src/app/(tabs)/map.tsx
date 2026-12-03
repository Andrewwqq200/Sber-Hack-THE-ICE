import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { WebView } from 'react-native-webview';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import Svg, { Path, Rect } from 'react-native-svg';

import { loadCashpoints, type CashCategory, type CashPoint } from '@/api/home';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { TopBar } from '@/components/TopBar';
import { AnimatedSegmentTabs, hapticTap } from '@/components/AnimatedPrimitives';
import { ButtonLink } from '@/components/ui/button/Button';
import {
  DEFAULT_DEMO_COORDS,
  distanceMeters,
  formatDistance,
  useUserLocation,
} from '@/hooks/use-user-location';

type FilterKind = 'all' | 'nearby' | CashCategory;

const FALLBACK_POINTS: CashPoint[] = [
  { id: 'cp-1', title: 'Кофейня «Север»', address: 'ул. Кирова, 18', category: 'coffee', coords: [129.7324, 62.0281], verifiedToday: true, active: true },
  { id: 'cp-2', title: 'Зелёный маркет', address: 'пр. Ленина, 25', category: 'groceries', coords: [129.7362, 62.0296], verifiedToday: true, active: true },
  { id: 'cp-3', title: 'Аптека у сквера', address: 'ул. Кирова, 24', category: 'pharmacy', coords: [129.7348, 62.0272], verifiedToday: true, active: true },
  { id: 'cp-4', title: 'Кофе с собой', address: 'ул. Орджоникидзе, 36', category: 'coffee', coords: [129.7301, 62.0264], verifiedToday: true, active: true },
  { id: 'cp-5', title: 'Магазин «Город»', address: 'ул. Дзержинского, 14', category: 'groceries', coords: [129.7390, 62.0312], verifiedToday: false, active: true },
  { id: 'cp-6', title: 'Аптека «Здоровье»', address: 'пр. Ленина, 17', category: 'pharmacy', coords: [129.7285, 62.0290], verifiedToday: true, active: true },
];

const KEY = process.env.EXPO_PUBLIC_DGIS_API_KEY ?? '';

const CATEGORY_LABEL: Record<CashCategory, string> = {
  coffee: 'Кофейня',
  groceries: 'Продукты',
  pharmacy: 'Аптека',
};

function categoryIcon(cat: CashCategory) {
  if (cat === 'coffee') return require('@/assets/icons/svgs/coffee.svg');
  if (cat === 'pharmacy') return require('@/assets/icons/svgs/pharmacy.svg');
  return require('@/assets/icons/svgs/market.svg');
}

const buildMapHtml = (apiKey: string, points: CashPoint[], userCoords: [number, number], selectedId: string | null) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; overflow: hidden; }
    .pin { width: 32px; height: 32px; border-radius: 16px; background: #fff; border: 2.5px solid #148F2C; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 8px rgba(0,0,0,.22); font-size: 14px; }
    .pin.active { background: #148F2C; color: #fff; transform: scale(1.18); }
    .me-wrap { width: 22px; height: 22px; border-radius: 11px; background: rgba(59,130,246,0.25); display: flex; align-items: center; justify-content: center; }
    .me-dot { width: 12px; height: 12px; border-radius: 6px; background: #2563EB; border: 2px solid #fff; }
  </style>
  <script src="https://mapgl.2gis.com/api/js/v1"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const pts = ${JSON.stringify(points)};
    const me = ${JSON.stringify(userCoords)};
    const selectedId = ${JSON.stringify(selectedId)};
    const map = new mapgl.Map('map', {
      center: me || pts[0]?.coords || [129.7335, 62.0281],
      zoom: 15,
      key: ${JSON.stringify(apiKey)},
    });
    const meEl = document.createElement('div');
    meEl.innerHTML = '<div class="me-wrap"><div class="me-dot"></div></div>';
    new mapgl.HtmlMarker(map, { coordinates: me, html: meEl.firstChild });
    pts.forEach((pt) => {
      const el = document.createElement('div');
      const cls = pt.id === selectedId ? 'pin active' : 'pin';
      const icon = pt.category === 'coffee' ? '☕' : pt.category === 'pharmacy' ? '✚' : '🛒';
      el.innerHTML = '<div class="' + cls + '">' + icon + '</div>';
      el.firstChild.onclick = () => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(pt.id);
      new mapgl.HtmlMarker(map, { coordinates: pt.coords, html: el.firstChild });
    });
  </script>
</body>
</html>`;

type PointWithDistance = CashPoint & { meters: number };

function InteractiveVectorMap({
  points,
  userCoords,
  selectedId,
  onSelect,
}: {
  points: PointWithDistance[];
  userCoords: [number, number];
  selectedId: string | null;
  onSelect: (pt: PointWithDistance) => void;
}) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1, { duration: 1300 }), withTiming(0, { duration: 1300 })),
      -1,
      false
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.85]) }],
    opacity: interpolate(pulse.value, [0, 1], [0.5, 0]),
  }));

  // Project points + userCoords nicely into [14%, 86%] box
  const allCoords = [...points.map((p) => p.coords), userCoords];
  const lons = allCoords.map((c) => c[0]);
  const lats = allCoords.map((c) => c[1]);
  const minLon = Math.min(...lons, DEFAULT_DEMO_COORDS[0] - 0.006);
  const maxLon = Math.max(...lons, DEFAULT_DEMO_COORDS[0] + 0.006);
  const minLat = Math.min(...lats, DEFAULT_DEMO_COORDS[1] - 0.003);
  const maxLat = Math.max(...lats, DEFAULT_DEMO_COORDS[1] + 0.003);

  const project = (c: [number, number]) => {
    const xPct = 14 + ((c[0] - minLon) / Math.max(0.0001, maxLon - minLon)) * 72;
    const yPct = 84 - ((c[1] - minLat) / Math.max(0.0001, maxLat - minLat)) * 68;
    return {
      left: `${Math.max(8, Math.min(90, xPct))}%` as const,
      top: `${Math.max(10, Math.min(86, yPct))}%` as const,
    };
  };

  const userPos = project(userCoords);

  return (
    <View style={s.vectorMap}>
      {/* Stylized city map grid (streets, park, river) */}
      <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Rect width="360" height="260" fill="#EAECE6" />
        {/* Park area */}
        <Path d="M-10,0 L125,0 L95,78 L-10,95 Z" fill="#CEE5C9" />
        {/* River */}
        <Path d="M275,-10 C260,70 295,140 278,270 L318,270 C335,140 300,70 315,-10 Z" fill="#C7E4F3" />
        {/* Blocks */}
        <Rect x="22" y="105" width="76" height="48" rx="6" fill="#DFE2DC" />
        <Rect x="115" y="40" width="84" height="58" rx="6" fill="#DFE2DC" />
        <Rect x="118" y="114" width="70" height="56" rx="6" fill="#DFE2DC" />
        <Rect x="208" y="110" width="52" height="58" rx="6" fill="#DFE2DC" />
        <Rect x="36" y="176" width="88" height="54" rx="6" fill="#DFE2DC" />
        <Rect x="148" y="186" width="94" height="50" rx="6" fill="#DFE2DC" />
        {/* Main roads */}
        <Path d="M0,165 L360,104" stroke="#FFF9DF" strokeWidth="12" />
        <Path d="M138,0 L92,260" stroke="#FFF9DF" strokeWidth="10" />
        <Path d="M210,0 L195,260" stroke="#FFFFFF" strokeWidth="6" />
        <Path d="M0,92 L360,55" stroke="#FFFFFF" strokeWidth="6" />
      </Svg>

      {/* User GPS Dot */}
      <View style={[s.userPinAnchor, userPos]} pointerEvents="none">
        <Animated.View style={[s.userPulse, pulseStyle]} />
        <View style={s.userDot} />
      </View>

      {/* Cashpoint pins */}
      {points.map((pt) => {
        const active = pt.id === selectedId;
        const pos = project(pt.coords);
        return (
          <Pressable
            key={pt.id}
            accessibilityRole="button"
            accessibilityLabel={pt.title}
            onPress={() => {
              hapticTap('light');
              onSelect(pt);
            }}
            style={[s.pinBtn, pos, active && s.pinBtnActive]}
          >
            <Image
              source={categoryIcon(pt.category)}
              style={s.pinIcon}
              tintColor={active ? '#FFFFFF' : undefined}
              contentFit="contain"
            />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function MapScreen() {
  const [rawPoints, setRawPoints] = useState<CashPoint[]>(FALLBACK_POINTS);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listExpanded, setListExpanded] = useState(false);

  const { coords: userCoords, status: locStatus, refreshLocation } = useUserLocation();

  useEffect(() => {
    let active = true;
    void loadCashpoints()
      .then((list) => {
        if (active && list.length > 0) setRawPoints(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const points = useMemo<PointWithDistance[]>(() => {
    const q = query.trim().toLowerCase();
    return rawPoints
      .map((p) => ({ ...p, meters: distanceMeters(userCoords, p.coords) }))
      .filter((p) => {
        const okCat =
          filter === 'all' ||
          (filter === 'nearby' ? p.meters <= 650 : p.category === filter);
        const okQ =
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q);
        return okCat && okQ;
      })
      .sort((a, b) => a.meters - b.meters);
  }, [rawPoints, userCoords, filter, query]);

  const activePoint =
    points.find((p) => p.id === selectedId) ?? points[0] ?? null;
  const nearestId = points[0]?.id ?? null;

  const html = useMemo(
    () => buildMapHtml(KEY, points, userCoords, activePoint?.id ?? null),
    [points, userCoords, activePoint?.id]
  );

  function openDirections(pt: PointWithDistance) {
    hapticTap('light');
    const url = `https://2gis.ru/yakutsk/geo/${pt.coords[0]},${pt.coords[1]}`;
    void Linking.openURL(url).catch(() => undefined);
  }

  return (
    <ThemedView style={s.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <SafeAreaView style={s.safe}>
          <TopBar />

          <Text style={s.h1}>Карта касс</Text>
          <Text style={s.sub}>Где работает оплата улыбкой рядом с вами</Text>

          <View style={s.search}>
            <Image source={require('@/assets/icons/svgs/search.svg')} style={{ width: 18, height: 18, marginRight: 8 }} contentFit="contain" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Магазин, кофейня или аптека"
              placeholderTextColor="#7D8D87"
              style={s.input}
            />
          </View>

          <AnimatedSegmentTabs
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'Все' },
              { id: 'nearby', label: 'Рядом' },
              { id: 'coffee', label: 'Кофе' },
              { id: 'groceries', label: 'Еда' },
              { id: 'pharmacy', label: 'Аптеки' },
            ]}
            style={{ marginBottom: 12 }}
          />

          {/* Карта */}
          <View style={s.mapBox}>
            {Platform.OS !== 'web' && KEY ? (
              <WebView
                source={{ html, baseUrl: 'http://localhost' }}
                style={{ flex: 1 }}
                javaScriptEnabled
                domStorageEnabled
                originWhitelist={['*']}
                onMessage={(e) => setSelectedId(e.nativeEvent.data)}
              />
            ) : (
              <InteractiveVectorMap
                points={points}
                userCoords={userCoords}
                selectedId={activePoint?.id ?? null}
                onSelect={(pt) => setSelectedId(pt.id)}
              />
            )}

            <View style={s.mapBadge}>
              <View style={[s.gpsDot, locStatus === 'live' && { backgroundColor: '#2563EB' }]} />
              <Text style={s.mapBadgeText}>
                {locStatus === 'live' ? 'Геолокация вкл.' : locStatus === 'loading' ? 'Поиск GPS…' : 'Якутск · демо'}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Моё местоположение"
              onPress={() => {
                hapticTap('light');
                void refreshLocation();
              }}
              style={s.locateBtn}
            >
              <Image source={require('@/assets/icons/svgs/target.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
            </Pressable>
          </View>

          {/* Выбранная касса */}
          {activePoint ? (
            <Animated.View entering={FadeInDown.duration(200)} style={s.selectedCard}>
              <View style={s.sheetHandle} />
              <View style={s.selectedTop}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={s.selectedTitle}>{activePoint.title}</Text>
                  <Text style={s.selectedMeta}>
                    {CATEGORY_LABEL[activePoint.category]} · {formatDistance(activePoint.meters)} от вас
                  </Text>
                  <Text style={s.selectedAddr}>{activePoint.address}</Text>
                </View>
                <View style={s.selectedIconBox}>
                  <Image source={categoryIcon(activePoint.category)} style={{ width: 22, height: 22 }} contentFit="contain" />
                </View>
              </View>

              <View style={s.verifiedRow}>
                {activePoint.id === nearestId && (
                  <View style={s.nearestPill}>
                    <Text style={s.nearestText}>★ Ближайшая</Text>
                  </View>
                )}
                <View style={[s.verifiedPill, !activePoint.verifiedToday && s.unverifiedPill]}>
                  <Text style={[s.verifiedText, !activePoint.verifiedToday && { color: '#64748B' }]}>
                    {activePoint.verifiedToday ? '✓ Проверено сегодня' : 'Терминал Сбера'}
                  </Text>
                </View>
              </View>

              <View style={s.actionRow}>
                <ButtonLink
                  title="Как добраться"
                  onPress={() => openDirections(activePoint)}
                  style={{ flex: 1 }}
                />
                <ButtonLink
                  title="Оплатить (демо)"
                  variant="outline"
                  onPress={() => router.navigate('/')}
                  style={{ flex: 1 }}
                />
              </View>
            </Animated.View>
          ) : (
            <View style={s.selectedCard}>
              <Text style={s.selectedTitle}>Кассы не найдены</Text>
              <Text style={s.selectedMeta}>Попробуйте сбросить фильтр или изменить поиск</Text>
            </View>
          )}

          {/* Раскрывающийся список касс */}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              hapticTap('light');
              setListExpanded((v) => !v);
            }}
            style={s.listToggleCard}
          >
            <Text style={s.listToggleText}>Кассы списком · {points.length}</Text>
            <Text style={s.listChevron}>{listExpanded ? '⌄' : '›'}</Text>
          </TouchableOpacity>

          {listExpanded &&
            points.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  hapticTap('light');
                  setSelectedId(item.id);
                }}
                style={[s.listItem, activePoint?.id === item.id && s.listItemActive]}
              >
                <View style={s.listIconBox}>
                  <Image source={categoryIcon(item.category)} style={{ width: 20, height: 20 }} contentFit="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.listTitle}>{item.title}</Text>
                  <Text style={s.listMeta}>{item.address}</Text>
                </View>
                <Text style={s.listDist}>{formatDistance(item.meters)}</Text>
              </TouchableOpacity>
            ))}
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const s = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 96 },
  h1: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: dark },
  sub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 2, marginBottom: 12 },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  input: { flex: 1, fontFamily: 'OpenSans_400Regular', fontSize: 14, color: dark },

  mapBox: {
    height: 268,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#EAECE6',
    borderWidth: 1,
    borderColor: '#D6E2DC',
    marginBottom: 14,
    position: 'relative',
  },
  vectorMap: { flex: 1, position: 'relative' },
  userPinAnchor: {
    position: 'absolute',
    width: 24,
    height: 24,
    marginLeft: -12,
    marginTop: -12,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  userPulse: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(37, 99, 235, 0.35)',
  },
  userDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#2563EB',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  pinBtn: {
    position: 'absolute',
    width: 34,
    height: 34,
    marginLeft: -17,
    marginTop: -17,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: green,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 6,
  },
  pinBtnActive: {
    backgroundColor: green,
    transform: [{ scale: 1.18 }],
    zIndex: 10,
  },
  pinIcon: { width: 17, height: 17 },

  mapBadge: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  gpsDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#148F2C' },
  mapBadgeText: { fontFamily: 'OpenSans_600SemiBold', fontSize: 12, color: dark },
  locateBtn: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },

  selectedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  selectedTop: { flexDirection: 'row', alignItems: 'flex-start' },
  selectedTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: dark },
  selectedMeta: { fontFamily: 'OpenSans_600SemiBold', fontSize: 13, color: '#506761', marginTop: 2 },
  selectedAddr: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#64748B', marginTop: 2 },
  selectedIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  nearestPill: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  nearestText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#B45309' },
  verifiedPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  unverifiedPill: { backgroundColor: '#F1F5F9' },
  verifiedText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 2 },

  listToggleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  listToggleText: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  listChevron: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: green },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    gap: 10,
  },
  listItemActive: { borderColor: green, backgroundColor: '#F0FDF4' },
  listIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 14, color: dark },
  listMeta: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761' },
  listDist: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },
});

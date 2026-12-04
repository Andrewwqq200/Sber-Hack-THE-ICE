import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';

import { loadCashpoints, type CashCategory, type CashPoint } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { CATEGORY_PATHS, CategoryIcon } from '@/components/ui/CategoryIcon';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { TopBar } from '@/components/ui/TopBar';
import { useSession } from '@/services/session';

type Category = 'all' | 'nearby' | CashCategory;

const KEY = process.env.EXPO_PUBLIC_DGIS_API_KEY ?? '';

const FILTERS: { id: Category; label: string }[] = [
  { id: 'coffee', label: 'Кофейни' },
  { id: 'groceries', label: 'Продукты' },
  { id: 'pharmacy', label: 'Аптеки' },
  { id: 'restaurant', label: 'Рестораны' },
  { id: 'supermarket', label: 'Супермаркеты' },
  { id: 'beauty', label: 'Салоны красоты' },
  { id: 'fitness', label: 'Фитнес' },
  { id: 'nearby', label: 'Рядом' },
];

const CATEGORY_LABELS: Record<CashCategory, string> = {
  coffee: 'Кофейня',
  groceries: 'Продукты',
  pharmacy: 'Аптека',
  restaurant: 'Ресторан',
  supermarket: 'Супермаркет',
  beauty: 'Салон красоты',
  fitness: 'Фитнес',
};

const FALLBACK_POINTS: CashPoint[] = [
  { id: 'cp-1', title: 'Кофейня «Север»', address: 'ул. Кирова, 18', category: 'coffee', coords: [129.7324, 62.0281], verifiedToday: true, active: true },
  { id: 'cp-2', title: 'Зелёный маркет', address: 'пр. Ленина, 25', category: 'groceries', coords: [129.7362, 62.0296], verifiedToday: true, active: true },
  { id: 'cp-3', title: 'Аптека у сквера', address: 'ул. Кирова, 24', category: 'pharmacy', coords: [129.7348, 62.0272], verifiedToday: true, active: true },
];

const NEARBY_RADIUS_M = 800;

type PointWithDistance = CashPoint & { distanceM: number | null };

function distanceMeters([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

const formatDistance = (m: number | null) =>
  m == null ? '–' : m < 1000 ? Math.round(m / 10) * 10 + ' м' : (m / 1000).toFixed(1).replace('.', ',') + ' км';

const DEMO_CASHPOINTS = new Set(['cp-1', 'cp-2', 'cp-3', 'cp-4', 'cp-5', 'cp-6']);

async function openIn2Gis(point: CashPoint, origin: [number, number] | null) {
  // Seeded terminals use approximate coordinates. Let 2GIS find the street address.
  const url = DEMO_CASHPOINTS.has(point.id)
    ? 'https://2gis.ru/yakutsk/search/' + encodeURIComponent(point.address)
    : ROUTE_URL + (origin?.join(',') ?? '') + '|' + point.coords.join(',');
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Не удалось открыть 2ГИС');
  }
}

const ROUTE_URL = 'https://2gis.ru/yakutsk/directions/tab/pedestrian/points/';

const PIN_SHARED_CSS = `
  .smile-pin { position: relative; width: 34px; height: 34px; border-radius: 50%; background: #FFFFFF; border: 2.5px solid #148F2C; box-shadow: 0 3px 8px rgba(15,42,34,.22); display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
  .smile-pin.nearest { width: 38px; height: 38px; background: #148F2C; border: 2.5px solid #FFFFFF; }
  .smile-pin svg { width: 17px; height: 17px; display: block; }
  .smile-pin .pin-check { position: absolute; top: -4px; right: -4px; width: 14px; height: 14px; border-radius: 50%; background: #148F2C; border: 1.5px solid #FFFFFF; color: #FFFFFF; font-size: 9px; font-weight: 700; line-height: 11px; text-align: center; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
  .map-legend { position: absolute; left: 10px; bottom: 10px; z-index: 1000; background: rgba(255,255,255,0.95); color: #102B25; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 12px; box-shadow: 0 2px 8px rgba(15,42,34,.14); pointer-events: none; }
  .map-legend span { color: #148F2C; margin-right: 3px; }
`;

const PIN_MARKER_SCRIPT = `
  const categoryPaths = ${JSON.stringify(CATEGORY_PATHS)};
  function catSvg(cat, color) {
    if (categoryPaths[cat]) {
      return '<svg viewBox="0 0 24 24" fill="none"><path d="' + categoryPaths[cat] + '" stroke="' + color + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (cat === 'coffee') {
      return '<svg viewBox="0 0 24 24" fill="none"><path d="M4 9H16V14C16 17.3 13.3 20 10 20C6.7 20 4 17.3 4 14V9Z" stroke="' + color + '" stroke-width="2.1" stroke-linejoin="round"/><path d="M16 10.5H18C19.4 10.5 20.5 11.6 20.5 13C20.5 14.4 19.4 15.5 18 15.5H16" stroke="' + color + '" stroke-width="2.1" stroke-linecap="round"/><path d="M7.5 4.5V6.5M12.5 4.5V6.5" stroke="' + color + '" stroke-width="2.1" stroke-linecap="round"/></svg>';
    }
    if (cat === 'pharmacy') {
      return '<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="3.5" width="17" height="17" rx="4" stroke="' + color + '" stroke-width="2.1"/><path d="M12 8V16M8 12H16" stroke="' + color + '" stroke-width="2.3" stroke-linecap="round"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none"><path d="M4 9.5L5.5 5H18.5L20 9.5M4 9.5H20M5.5 12V19H18.5V12" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 19V15H14V19" stroke="' + color + '" stroke-width="2" stroke-linejoin="round"/></svg>';
  }
  function escapeHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function pinHtml(pt, isNearest) {
    const cls = isNearest ? 'smile-pin nearest' : 'smile-pin';
    const iconColor = isNearest ? '#FFFFFF' : '#148F2C';
    const check = pt.verifiedToday ? '<span class="pin-check">✓</span>' : '';
    return '<div class="' + cls + '" title="' + escapeHtml(pt.title) + '">' + catSvg(pt.category, iconColor) + check + '</div>';
  }
`;

const MAP_UPDATE_SCRIPT = `
  window.addEventListener('message', (event) => {
    if (event.source === window.parent && event.data?.type === 'smile-map-update') {
      window.updateSmileMap(event.data);
    }
  });
`;

const build2GisHtml = (apiKey: string) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; overflow: hidden; position: relative; }
    ${PIN_SHARED_CSS}
  </style>
  <script src="https://mapgl.2gis.com/api/js/v1"></script>
</head>
<body>
  <div id="map"></div>
  <div class="map-legend"><span>✓</span>Терминал проверен</div>
  <script>
    ${PIN_MARKER_SCRIPT}
    const map = new mapgl.Map('map', {
      center: [129.7335, 62.0281],
      zoom: 13,
      pitch: 45,
      key: ${JSON.stringify(apiKey)},
      graphicsPreset: 'immersive',
      style: '8780eed4-0428-4982-b615-aa6cf04d8f5f',
      styleState: { immersiveRoadsOn: true },
    });
    let markers = [];
    let userMarker;
    window.updateSmileMap = ({ points, userLocation, nearestId }) => {
      if (userLocation && !userMarker) {
        const el = document.createElement('div');
        el.style.cssText = 'width:16px;height:16px;background:#4285F4;border:3px solid #fff;border-radius:50%;box-shadow:0 0 8px rgba(0,0,0,.4)';
        userMarker = new mapgl.HtmlMarker(map, { coordinates: userLocation, html: el });
      }
      markers.forEach((marker) => marker.destroy());
      markers = points.map((pt) => {
        const wrap = document.createElement('div');
        wrap.innerHTML = pinHtml(pt, pt.id === nearestId);
        const markerEl = wrap.firstChild;
        const verifiedNote = pt.verifiedToday ? ' · ✓ Терминал проверен' : '';
        markerEl.title = pt.title + ' (' + pt.address + verifiedNote + ')';
        return new mapgl.HtmlMarker(map, { coordinates: pt.coords, html: markerEl });
      });
    };
    ${MAP_UPDATE_SCRIPT}
  </script>
</body>
</html>`;

const build2GisRasterHtml = () => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; background: #eef3ef; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; position: relative; }
    .user-dot { width: 16px; height: 16px; border-radius: 50%; background: #4285F4; border: 3px solid #fff; box-shadow: 0 0 8px rgba(66,133,244,.65); }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.85; margin: 0 8px 6px 0 !important; padding: 1px 6px !important; border-radius: 6px !important; background: rgba(255,255,255,0.85) !important; }
    ${PIN_SHARED_CSS}
  </style>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
</head>
<body>
  <div id="map"></div>
  <div class="map-legend"><span>✓</span>Терминал проверен</div>
  <script>
    ${PIN_MARKER_SCRIPT}
    const map = L.map('map', { zoomControl: true, attributionControl: false }).setView([62.0281, 129.7335], 13);
    L.control.attribution({ prefix: false }).addTo(map);
    L.tileLayer('https://tile{s}.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1', {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 18,
      attribution: '© 2ГИС',
    }).addTo(map);
    const markers = L.layerGroup().addTo(map);
    let userMarker;
    window.updateSmileMap = ({ points, userLocation, nearestId }) => {
      if (userLocation && !userMarker) {
        const icon = L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
        userMarker = L.marker([userLocation[1], userLocation[0]], { icon }).addTo(map).bindPopup('<b>Вы здесь</b>');
      }
      markers.clearLayers();
      points.forEach((pt) => {
        const isNearest = pt.id === nearestId;
        const size = isNearest ? 38 : 34;
        const icon = L.divIcon({ className: '', html: pinHtml(pt, isNearest), iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
        const verifiedHtml = pt.verifiedToday ? '<br><span style="color:#148F2C;font-weight:700">✓ Терминал проверен</span>' : '';
        L.marker([pt.coords[1], pt.coords[0]], { icon }).addTo(markers).bindPopup('<b>' + escapeHtml(pt.title) + '</b><br>' + escapeHtml(pt.address) + verifiedHtml);
      });
    };
    ${MAP_UPDATE_SCRIPT}
  </script>
</body>
</html>`;

const mapHtml = KEY ? build2GisHtml(KEY) : build2GisRasterHtml();
const mapSource = { html: mapHtml, baseUrl: 'https://localhost' };

export default function MapScreen() {
  const { stats, refreshStats } = useSession();
  const [rawPoints, setRawPoints] = useState<CashPoint[]>(FALLBACK_POINTS);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category>('all');
  const [locating, setLocating] = useState(true);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const nativeMap = useRef<WebView<unknown>>(null);
  const webMap = useRef<HTMLIFrameElement>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshStats();
    }, [refreshStats])
  );

  useEffect(() => {
    let active = true;
    void loadCashpoints().then(
      (list) => {
        if (active) setRawPoints(list);
      },
      () => undefined
    );
    async function getLocation() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !active) return;
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (active) setUserLocation([location.coords.longitude, location.coords.latitude]);
      } catch {
        // The list remains usable without geolocation.
      } finally {
        if (active) setLocating(false);
      }
    }
    void getLocation();
    return () => {
      active = false;
    };
  }, []);

  const withDistance = useMemo<PointWithDistance[]>(() => {
    const list = rawPoints.map((p) => ({
      ...p,
      distanceM: userLocation ? distanceMeters(userLocation, [p.coords[0], p.coords[1]]) : null,
    }));
    return userLocation ? [...list].sort((a, b) => a.distanceM! - b.distanceM!) : list;
  }, [rawPoints, userLocation]);

  const points = useMemo(() => {
    const q = query.trim().toLowerCase();
    return withDistance.filter((p) => {
      const okCat =
        filter === 'all' ||
        (filter === 'nearby'
          ? p.distanceM != null && p.distanceM <= NEARBY_RADIUS_M
          : p.category === filter);
      const okQ = !q || p.title.toLowerCase().includes(q) || p.address.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [withDistance, query, filter]);

  const nearest = userLocation ? points[0] ?? null : null;

  const updateMap = useCallback(() => {
    const data = { type: 'smile-map-update', points, userLocation, nearestId: nearest?.id ?? null };
    if (Platform.OS === 'web') {
      webMap.current?.contentWindow?.postMessage(data, window.location.origin);
    } else {
      const encoded = JSON.stringify(data).replace(/</g, '\\u003c');
      nativeMap.current?.injectJavaScript('window.updateSmileMap?.(' + encoded + '); true;');
    }
  }, [points, userLocation, nearest]);

  useEffect(updateMap, [updateMap]);

  const renderCashpointCard = (item: PointWithDistance, isNearestCard: boolean) => (
    <View style={s.card}>
      <View style={s.cardRow}>
        <CategoryIcon category={item.category} size={44} />
        <View style={{ flex: 1 }}>
          <View style={s.titleRow}>
            <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
            <View style={s.distanceChip}>
              <Text style={s.distanceChipText}>{formatDistance(item.distanceM)}</Text>
            </View>
          </View>
          <Text style={s.cardSub} numberOfLines={1}>
            {CATEGORY_LABELS[item.category]} · {item.address}
          </Text>
          {(isNearestCard || item.verifiedToday) && (
            <View style={s.badgesLine}>
              {isNearestCard && (
                <View style={s.nearestPill}>
                  <Text style={s.nearestPillText}>Ближайшая</Text>
                </View>
              )}
              {item.verifiedToday && (
                <View style={s.verifiedBadge}>
                  <Text style={s.verifiedText}>✓ Проверено</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </View>
      <ButtonLink
        title={DEMO_CASHPOINTS.has(item.id) ? 'Адрес в 2ГИС' : 'Маршрут в 2ГИС'}
        variant={isNearestCard ? 'primary' : 'outline'}
        onPress={() => void openIn2Gis(item, userLocation)}
      />
    </View>
  );

  return (
    <ThemedView style={s.container}>
      <GradientCard />
      <SafeAreaView style={s.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
          <TopBar balance={stats.balance} pendingBonuses={stats.pendingBonuses} />
          <Text style={s.h1}>Карта касс</Text>
          <Text style={s.sub}>Найдите, где можно оплатить улыбкой.</Text>

          <View style={s.search}>
            <Image source={require('@/assets/icons/svgs/search.svg')} style={{ width: 20, height: 20, marginRight: 8 }} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Магазин, кофейня или аптека"
              placeholderTextColor="#7D8D87"
              style={s.input}
            />
          </View>

          <View style={s.filters}>
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <TouchableOpacity
                  key={f.id}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => setFilter(active ? 'all' : f.id)}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]} numberOfLines={1}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <FadeInItem delay={0}>
            <View style={s.mapBox}>
              {Platform.OS === 'web' ? (
                React.createElement('iframe', {
                  title: 'Карта касс Якутска',
                  srcDoc: mapHtml,
                  ref: webMap,
                  onLoad: updateMap,
                  style: { width: '100%', height: '100%', border: 0 },
                })
              ) : (
                <WebView<unknown>
                  ref={nativeMap}
                  source={mapSource}
                  onLoad={updateMap}
                  style={{ flex: 1 }}
                  javaScriptEnabled
                  domStorageEnabled
                  originWhitelist={['*']}
                />
              )}
            </View>
          </FadeInItem>

          {!points.length && (filter !== 'nearby' || userLocation) && (
            <Text style={s.hint}>Подходящих касс не найдено</Text>
          )}

          {!userLocation && (
            <Text style={s.hint}>
              {locating ? 'Определяем ваше местоположение…' : 'Геолокация недоступна. Можно искать по названию или адресу.'}
            </Text>
          )}

          {points.map((item, idx) => (
            <FadeInItem key={item.id} delay={Math.min(160, 60 + idx * 35)}>
              {renderCashpointCard(item, item.id === nearest?.id)}
            </FadeInItem>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const cardFlat = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(15,42,34,0.06)',
};

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F4F3' },
  safe: { flex: 1, zIndex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 100 },
  h1: { fontFamily: 'OpenSans_700Bold', fontSize: 30, color: '#000000', marginTop: 0 },
  sub: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#38534A', marginTop: 2, marginBottom: 10 },
  search: {
    ...cardFlat,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 10,
  },
  input: { flex: 1, fontFamily: 'OpenSans_400Regular', fontSize: 15, color: dark },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexShrink: 1,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#DCFCE7', borderColor: 'rgba(20,143,44,0.22)' },
  chipText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: dark },
  chipTextActive: { color: green },

  mapBox: {
    ...cardFlat,
    height: 225,
    overflow: 'hidden',
    backgroundColor: '#E6ECE8',
    marginBottom: 12,
  },

  hint: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginBottom: 12 },
  card: { ...cardFlat, padding: 16, marginBottom: 12 },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  distanceChip: { backgroundColor: '#F1F5F9', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  distanceChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: '#38534A' },
  badgesLine: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  nearestPill: { backgroundColor: '#FEF3C7', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  nearestPillText: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: '#92400E' },
  verifiedBadge: { backgroundColor: '#E6F4EA', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  verifiedText: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: green },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 17, color: '#000000', flex: 1 },
  cardSub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 2 },
});

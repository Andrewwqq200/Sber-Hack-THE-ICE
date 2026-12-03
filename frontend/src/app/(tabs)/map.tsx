import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { Image } from 'expo-image';

import { loadCashpoints, type CashPoint } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';

type Category = 'all' | 'nearby' | 'groceries' | 'coffee' | 'pharmacy';

const KEY = process.env.EXPO_PUBLIC_DGIS_API_KEY ?? '';

const FILTERS: { id: Category; label: string }[] = [
  { id: 'nearby', label: 'Рядом' },
  { id: 'groceries', label: 'Продукты' },
  { id: 'coffee', label: 'Кофейни' },
  { id: 'pharmacy', label: 'Аптеки' },
];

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
  m == null ? '—' : m < 1000 ? Math.round(m / 10) * 10 + ' м' : (m / 1000).toFixed(1).replace('.', ',') + ' км';

const openIn2Gis = (coords: [number, number]) => {
  const url = `https://2gis.ru/yakutsk/geo/${coords[0]},${coords[1]}`;
  void Linking.openURL(url).catch(() => undefined);
};

const build2GisHtml = (apiKey: string, points: CashPoint[], userLocation: [number, number] | null, nearestId: string | null) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; overflow: hidden; }
    .pin { width: 32px; height: 32px; border-radius: 16px 16px 16px 2px; transform: rotate(-45deg); background: #148F2C; border: 2px solid #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,.25); }
    .pin.nearest { background: #F5A623; width: 38px; height: 38px; border-radius: 19px 19px 19px 2px; }
    .pin span { transform: rotate(45deg); color: #fff; font-size: 12px; font-weight: 700; }
  </style>
  <script src="https://mapgl.2gis.com/api/js/v1"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const pts = ${JSON.stringify(points)};
    const userLocation = ${JSON.stringify(userLocation)};
    const map = new mapgl.Map('map', {
      center: userLocation || pts[0]?.coords || [129.7335, 62.0281],
      zoom: 15,
      pitch: 45,
      key: ${JSON.stringify(apiKey)},
      graphicsPreset: 'immersive',
      style: '8780eed4-0428-4982-b615-aa6cf04d8f5f',
      styleState: { immersiveRoadsOn: true },
    });
    if (userLocation) {
      const el = document.createElement('div');
      el.style.cssText = 'width:16px;height:16px;background:#4285F4;border:3px solid #fff;border-radius:50%;box-shadow:0 0 8px rgba(0,0,0,.4)';
      new mapgl.HtmlMarker(map, { coordinates: userLocation, html: el });
    }
    pts.forEach((pt) => {
      const el = document.createElement('div');
      const cls = pt.id === ${JSON.stringify(nearestId)} ? 'pin nearest' : 'pin';
      el.innerHTML = '<div class="' + cls + '" title="' + pt.title + '"><span>•</span></div>';
      new mapgl.HtmlMarker(map, { coordinates: pt.coords, html: el.firstChild });
    });
    const nearest = pts.find((pt) => pt.id === ${JSON.stringify(nearestId)});
    if (userLocation && nearest) {
      map.fitBounds(
        {
          southWest: [Math.min(userLocation[0], nearest.coords[0]), Math.min(userLocation[1], nearest.coords[1])],
          northEast: [Math.max(userLocation[0], nearest.coords[0]), Math.max(userLocation[1], nearest.coords[1])],
        },
        { padding: { top: 50, bottom: 50, left: 50, right: 50 } }
      );
    }
  </script>
</body>
</html>`;

const buildOsmLeafletHtml = (points: CashPoint[], userLocation: [number, number] | null, nearestId: string | null) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; background: #eef3ef; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .pin { width: 26px; height: 26px; border-radius: 13px 13px 13px 2px; transform: rotate(-45deg); background: #148F2C; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.3); display:flex; align-items:center; justify-content:center; }
    .pin.nearest { width: 32px; height: 32px; border-radius: 16px 16px 16px 2px; background: #F5A623; }
    .pin::after { content: ''; width: 7px; height: 7px; border-radius: 50%; background: #fff; }
    .user-dot { width: 16px; height: 16px; border-radius: 50%; background: #4285F4; border: 3px solid #fff; box-shadow: 0 0 8px rgba(66,133,244,.65); }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.7; }
  </style>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const pts = ${JSON.stringify(points)};
    const userLoc = ${JSON.stringify(userLocation)};
    const center = userLoc ? [userLoc[1], userLoc[0]] : (pts[0] ? [pts[0].coords[1], pts[0].coords[0]] : [62.0281, 129.7335]);
    const map = L.map('map', { zoomControl: true, attributionControl: true }).setView(center, 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map);
    const bounds = [];
    if (userLoc) {
      const icon = L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
      L.marker([userLoc[1], userLoc[0]], { icon }).addTo(map).bindPopup('<b>Вы здесь</b>');
      bounds.push([userLoc[1], userLoc[0]]);
    }
    pts.forEach((pt) => {
      const cls = pt.id === ${JSON.stringify(nearestId)} ? 'pin nearest' : 'pin';
      const size = pt.id === ${JSON.stringify(nearestId)} ? 32 : 26;
      const icon = L.divIcon({ className: '', html: '<div class="' + cls + '"></div>', iconSize: [size, size], iconAnchor: [size / 2, size] });
      L.marker([pt.coords[1], pt.coords[0]], { icon }).addTo(map).bindPopup('<b>' + pt.title + '</b><br>' + pt.address);
      bounds.push([pt.coords[1], pt.coords[0]]);
    });
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 });
    }
  </script>
</body>
</html>`;

export default function MapScreen() {
  const [rawPoints, setRawPoints] = useState<CashPoint[]>(FALLBACK_POINTS);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category>('all');
  const [locationPermission, setLocationPermission] = useState(false);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);

  useEffect(() => {
    let active = true;
    void loadCashpoints().then(
      (list) => {
        if (active && list.length) setRawPoints(list);
      },
      () => undefined
    );
    async function getLocation() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !active) return;
        setLocationPermission(true);
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (active) setUserLocation([location.coords.longitude, location.coords.latitude]);
      } catch {
        // Ignore browser/simulator geolocation denial cleanly.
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

  const nearest = userLocation ? withDistance[0] ?? null : null;

  const points = useMemo(() => {
    const q = query.trim().toLowerCase();
    return withDistance.filter((p) => {
      const okCat =
        filter === 'all' ||
        (filter === 'nearby'
          ? p.distanceM != null
            ? p.distanceM <= NEARBY_RADIUS_M
            : true
          : p.category === filter);
      const okQ = !q || p.title.toLowerCase().includes(q) || p.address.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [withDistance, query, filter]);

  const mapHtml = useMemo(
    () =>
      KEY
        ? build2GisHtml(KEY, points, userLocation, nearest?.id ?? null)
        : buildOsmLeafletHtml(points, userLocation, nearest?.id ?? null),
    [points, userLocation, nearest]
  );

  return (
    <ThemedView style={s.container}>
      <GradientCard />
      <SafeAreaView style={s.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
          <Text style={s.h1}>Карта касс</Text>
          <Text style={s.sub}>Кассы с оплатой улыбкой рядом с вами</Text>

          <View style={s.search}>
            <Image source={require('@/assets/icons/svgs/search.svg')} style={{ width: 20, height: 20, marginRight: 8 }} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Поиск по названию или адресу"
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
                  <Text style={[s.chipText, active && s.chipTextActive]}>{f.label}</Text>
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
                  style: { width: '100%', height: '100%', border: 0 },
                })
              ) : (
                <WebView
                  source={{ html: mapHtml, baseUrl: 'https://localhost' }}
                  style={{ flex: 1 }}
                  javaScriptEnabled
                  domStorageEnabled
                  originWhitelist={['*']}
                />
              )}
            </View>
          </FadeInItem>

          {!points.length && <Text style={s.hint}>Подходящих касс не найдено</Text>}

          {nearest && (
            <FadeInItem delay={60}>
              <View style={[s.card, s.nearestCard]}>
                <View style={s.cardRow}>
                  <View style={s.iconBox}>
                    <Image source={require('@/assets/icons/svgs/map.svg')} style={s.icon} contentFit="contain" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.badgesLine}>
                      <View style={s.nearestPill}>
                        <Text style={s.nearestPillText}>Ближайшая · {formatDistance(nearest.distanceM)}</Text>
                      </View>
                      {nearest.verifiedToday && (
                        <View style={s.verifiedBadge}>
                          <Image source={require('@/assets/icons/svgs/shield.svg')} style={s.shieldIcon} contentFit="contain" />
                          <Text style={s.verifiedText}>Проверено</Text>
                        </View>
                      )}
                    </View>
                    <Text style={s.cardTitle}>{nearest.title}</Text>
                    <Text style={s.cardSub}>{nearest.address}</Text>
                  </View>
                </View>
                <ButtonLink title="Маршрут в 2ГИС" onPress={() => openIn2Gis([nearest.coords[0], nearest.coords[1]])} />
              </View>
            </FadeInItem>
          )}

          {!nearest && (
            <Text style={s.hint}>
              {locationPermission ? 'Определяем ваше местоположение…' : 'Разрешите геолокацию, чтобы увидеть ближайшую кассу.'}
            </Text>
          )}

          {points.map((item, idx) => (
            <FadeInItem key={item.id} delay={80 + idx * 35}>
              <View style={s.card}>
                <View style={s.cardRow}>
                  <View style={s.iconBox}>
                    <Image source={require('@/assets/icons/svgs/map.svg')} style={s.icon} contentFit="contain" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.titleRow}>
                      <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
                      {item.verifiedToday && (
                        <View style={s.verifiedBadge}>
                          <Image source={require('@/assets/icons/svgs/shield.svg')} style={s.shieldIcon} contentFit="contain" />
                          <Text style={s.verifiedText}>Проверено</Text>
                        </View>
                      )}
                    </View>
                    <Text style={s.cardSub}>{item.address} · {formatDistance(item.distanceM)}</Text>
                  </View>
                </View>
                <ButtonLink title="Маршрут в 2ГИС" variant="outline" onPress={() => openIn2Gis([item.coords[0], item.coords[1]])} />
              </View>
            </FadeInItem>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const s = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  h1: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: '#000000', marginTop: 12 },
  sub: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginTop: 2, marginBottom: 12 },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, height: 48, marginBottom: 12 },
  input: { flex: 1, fontFamily: 'OpenSans_400Regular', fontSize: 15, color: dark },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { backgroundColor: '#DCFCE7', borderColor: green },
  chipText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: dark },
  chipTextActive: { color: green },

  mapBox: { height: 260, borderRadius: 20, overflow: 'hidden', backgroundColor: '#E6ECE8', borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 16 },

  hint: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginBottom: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12 },
  nearestCard: { borderColor: '#148F2C' },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconBox: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badgesLine: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  nearestPill: { backgroundColor: '#FEF3C7', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  nearestPillText: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: '#92400E' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E6F3DC', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  shieldIcon: { width: 12, height: 12 },
  verifiedText: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: green },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 17, color: '#000000', flexShrink: 1 },
  cardSub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 2 },
});

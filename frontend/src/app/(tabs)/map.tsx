import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import * as Location from 'expo-location';
import { Image } from 'expo-image';

import { loadCashpoints, type CashPoint } from '@/api/home';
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

const buildMapHtml = (apiKey: string, points: CashPoint[], userLocation: [number, number] | null, nearestId: string | null) => `<!DOCTYPE html>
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
      key: ${JSON.stringify(apiKey)},
    });
    if (userLocation) {
      const el = document.createElement('div');
      el.style.cssText = 'width:16px;height:16px;background:#4285F4;border:3px solid #fff;border-radius:50%;box-shadow:0 0 8px rgba(0,0,0,.4)';
      new mapgl.HtmlMarker(map, { coordinates: userLocation, html: el });
    }
    pts.forEach((pt) => {
      const el = document.createElement('div');
      const cls = pt.id === ${JSON.stringify(nearestId)} ? 'pin nearest' : 'pin';
      el.innerHTML = '<div class="' + cls + '"><span>•</span></div>';
      new mapgl.HtmlMarker(map, { coordinates: pt.coords, html: el.firstChild });
    });
  </script>
</body>
</html>`;

function VectorMapPreview({
  points,
  userLocation,
  nearestId,
}: {
  points: PointWithDistance[];
  userLocation: [number, number] | null;
  nearestId: string | null;
}) {
  const allCoords = [
    ...points.map((p) => p.coords),
    ...(userLocation ? [userLocation] : []),
  ];
  const lons = allCoords.length ? allCoords.map((c) => c[0]) : [129.728, 129.740];
  const lats = allCoords.length ? allCoords.map((c) => c[1]) : [62.025, 62.032];
  const minLon = Math.min(...lons) - 0.002;
  const maxLon = Math.max(...lons) + 0.002;
  const minLat = Math.min(...lats) - 0.0015;
  const maxLat = Math.max(...lats) + 0.0015;

  const project = ([lon, lat]: [number, number]): [number, number] => {
    const x = 24 + ((lon - minLon) / Math.max(0.001, maxLon - minLon)) * 272;
    const y = 176 - ((lat - minLat) / Math.max(0.001, maxLat - minLat)) * 136;
    return [x, y];
  };

  return (
    <View style={s.vectorMap}>
      <Svg viewBox="0 0 320 200" width="100%" height={200}>
        <Rect x="0" y="0" width="320" height="200" fill="#EFF6F1" />
        <Line x1="0" y1="60" x2="320" y2="55" stroke="#DDE7E0" strokeWidth="8" />
        <Line x1="0" y1="130" x2="320" y2="140" stroke="#DDE7E0" strokeWidth="10" />
        <Line x1="85" y1="0" x2="95" y2="200" stroke="#DDE7E0" strokeWidth="8" />
        <Line x1="215" y1="0" x2="205" y2="200" stroke="#DDE7E0" strokeWidth="7" />

        {points.map((pt) => {
          const [cx, cy] = project([pt.coords[0], pt.coords[1]]);
          const isNearest = pt.id === nearestId;
          return (
            <React.Fragment key={pt.id}>
              <Circle cx={cx} cy={cy} r={isNearest ? 10 : 8} fill={isNearest ? '#F5A623' : '#148F2C'} stroke="#FFFFFF" strokeWidth="2.5" />
              <SvgText x={cx} y={cy - 13} fontSize="10" fontWeight="700" fill="#102B25" textAnchor="middle">
                {pt.title.split(' ')[0]}
              </SvgText>
            </React.Fragment>
          );
        })}

        {userLocation && (() => {
          const [ux, uy] = project(userLocation);
          return (
            <>
              <Circle cx={ux} cy={uy} r="14" fill="rgba(66,133,244,0.22)" />
              <Circle cx={ux} cy={uy} r="7" fill="#4285F4" stroke="#FFFFFF" strokeWidth="2.5" />
            </>
          );
        })()}
      </Svg>
      <View style={s.mapFooterBadge}>
        <Text style={s.mapFooterText}>
          {userLocation ? 'Геолокация активна · Якутск' : 'Центр города · включите GPS для поиска рядом'}
        </Text>
      </View>
    </View>
  );
}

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

  const html = useMemo(() => buildMapHtml(KEY, points, userLocation, nearest?.id ?? null), [points, userLocation, nearest]);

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

          <View style={s.mapBox}>
            {Platform.OS !== 'web' && KEY ? (
              <WebView source={{ html, baseUrl: 'http://localhost' }} style={{ flex: 1 }} javaScriptEnabled domStorageEnabled originWhitelist={['*']} />
            ) : (
              <VectorMapPreview points={points} userLocation={userLocation} nearestId={nearest?.id ?? null} />
            )}
          </View>

          {!points.length && <Text style={s.hint}>Подходящих касс не найдено</Text>}

          {nearest && (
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
          )}

          {!nearest && (
            <Text style={s.hint}>
              {locationPermission ? 'Определяем ваше местоположение…' : 'Разрешите геолокацию, чтобы увидеть ближайшую кассу.'}
            </Text>
          )}

          {points.map((item) => (
            <View key={item.id} style={s.card}>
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

  mapBox: { height: 220, borderRadius: 20, overflow: 'hidden', backgroundColor: '#E6ECE8', borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 16 },
  vectorMap: { flex: 1, position: 'relative' },
  mapFooterBadge: { position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  mapFooterText: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#273832' },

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

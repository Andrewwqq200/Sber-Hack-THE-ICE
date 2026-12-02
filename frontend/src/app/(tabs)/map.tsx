import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';
import { commonStyles } from '@/styles/commonStyles';
import { Image } from 'expo-image';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { DetailSheet } from '@/components/demo-ui';
import * as Location from 'expo-location';

type Category = 'all' | 'verified' | 'nearby' | 'groceries' | 'coffee' | 'pharmacy';

//точка кассы
interface CashPoint {
  id: string;
  title: string;
  address: string;
  category: Exclude<Category, 'all'>;
  coords: [number, number];
  verifiedToday?: boolean;
}

const KEY = process.env.EXPO_PUBLIC_DGIS_API_KEY ?? '';


const FILTERS: { id: Category; label: string }[] = [
  { id: 'nearby', label: 'Рядом' },
  { id: 'groceries', label: 'Продукты' },
  { id: 'coffee', label: 'Кофейни' },
  { id: 'pharmacy', label: 'Аптеки' },
];

const POINTS: CashPoint[] = [
  { id: '1', title: 'Кофейня «Север»', address: 'ул. Кирова, 18', category: 'coffee', coords: [129.7324, 62.0281], verifiedToday: true },
  { id: '2', title: 'Магазин «Город»', address: 'пр. Ленина, 25', category: 'groceries', coords: [129.7362, 62.0296], verifiedToday: true },
  { id: '3', title: 'Аптека у сквера', address: 'ул. Кирова, 24', category: 'pharmacy', coords: [129.7348, 62.0272] },
];

const NEARBY_RADIUS_M = 300;

type PointWithDistance = CashPoint & { distanceM: number | null };

// Расстояние между двумя точками [lng, lat] по формуле гаверсинуса, в метрах.
function distanceMeters([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

const formatDistance = (m: number | null) =>
  m == null ? '—' : m < 1000 ? Math.round(m / 10) * 10 + ' м' : (m / 1000).toFixed(1).replace('.', ',') + ' км';

const buildMapHtml = (apiKey: string, points: CashPoint[], userLocation: [number, number] | null, nearestId: string | null) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; overflow: hidden; }
    .pin { width: 32px; height: 32px; border-radius: 16px 16px 16px 2px; transform: rotate(-45deg); background: #14684d; border: 2px solid #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,.25); }
    .pin.nearest { background: #F5A623; width: 40px; height: 40px; border-radius: 20px 20px 20px 2px; }
    .pin span { transform: rotate(45deg); color: #fff; font-size: 12px; font-weight: 700; }
  </style>
  <script src="https://mapgl.2gis.com/api/js/v1"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const pts = ${JSON.stringify(points)};
    const map = new mapgl.Map('map', {
      center: ${JSON.stringify(userLocation)} || pts[0]?.coords || [129.7335, 62.0281],
      zoom: 15,
      pitch: 45,
      key: ${JSON.stringify(apiKey)},
      graphicsPreset: 'immersive',
      style: '8780eed4-0428-4982-b615-aa6cf04d8f5f',
      styleState: { immersiveRoadsOn: true },
    });
    const userLocation = ${JSON.stringify(userLocation)};

    if (userLocation) {
      const el = document.createElement('div');

      el.style.width = '18px';
      el.style.height = '18px';
      el.style.background = '#4285F4';
      el.style.border = '3px solid white';
      el.style.borderRadius = '50%';
      el.style.boxShadow = '0 0 8px rgba(0,0,0,0.4)';

      new mapgl.HtmlMarker(map, {
        coordinates: userLocation,
        html: el
      });
    }

    pts.forEach((pt) => {
      const el = document.createElement('div');
      const cls = pt.id === ${JSON.stringify(nearestId)} ? 'pin nearest' : 'pin';
      el.innerHTML = '<div class="' + cls + '" title="' + pt.title + '"><span>•</span></div>';
      new mapgl.HtmlMarker(map, { coordinates: pt.coords, html: el.firstChild });
    });

    // Показываем одновременно меня и ближайшую кассу.
    const nearest = pts.find((pt) => pt.id === ${JSON.stringify(nearestId)});
    if (userLocation && nearest) {
      map.fitBounds(
        {
          southWest: [Math.min(userLocation[0], nearest.coords[0]), Math.min(userLocation[1], nearest.coords[1])],
          northEast: [Math.max(userLocation[0], nearest.coords[0]), Math.max(userLocation[1], nearest.coords[1])],
        },
        { padding: { top: 60, bottom: 60, left: 60, right: 60 } },
      );
    }
  </script>
</body>
</html>`;

export default function MapScreen() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category>('all');
  const [selected, setSelected] = useState<PointWithDistance | null>(null);
  const [locationPermission, setLocationPermission] = useState(false);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);

  // Все точки с расстоянием от меня, отсортированные по удалённости.
  const withDistance = useMemo<PointWithDistance[]>(() => {
    const list = POINTS.map((p) => ({ ...p, distanceM: userLocation ? distanceMeters(userLocation, p.coords) : null }));
    return userLocation ? list.sort((a, b) => a.distanceM! - b.distanceM!) : list;
  }, [userLocation]);

  const nearest = userLocation ? withDistance[0] ?? null : null;

  const points = useMemo(() => {
    const q = query.trim().toLowerCase();
    return withDistance.filter((p) => {
      const okCat =
        filter === 'all' ||
        (filter === 'nearby' ? p.distanceM != null && p.distanceM <= NEARBY_RADIUS_M : p.category === filter);
      const okQ = !q || p.title.toLowerCase().includes(q) || p.address.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [withDistance, query, filter]);

  useEffect(() => {
    async function getLocation() {
      try{
        const { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== 'granted') {
          return;
        }

        setLocationPermission(true);

        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        setUserLocation([
          location.coords.longitude,
          location.coords.latitude
        ]);
      } catch (error) {
        console.error('Ошибка получения геолокации:', error);
      }
    }
    getLocation();
  }, []);

  //для 2gis
  const html = useMemo(() => buildMapHtml(KEY, points, userLocation, nearest?.id ?? null), [points, userLocation, nearest]);

  return (
    <ThemedView style={s.container}>
      <GradientCard />
      <SafeAreaView style={s.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
          <View style={commonStyles.header}>
            <Text style={commonStyles.headerTitle}>Карта касс</Text>
            <Text style={commonStyles.headerText}>Найдите, где можно оплатить улыбкой.</Text>
          </View>

          <View style={s.search}>
            <Image
              source={require('@/assets/icons/svgs/search.svg')}
              style={{ width: 20, height: 20, marginRight: 8 }}
            />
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
                <TouchableOpacity key={f.id} style={[s.chip, active && s.chipActive]} onPress={() => setFilter(active ? 'all' : f.id)}>
                  <Text style={[s.chipText, active && s.chipTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* {Platform.OS !== 'web' && KEY ? <View style={s.mapBox}>
            <WebView source={{ html, baseUrl:'http://localhost' }} style={{ flex: 1 }} javaScriptEnabled domStorageEnabled originWhitelist={['*']} />
          </View> : null}
          {!points.length && <Text>Подходящих касс не найдено</Text>} */}

          <View style={s.mapBox}>
            <WebView source={{ html, baseUrl:'http://localhost' }} style={{ flex: 1 }} javaScriptEnabled domStorageEnabled originWhitelist={['*']} />
          </View>
          {!points.length && <Text>Подходящих касс не найдено</Text>}

          {nearest ? (
            <Container title={'Ближайшая касса: ' + nearest.title} description={`${nearest.address} · ${formatDistance(nearest.distanceM)}`} icon={require('@/assets/icons/svgs/map.svg')}>
              <ButtonLink title="О кассе" onPress={() => setSelected(nearest)} />
            </Container>
          ) : (
            <Text style={s.hint}>
              {locationPermission ? 'Определяем ваше местоположение…' : 'Разрешите доступ к геолокации, чтобы найти ближайшую кассу.'}
            </Text>
          )}

          {points.map((item) => (
            <Container key={item.id} title={item.title} description={`${item.address} · ${formatDistance(item.distanceM)}` } icon={require('@/assets/icons/svgs/map.svg')}>
              <ButtonLink title="О кассе" variant="outline" onPress={() => setSelected(item)} />
            </Container>
          ))}
          <ButtonLink title="Открыть демо терминала" onPress={() => router.navigate('/')} />
        </ScrollView>
        <DetailSheet detail={selected && { title: selected.title, body: selected.address + ' · ' + formatDistance(selected.distanceM) + '\n' + (selected.verifiedToday ? 'Проверено сегодня' : 'Проверка сегодня пока не подтверждена') }} onClose={() => setSelected(null)} />
      </SafeAreaView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';
const border = '#D6E2DC';

const s = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  header: { marginVertical: 12 },
  h1: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: dark },
  h2: { fontFamily: 'OpenSans_700Bold', fontSize: 21, color: dark, marginBottom: 12 },
  sub: { fontFamily: 'OpenSans_400Regular', fontSize: 15, lineHeight: 22, color: '#506761', marginTop: 4 },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 14, height: 48, marginBottom: 12 },
  input: { flex: 1, fontFamily: 'OpenSans_400Regular', fontSize: 15, color: dark },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { backgroundColor: '#fff', borderRadius: 13, paddingHorizontal: 10, paddingVertical: 14},
  chipActive: { backgroundColor: '#DCFCE7', borderColor: green },
  chipText: { fontFamily: 'OpenSans_700Bold', fontSize: 14, color: dark },
  chipTextActive: { color: green },
  mapBox: { height: 270, borderRadius: 22, overflow: 'hidden', backgroundColor: '#E6ECE8', borderWidth: 1, borderColor: border, marginBottom: 18 },
  hint: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761', marginBottom: 14 },
  badge: { position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  badgeText: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#273832' },
});

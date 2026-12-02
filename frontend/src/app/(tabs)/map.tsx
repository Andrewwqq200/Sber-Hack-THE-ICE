import { useMemo, useState } from 'react';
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

type Category = 'all' | 'verified' | 'nearby' | 'groceries' | 'coffee' | 'pharmacy';

//точка кассы
interface CashPoint {
  id: string;
  title: string;
  address: string;
  distance: string;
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
  { id: '1', title: 'Кофейня «Север»', address: 'ул. Кирова, 18', distance: '180 м', category: 'coffee', coords: [129.7324, 62.0281], verifiedToday: true },
  { id: '2', title: 'Магазин «Город»', address: 'пр. Ленина, 25', distance: '420 м', category: 'groceries', coords: [129.7362, 62.0296], verifiedToday: true },
  { id: '3', title: 'Аптека у сквера', address: 'ул. Кирова, 24', distance: '310 м', category: 'pharmacy', coords: [129.7348, 62.0272] },
];

const buildMapHtml = (apiKey: string, points: CashPoint[]) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body, #map { margin: 0; width: 100%; height: 100%; overflow: hidden; }
    .pin { width: 32px; height: 32px; border-radius: 16px 16px 16px 2px; transform: rotate(-45deg); background: #14684d; border: 2px solid #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,.25); }
    .pin span { transform: rotate(45deg); color: #fff; font-size: 12px; font-weight: 700; }
  </style>
  <script src="https://mapgl.2gis.com/api/js/v1"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const pts = ${JSON.stringify(points)};
    const map = new mapgl.Map('map', {
      center: pts[0]?.coords || [129.7335, 62.0281],
      zoom: 15,
      pitch: 45,
      key: ${JSON.stringify(apiKey)},
      graphicsPreset: 'immersive',
      style: '8780eed4-0428-4982-b615-aa6cf04d8f5f',
      styleState: { immersiveRoadsOn: true },
    });
    pts.forEach((pt) => {
      const el = document.createElement('div');
      el.innerHTML = '<div class="pin" title="' + pt.title + '"><span>•</span></div>';
      new mapgl.HtmlMarker(map, { coordinates: pt.coords, html: el.firstChild });
    });
  </script>
</body>
</html>`;

export default function MapScreen() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category>('all');
  const [selected, setSelected] = useState<CashPoint | null>(null);

  const points = useMemo(() => {
    const q = query.trim().toLowerCase();
    return POINTS.filter((p) => {
      const okCat = filter === 'all' || (filter === 'nearby' ? Number.parseInt(p.distance, 10) <= 350 : p.category === filter);
      const okQ = !q || p.title.toLowerCase().includes(q) || p.address.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [query, filter]);

  //для 2gis
  const html = useMemo(() => buildMapHtml(KEY, points), [points]);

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

          {points.map((item) => (
            <Container key={item.id} title={item.title} description={`${item.address} · ${item.distance}` } icon={require('@/assets/icons/svgs/map.svg')}>
              <ButtonLink title="О кассе" variant="outline" onPress={() => setSelected(item)} />
            </Container>
          ))}
          <ButtonLink title="Открыть демо терминала" onPress={() => router.navigate('/')} />
        </ScrollView>
        <DetailSheet detail={selected && { title: selected.title, body: selected.address + ' · ' + selected.distance + '\n' + (selected.verifiedToday ? 'Проверено сегодня' : 'Проверка сегодня пока не подтверждена') }} onClose={() => setSelected(null)} />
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
  badge: { position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  badgeText: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#273832' },
});

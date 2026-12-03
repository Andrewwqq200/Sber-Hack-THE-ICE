import { Image, type ImageSource } from 'expo-image';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SmileBrandIcon } from '@/components/Motion';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { useSession } from '@/services/session';
import { commonStyles } from '@/styles/commonStyles';


export default function SberScreen() {
  const { openMiniApp } = useSession();

  return (
    <SafeAreaView style={styles.page}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Image source={require('@/assets/icons/svgs/user-icon.svg')} style={{ width: 18, height: 18 }} contentFit="contain" />
          </View>
          <View style={styles.search}>
            <Image source={require('@/assets/icons/svgs/search.svg')} style={{ width: 18, height: 18}} contentFit="contain" />
            <TextInput 
              style={styles.searchInput}
              placeholder="Поиск"
            />
          </View>

        </View>
        <Text style={styles.pageTitle}>Кошелёк</Text>

        <View style={{display: 'flex', flexDirection:'row'}}>
          <View style={{display: 'flex', flexDirection:'column'}}>
            <View style={[commonStyles.badge, {alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: 10, backgroundColor: 'rgba(0, 0, 0, 0.05)'}]}>
              <Image source={require('@/assets/icons/svgs/scanface.svg')} style={{ width: 24, height: 24, tintColor: '#000000' }} contentFit="contain" />
            </View>
            <View style={[commonStyles.badge, {alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: 10, backgroundColor: 'rgba(0, 0, 0, 0.05)'}]}>
              <Image source={require('@/assets/icons/svgs/shield.svg')} style={{ width: 24, height: 24, tintColor: '#000000'}} contentFit="contain" />
            </View>
          </View>

          <View style={{display: 'flex', flexDirection: 'row'}}>
            <View style={[commonStyles.badge, {flexDirection:'column', padding: 8, alignItems: 'flex-start', justifyContent: 'space-between', width: 108, height: 108, borderRadius: 10, backgroundColor: 'rgba(0, 0, 0, 0.05)'}]}>
              <View>
  
              </View>
              <View style={{flexDirection: 'column'}}>
                <Text style={{fontFamily: 'OpenSans_700Bold'}}>1 000 ₽</Text>
                <Text style={{fontFamily: 'OpenSans_600SemiBold', fontSize: 10}}>МИР •• 1111</Text>
              </View>
            </View>

            <View style={[commonStyles.badge, {flexDirection:'column', padding: 8, alignItems: 'flex-start', justifyContent: 'space-between', width: 108, height: 108, borderRadius: 10, backgroundColor: 'rgba(0, 0, 0, 0.05)'}]}>
              <View>
            
              </View>
              <View style={{flexDirection: 'column'}}>
                <Text style={{fontFamily: 'OpenSans_700Bold'}}>1 000 ₽</Text>
                <Text style={{fontFamily: 'OpenSans_600SemiBold', fontSize: 10}}>МИР •• 1111</Text>
              </View>
            </View>

            <View style={[commonStyles.badge, {flexDirection:'column', padding: 8, alignItems: 'flex-start', justifyContent: 'space-between', width: 108, height: 108, borderRadius: 10, backgroundColor: 'rgba(0, 0, 0, 0.05)'}]}>
              <View>
            
              </View>
              <View style={{flexDirection: 'column'}}>
                <Text style={{fontFamily: 'OpenSans_700Bold'}}>1 000 ₽</Text>
                <Text style={{fontFamily: 'OpenSans_600SemiBold', fontSize: 10}}>МИР •• 1111</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <SmileBrandIcon size={28} />
            </View>
            <View style={styles.grow}>
              <Text style={styles.name}>СберУлыбка</Text>
              <Text style={styles.muted}>Платите улыбкой - получайте бонусы</Text>
            </View>
          </View>
          <ButtonLink title="Открыть СберУлыбку" onPress={openMiniApp} />
        </View>

        <View style={styles.card}>
          <Text style={{fontFamily:'OpenSans_700Bold', fontSize: 20, marginBottom: 20}}>История</Text>
          <View style={{flex: 1,flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.05)', borderRadius: 20, paddingHorizontal: 14, height: 48, marginBottom: 8}}></View>
          <View style={{flex: 1,flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.05)', borderRadius: 20, paddingHorizontal: 14, height: 48, marginBottom: 8}}></View>
          <View style={{flex: 1,flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.05)', borderRadius: 20, paddingHorizontal: 14, height: 48, marginBottom: 8}}></View>
          <View style={{flexDirection: 'row', gap: 8}}>
            <View style={{flex: 1,flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.05)', borderRadius: 20, paddingHorizontal: 14, height: 48, marginBottom: 8}}></View>
            <View style={{flex: 1,flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.05)', borderRadius: 20, paddingHorizontal: 14, height: 48, marginBottom: 8}}></View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const dark = '#102B25';

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.2)' },
  search: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'rgba(0,0,0,0.2)' },
  searchInput: { flex: 1, height: '100%', padding: 0, color: dark, fontFamily: 'OpenSans_400Regular', fontSize: 15 },
  pageTitle: { color: dark, fontFamily: 'OpenSans_700Bold', fontSize: 26 },
  sectionTitle: { color: dark, fontFamily: 'OpenSans_700Bold', fontSize: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  services: { flexDirection: 'row' },
  service: { flex: 1, alignItems: 'center', gap: 6 },
  serviceTitle: { color: dark, fontFamily: 'OpenSans_600SemiBold', fontSize: 12 },
  iconBox: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 22, height: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextProduct: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  grow: { flex: 1 },
  name: { color: dark, fontFamily: 'OpenSans_700Bold', fontSize: 16 },
  muted: { color: '#506761', fontFamily: 'OpenSans_400Regular', fontSize: 13 },
});

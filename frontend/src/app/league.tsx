import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, Text, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Image } from 'expo-image';

export default function LeagueScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
            <Text style={styles.headerTitle}>Лига</Text>
            <Text style={styles.headerText}>
                Сезон длится 14 дней
            </Text> 
        </View>
        <View style={styles.mainContainer}>
            <View style={styles.cardTopRow}>
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>ЕЩЁ 6 ДНЕЙ</Text>
                </View>
                <Image 
                  source={require('@/assets/icons/svgs/cup.svg')}
                  style={styles.cupIcon}
                />
            </View>
            <View style={styles.cardContent}>
                <Text style={styles.title}>7-е место</Text>
                <Text style={styles.textP}>18 очков · 50 участников</Text>
            </View>
            <View style={styles.progressContainer}>
                <View style={styles.progressBar} />
            </View>
        </View>

        <View style={styles.leaderboardSection}>
            <Text style={styles.sectionTitle}>Лидеры сезона</Text>
            
            <View style={styles.leaderboardCard}>
                <View style={styles.leaderRow}>
                    <Text style={styles.leaderRank}>01</Text>
                    <Text style={styles.leaderName}>Мария К.</Text>
                    <Text style={styles.leaderScore}>28 оч.</Text>
                </View>
                <View style={styles.separator} />

                <View style={styles.leaderRow}>
                    <Text style={styles.leaderRank}>02</Text>
                    <Text style={styles.leaderName}>Алексей М.</Text>
                    <Text style={styles.leaderScore}>25 оч.</Text>
                </View>
                <View style={styles.separator} />

                <View style={styles.leaderRow}>
                    <Text style={styles.leaderRank}>03</Text>
                    <Text style={styles.leaderName}>Анна Л.</Text>
                    <Text style={styles.leaderScore}>23 оч.</Text>
                </View>

                <View style={styles.myRow}>
                    <Text style={styles.leaderRank}>07</Text>
                    <Text style={[styles.leaderName, styles.myText]}>Вы</Text>
                    <Text style={[styles.leaderScore, styles.myText]}>18 оч.</Text>
                </View>
            </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header:{
    display: 'flex',
    marginTop: 12,
    marginBottom: 12,
  },
  mainContainer: {
    display: 'flex',
    padding: 20,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#103D32',
    flexDirection: 'column',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    backgroundColor: '#1B4D41',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  badgeText: {
    color: '#ffffff',
    fontFamily: 'OpenSans_700Bold',
    fontSize: 12,
  },
  cupIcon: {
    width: 36,
    height: 36,
    tintColor: '#ffffff',
  },
  cardContent: {
    marginBottom: 16,
  },
  headerTitle:{
    fontFamily: 'OpenSans_700Bold',
    fontSize: 24,
    color: '#102B25',
  },
  headerText:{
    fontFamily: 'OpenSans_400Regular',
    fontSize: 14,
    lineHeight: 24,
    color: '#506761',
  },
  title: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 38,
    color: '#ffffff',
    marginBottom: 4,
  },
  textP: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 14,
    color: '#B8D9C7',
  },
  progressContainer: {
    height: 6,
    backgroundColor: '#174A3D',
    borderRadius: 3,
    overflow: 'hidden',
    width: '100%',
  },
  progressBar: {
    width: '65%',
    height: '100%',
    backgroundColor: '#C4FA84',
    borderRadius: 3,
  },
  leaderboardSection: {
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 21,
    color: '#102B25',
    marginBottom: 12,
  },
  leaderboardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E8ECEB',
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  myRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#E2F4EC',
    borderRadius: 16,
    marginTop: 8,
  },
  leaderRank: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 16,
    color: '#14684D',
    width: 36,
  },
  leaderName: {
    fontFamily: 'OpenSans_600SemiBold',
    fontSize: 16,
    color: '#102B25',
    flex: 1,
  },
  leaderScore: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 14,
    color: '#506761',
  },
  myText: {
    color: '#102B25',
    fontFamily: 'OpenSans_700Bold',
  },
  separator: {
    height: 1,
    backgroundColor: '#E8ECEB',
    width: '100%',
  },
  safeArea: {
    display: 'flex',
    flexDirection: 'column',
    paddingLeft: 16,
    paddingRight: 16,
  },
});

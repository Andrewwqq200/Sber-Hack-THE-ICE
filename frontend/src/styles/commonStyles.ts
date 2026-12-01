import { StyleSheet } from 'react-native';

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const darkGreenText = '#102B25';
const greenAccent = '#148F2C';
const softGreenBg = '#DCFCE7';

export const commonStyles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
    header: { marginVertical: 12 },
    containerTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
    headerTitle: { fontFamily: fontBold, fontSize: 30, color: '#000000' },
    headerText: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#506761' },
    sectionTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { fontFamily: fontBold, fontSize: 17, color: '#000000' },
    boldDarkText: { fontFamily: fontBold, fontSize: 14, color: '#000000' },
    pillGreen: { backgroundColor: softGreenBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
    pillGreenText: { fontFamily: fontBold, fontSize: 12, color: greenAccent },

    mainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    },
    title: { fontFamily: fontBold, fontSize: 20, color: '#000000' },
    textP: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
    data: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
    percent: { fontFamily: fontBold, fontSize: 58, color: '#000000' },
    badge: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        padding: 4,
        marginTop: 6,
        marginBottom: 6,
        marginRight: 6,
        backgroundColor: '#E6F3DC',
        borderRadius: 12,
    },
    badgeText: { fontFamily: fontBold, fontSize: 12, color: '#000000' },

    challengeCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    },
    challengeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
    challengeLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 },
    targetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E6F3DC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    },
    badgeIcon: {width: 14, height: 14, marginRight: 4},
    smallIcon: { width: 20, height: 20 },
    challengeSubtitle: { fontFamily: fontRegular, fontSize: 13, color: '#000000' },

    progressBlock: { marginBottom: 12 },
    progressLabel: { fontFamily: fontRegular, fontSize: 14, color: '#2B3A35', marginBottom: 6 },
    progressValue: { fontFamily: fontBold, fontSize: 14, color: '#000000', marginBottom: 6 },
    progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E5E7EB', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 3, backgroundColor: greenAccent },

    challengeFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
    rewardRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    rewardIcon: { fontSize: 15, marginRight: 6 },
    rulesButton: { backgroundColor: softGreenBg, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
    rulesButtonText: { fontFamily: fontBold, fontSize: 14, color: '#14532D' },

    happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    },
    happyCheckTextCol: { flex: 1, paddingRight: 12 },
    happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#4B4428', marginBottom: 10 },
    howItWorksBtn: { alignSelf: 'flex-start' },



    allLink: { fontFamily: fontBold, fontSize: 15, color: greenAccent },
    paymentsCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    },
    paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
    paymentDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    paymentIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    },

    paymentMain: { flex: 1, paddingRight: 8 },
    paymentTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
    paymentMeta: { fontFamily: fontRegular, fontSize: 13, color: '#64748B', marginTop: 2 },
    paymentRight: { alignItems: 'flex-end' },
    paymentAmount: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
    paymentStatus: { fontFamily: fontRegular, fontSize: 12, color: greenAccent, marginTop: 2 },
});
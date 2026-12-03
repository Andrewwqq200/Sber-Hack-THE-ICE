import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PaymentNotice } from '../api/home';
import { showInAppToast } from '../components/Motion';

const channel = 'smile-demo-payments';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function showSystemNotice(notice: PaymentNotice & { kind?: string }) {
  showInAppToast(notice);
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel, {
      name: 'Демооплаты СберУлыбки',
      // eslint-disable-next-line import/namespace -- Expo re-exports this enum from a .types module.
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: notice.id,
    content: { title: notice.title, body: notice.body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1,
      ...(Platform.OS === 'android' ? { channelId: channel } : {}),
    },
  });
}

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PaymentNotice } from '../api/home';

const channel = 'smile-demo-payments';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

export async function showSystemNotice(notice: PaymentNotice) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel, {
      name: 'Демооплаты СберУлыбки',
      // SDK 58 exports the enum through a wildcard that eslint-plugin-import misses.
      // eslint-disable-next-line import/namespace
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
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1,
      ...(Platform.OS === 'android' ? { channelId: channel } : {}),
    },
  });
}

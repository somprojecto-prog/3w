import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async (notification) => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    priority: Notifications.AndroidNotificationPriority.MAX
  })
});

export async function prepararNotificacoesNativas() {
  if (!Device.isDevice) {
    return { ativo: false, motivo: 'dispositivo-fisico-necessario' };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('chamadas-3w', {
      name: 'Chamadas 3W',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 200, 300, 200, 600],
      sound: 'chamada-toque.wav',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: false
    });
  }

  const atuais = await Notifications.getPermissionsAsync();
  let status = atuais.status;
  if (status !== 'granted') {
    const pedidos = await Notifications.requestPermissionsAsync();
    status = pedidos.status;
  }

  if (status !== 'granted') {
    return { ativo: false, motivo: 'permissao-negada' };
  }

  const token = await Notifications.getDevicePushTokenAsync();
  return {
    ativo: true,
    plataforma: Platform.OS,
    token: token?.data || null
  };
}

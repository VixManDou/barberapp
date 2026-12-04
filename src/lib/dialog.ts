import { Alert, Platform } from 'react-native';

// Alert.alert de React Native no hace nada en el navegador (react-native-web),
// así que en web usamos los diálogos nativos del navegador.
const browser = globalThis as unknown as { alert(m: string): void; confirm(m: string): boolean };

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    browser.alert(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

export function confirmAction(title: string, message: string, confirmText: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (browser.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'No', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}

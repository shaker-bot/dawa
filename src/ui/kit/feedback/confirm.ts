import { Alert, Platform } from 'react-native';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  destructive: boolean;
  resolve: (confirmed: boolean) => void;
}

/** The dialog on screen (ConfirmHost), which answers questions asked on the web. */
let host: ((request: ConfirmRequest) => void) | null = null;

/** Registers the dialog that shows confirmations. Returns a function that removes it. */
export function setConfirmHost(show: (request: ConfirmRequest) => void): () => void {
  host = show;
  return () => {
    if (host === show) host = null;
  };
}

/**
 * A yes/no question that works on iOS, Android and the web. Phones use the system alert; the web
 * uses Dawa's own dialog, and falls back to the browser's when that is not mounted.
 */
export function confirm(title: string, message: string, confirmLabel = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (host) {
      const show = host;
      return new Promise((resolve) => show({ title, message, confirmLabel, destructive, resolve }));
    }
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

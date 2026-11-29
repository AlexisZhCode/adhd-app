import { Platform } from 'react-native';
import { router } from 'expo-router';

/**
 * Leave a screen that was pushed over the tabs.
 * An iPhone home-screen web app ignores history.go(), and that is what
 * router.back() uses, so the screen stays open. replace() rewrites the
 * current history entry instead.
 */
export function closeOverlay() {
  if (Platform.OS === 'web' && isHomeScreenWebApp()) {
    router.replace('/');
    return;
  }
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/');
}

function isHomeScreenWebApp() {
  if (typeof window === 'undefined') return false;
  const standalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
  if (standalone === true) return true;
  return window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
}

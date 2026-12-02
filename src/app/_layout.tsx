import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { AppDialogHost } from '../components/AppDialog';
import { exitIdFromResponse } from '../lib/notifications';
import { getSession } from '../lib/session';

// A tapped notification (decision or return reminder) opens that request for a signed-in student.
// Phones only: expo-notifications has no notification responses on the web, and calling the
// hook there throws and blanks the page.
function NotificationTapHandler() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const exitId = exitIdFromResponse(response);
    if (!exitId) return;
    (async () => {
      const session = await getSession();
      if (session?.role === 'student') router.push({ pathname: '/student/request/[id]', params: { id: exitId } });
      await Notifications.clearLastNotificationResponseAsync().catch(() => {});
    })();
  }, [response]);
  return null;
}

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      {Platform.OS !== 'web' ? <NotificationTapHandler /> : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#f3f7fc' }
        }}
      />
      <AppDialogHost />
    </>
  );
}

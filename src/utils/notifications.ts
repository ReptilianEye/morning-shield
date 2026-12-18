import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { CHALLENGE_BY_ID } from '@/constants/riddles';
import {
  ActiveRiddleRoute,
  formatTime24,
  resolveActiveRiddleRoute,
  RiddleId,
  WakeWindow,
} from '@/store/useMorningStore';

const WAKEUP_NOTIFICATION_ID = 'morning-shield-wakeup-reminder';
const TEST_NOTIFICATION_ID = 'morning-shield-test-reminder';
export const MORNING_REMINDER_ACTION = 'open-challenge';

const VALID_RIDDLE_ROUTES = new Set<ActiveRiddleRoute>([
  '/riddle/ice-cat',
  '/riddle/gyro-maze',
  '/riddle/color-match',
  '/riddle/sequence-tap',
]);

const VALID_RIDDLE_IDS = new Set<RiddleId>([
  'ice-cat',
  'gyro-maze',
  'color-match',
  'sequence-tap',
]);

function parseRiddleRoute(value: unknown): ActiveRiddleRoute | null {
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/^morningshield:\/\//i, '/');
  return VALID_RIDDLE_ROUTES.has(normalized as ActiveRiddleRoute)
    ? (normalized as ActiveRiddleRoute)
    : null;
}

export function getNotificationTargetRoute(
  response: Notifications.NotificationResponse | null | undefined
): ActiveRiddleRoute | null {
  const data = response?.notification.request.content.data;
  if (!data || typeof data !== 'object') return null;

  const routeFromRoute = parseRiddleRoute(data.route);
  if (routeFromRoute) return routeFromRoute;

  const routeFromUrl = parseRiddleRoute(data.url);
  if (routeFromUrl) return routeFromUrl;

  if (typeof data.riddleId === 'string' && VALID_RIDDLE_IDS.has(data.riddleId as RiddleId)) {
    return resolveActiveRiddleRoute(data.riddleId as RiddleId);
  }

  return null;
}

export function isTestMorningReminderResponse(
  response: Notifications.NotificationResponse | null | undefined
): boolean {
  return response?.notification.request.content.data?.isTest === true;
}

export function isMorningReminderResponse(
  response: Notifications.NotificationResponse | null | undefined
): response is Notifications.NotificationResponse {
  if (!response) return false;
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return false;
  }
  return response.notification.request.content.data?.action === MORNING_REMINDER_ACTION;
}

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore on unsupported runtimes
  }
}

export interface SyncNotificationResult {
  scheduled: boolean;
  permissionStatus: 'granted' | 'denied' | 'undetermined' | 'unavailable';
  scheduledTimeLabel?: string;
}

export async function syncWakeUpNotification(options: {
  notificationsEnabled: boolean;
  shieldEnabled: boolean;
  wakeWindow: WakeWindow;
  requestPermissionIfNeeded?: boolean;
}): Promise<SyncNotificationResult> {
  if (Platform.OS === 'web') {
    return { scheduled: false, permissionStatus: 'unavailable' };
  }

  configureNotificationHandler();

  try {
    await Notifications.cancelScheduledNotificationAsync(WAKEUP_NOTIFICATION_ID).catch(() => {});

    if (!options.notificationsEnabled || !options.shieldEnabled) {
      const current = await Notifications.getPermissionsAsync();
      return {
        scheduled: false,
        permissionStatus: current.granted ? 'granted' : 'undetermined',
      };
    }

    let perms = await Notifications.getPermissionsAsync();
    if (!perms.granted && options.requestPermissionIfNeeded) {
      perms = await Notifications.requestPermissionsAsync();
    }

    if (!perms.granted) {
      return {
        scheduled: false,
        permissionStatus: perms.canAskAgain === false ? 'denied' : 'undetermined',
      };
    }

    await Notifications.scheduleNotificationAsync({
      identifier: WAKEUP_NOTIFICATION_ID,
      content: {
        title: 'Time to unlock your morning',
        body: 'Complete your MorningShield challenge to start your day distraction-free.',
        sound: true,
        data: {
          action: MORNING_REMINDER_ACTION,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: options.wakeWindow.startHour,
        minute: options.wakeWindow.startMinute,
      },
    });

    return {
      scheduled: true,
      permissionStatus: 'granted',
      scheduledTimeLabel: formatTime24(
        options.wakeWindow.startHour,
        options.wakeWindow.startMinute
      ),
    };
  } catch {
    return { scheduled: false, permissionStatus: 'unavailable' };
  }
}

export interface ScheduleTestNotificationOptions {
  delaySeconds?: number;
  riddleId?: RiddleId;
}

export async function scheduleTestWakeUpNotification(
  options: ScheduleTestNotificationOptions = {}
): Promise<SyncNotificationResult> {
  const { delaySeconds = 5, riddleId } = options;

  if (Platform.OS === 'web') {
    return { scheduled: false, permissionStatus: 'unavailable' };
  }

  configureNotificationHandler();

  try {
    let perms = await Notifications.getPermissionsAsync();
    if (!perms.granted) {
      perms = await Notifications.requestPermissionsAsync();
    }

    if (!perms.granted) {
      return {
        scheduled: false,
        permissionStatus: perms.canAskAgain === false ? 'denied' : 'undetermined',
      };
    }

    await Notifications.cancelScheduledNotificationAsync(TEST_NOTIFICATION_ID).catch(() => {});

    const targetRoute = riddleId ? resolveActiveRiddleRoute(riddleId) : null;
    const targetTitle = riddleId ? CHALLENGE_BY_ID[riddleId].title : null;

    await Notifications.scheduleNotificationAsync({
      identifier: TEST_NOTIFICATION_ID,
      content: {
        title: targetTitle ? `Test: ${targetTitle}` : 'Time to unlock your morning',
        body: targetTitle
          ? `Tap to deep-link directly into ${targetTitle}.`
          : 'Test reminder — tap to jump straight into your MorningShield challenge.',
        sound: true,
        data: {
          action: MORNING_REMINDER_ACTION,
          isTest: true,
          ...(riddleId && targetRoute
            ? {
                riddleId,
                route: targetRoute,
                url: `morningshield:/${targetRoute}`,
              }
            : {}),
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        repeats: false,
      },
    });

    return {
      scheduled: true,
      permissionStatus: 'granted',
    };
  } catch {
    return { scheduled: false, permissionStatus: 'unavailable' };
  }
}

import { ConfigContext, ExpoConfig } from 'expo/config';
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MorningShield',
  slug: 'morning-shield',
  version: '1.0.0',
  scheme: 'morningshield',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.dev.morningshield',
  },
  android: {
    package: 'com.dev.morningshield',
    adaptiveIcon: {
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      backgroundColor: '#0D1321',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: [
      'SYSTEM_ALERT_WINDOW',
      'PACKAGE_USAGE_STATS',
      'VIBRATE',
      'RECEIVE_BOOT_COMPLETED',
    ],
  },
  web: {
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#F5F7FB',
        dark: {
          image: './assets/images/splash-icon.png',
          backgroundColor: '#0B1120',
        },
      },
    ],
    'expo-image',
    'expo-status-bar',
    'expo-web-browser',
    [
      'expo-camera',
      {
        cameraPermission:
          'Allow $(PRODUCT_NAME) to access your camera for color matching challenges.',
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: false,
      },
    ],
    [
      'expo-audio',
      {
        microphonePermission: 'Allow MorningShield to access the microphone for the balloon challenge.',
        recordAudioAndroid: true,
      },
    ],
    [
      'expo-sensors',
      {
        motionPermission:
          'Allow $(PRODUCT_NAME) to access device motion for shake and tilt challenges.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/notification-icon.png',
        largeIcon: './assets/images/icon.png',
        color: '#4F46E5',
        enableRemoteNotifications: false,
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 26,
          compileSdkVersion: 37,
          targetSdkVersion: 37,
        },
        ios: {
          deploymentTarget: '16.4',
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
});
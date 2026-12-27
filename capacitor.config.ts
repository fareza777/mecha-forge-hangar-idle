import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.f7developer.mechaforge',
  appName: 'Mecha Forge: Idle Robot Battle',
  webDir: 'dist',
  backgroundColor: '#07060C',
  android: {
    allowMixedContent: false,
    backgroundColor: '#07060C',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#F4F6F9',
    },
  },
};

export default config;

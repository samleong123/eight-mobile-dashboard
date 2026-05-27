import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.eight.mobile',
  appName: 'eightmobile',
  webDir: 'out',
  plugins: {
    CapacitorHttp: {
      enabled: true
    }
  }
};

export default config;

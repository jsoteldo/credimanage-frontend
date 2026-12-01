import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.credimanage.pos',
  appName: 'CrediManage POS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;

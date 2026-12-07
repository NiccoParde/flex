import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.forma.fitness',
  appName: 'Flex',
  webDir: 'dist',
  // https://localhost: contesto sicuro, necessario per OPFS (database SQLite persistente) e fotocamera
  server: { androidScheme: 'https' },
  backgroundColor: '#000000',
  android: {
    backgroundColor: '#000000',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    // edge-to-edge: la pagina usa viewport-fit=cover ed env(safe-area-inset-*)
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#000000',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
    },
  },
}

export default config

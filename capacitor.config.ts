import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.forma.fitness',
  appName: 'Flex',
  webDir: 'dist',
  backgroundColor: '#000000',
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
  },
}

export default config

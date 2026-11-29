import type { CapacitorConfig } from '@capacitor/cli';

// Configuração do Capacitor para empacotar o jogo web (PWA) em um APK Android.
// Os arquivos do jogo estão na raiz do repositório; o .capacitorignore
// exclui tudo que não é parte do app web (node_modules, tools, .github, ...).
const config: CapacitorConfig = {
  appId: 'com.aldenmoor.cacada',
  appName: 'Aldenmoor',
  webDir: '.',
  backgroundColor: '#0a0806',
  android: {
    // o jogo é 100% offline: os assets são empacotados dentro do APK
    allowMixedContent: false,
    backgroundColor: '#0a0806',
    captureInput: true,
  },
  server: {
    // garante contexto seguro para Service Worker / PWA no WebView
    androidScheme: 'https',
  },
};

export default config;

import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.pocketgarden.virtualphone",
  appName: "Pocket Garden",
  webDir: "dist",
  backgroundColor: "#0B0914",
  android: {
    backgroundColor: "#0B0914",
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: "#0B0914",
    contentInset: "never",
    preferredContentMode: "mobile",
  },
  plugins: {
    SplashScreen: { launchShowDuration: 1400, launchAutoHide: true, backgroundColor: "#0B0914", androidSplashResourceName: "splash", iosSplashResourceName: "Splash" },
  },
};

export default config;

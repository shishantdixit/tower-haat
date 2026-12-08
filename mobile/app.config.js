// app.json holds the app's settings. This only adds what a development build needs to reach an
// API over plain http on the local network (publish-iis.cmd): Android and iOS block http otherwise.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = ({ config }) => {
  const api = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (!api.startsWith('http://')) {
    return config;
  }
  config.ios = {
    ...config.ios,
    infoPlist: { ...config.ios?.infoPlist, NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } },
  };
  return withAndroidManifest(config, (c) => {
    c.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
};

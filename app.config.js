const fs = require('fs');

// Adds settings that come from the environment to app.json.
module.exports = ({ config: appJson }) => {
  // Android push needs Firebase's file: an EAS file variable on the build servers, or a local copy.
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ??
    (fs.existsSync(`${__dirname}/google-services.json`) ? './google-services.json' : undefined);
  const config = googleServicesFile
    ? { ...appJson, android: { ...appJson.android, googleServicesFile } }
    : appJson;

  // Android needs a Google Maps key; iOS uses Apple Maps, which needs none.
  const androidGoogleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY;
  if (!androidGoogleMapsApiKey) return config;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey }]],
  };
};

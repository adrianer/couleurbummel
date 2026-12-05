module.exports = {
  project: {
    ios: {
      sourceDir: './ios',
    },
  },
  dependencies: {
    // Android uses the bundled JSON data and MapLibre/OpenStreetMap only.
    // These native modules remain available for the untouched iOS app.
    '@react-native-firebase/app': {
      platforms: {
        android: null,
      },
    },
    '@react-native-firebase/app-check': {
      platforms: {
        android: null,
      },
    },
    '@react-native-firebase/database': {
      platforms: {
        android: null,
      },
    },
    'react-native-maps': {
      platforms: {
        android: null,
      },
    },
    // MapLibre is only used by the Android map. Keep the iOS project as-is.
    '@maplibre/maplibre-react-native': {
      platforms: {
        ios: null,
      },
    },
  },
};

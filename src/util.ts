import {getDistance} from 'geolib';
import {Linking, Platform} from 'react-native';
import type {LatLng} from 'react-native-maps';

import log from './log';
import {Address} from './types/model';

export const formatDistance = (a?: LatLng, b?: LatLng) => {
  if (!a || !b) {
    return undefined;
  }

  const distance = getDistance(a, b);

  if (distance < 1000) {
    return `${distance} m`;
  }

  if (distance < 10000) {
    return `${(distance / 1000).toFixed(1)} km`;
  }
  return `${(distance / 1000).toFixed(0)} km`;
};

export const compareDistances = (
  a: Address,
  b: Address,
  userLocation: LatLng,
) => {
  if (!a || !b) {
    return 0;
  }

  return getDistance(a, userLocation) - getDistance(b, userLocation);
};

/**
 * Opens the device's default navigation/map application for a coordinate.
 */
export const openNavigation = async (
  latitude: number,
  longitude: number,
  label?: string,
) => {
  const coordinate = `${latitude},${longitude}`;
  const encodedLabel = encodeURIComponent(label || coordinate);

  const nativeUrl =
    Platform.OS === 'android'
      ? `geo:${coordinate}?q=${coordinate}(${encodedLabel})`
      : `maps:${coordinate}?q=${encodedLabel}`;

  try {
    await Linking.openURL(nativeUrl);
  } catch (e) {
    log.debug('Could not open native navigation app, opening web fallback', e);
    await Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${coordinate}`,
    );
  }
};

export const arraysEqual = (a: any[], b: any[], anyOrder = false) => {
  if (a === b) {
    return true;
  }
  if (a == null || b == null) {
    return false;
  }
  if (a.length !== b.length) {
    return false;
  }

  if (anyOrder) {
    a.sort();
    b.sort();
  }

  for (let i = 0; i < a.length; ++i) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
};

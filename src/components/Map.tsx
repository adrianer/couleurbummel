import {
  type CameraRef,
  type LngLat,
  type LngLatBounds,
  type MapRef,
  type StyleSpecification,
  type ViewStateChangeEvent,
  Camera,
  Map as MapLibreMap,
  Marker,
} from '@maplibre/maplibre-react-native';
import {DrawerActions, useNavigation} from '@react-navigation/native';
import {FAB, Icon, Text, useTheme} from '@rneui/themed';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {NativeSyntheticEvent} from 'react-native';
import {
  Dimensions,
  Pressable,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type {LatLng, Region} from 'react-native-maps';
import Popover from 'react-native-popover-view';
import {EdgeInsets, useSafeAreaInsets} from 'react-native-safe-area-context';

import constants from '../constants';
import log from '../log';
import type {Address, MapDisplayables} from '../types/model';
import {MapScreenProps} from '../types/screens';
import {formatDistance} from '../util';
import {ModelContext} from './contexts/ModelContext';
import {UserLocationContext} from './contexts/UserLocationContext';
import {CorporationDetails} from './details/Corporation';
import {POIDetails} from './details/PointOfInterest';
import {AddressCallout} from './map/AddressCallout';
import {AddressMarker} from './map/AddressMarker';

const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm',
      type: 'raster',
      source: 'osm',
    },
  ],
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  popover: {
    borderRadius: 10,
  },
  buttonContainer: {
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    width: '100%',
  },
  cluster: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 3,
    borderColor: '#ffffff',
    elevation: 5,
  },
  clusterText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  userLocation: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: '#ffffff',
    backgroundColor: '#1a73e8',
    elevation: 3,
  },
  calloutAnchor: {
    position: 'absolute',
    width: 0,
    height: 0,
  },
  calloutBubble: {
    position: 'absolute',
    bottom: 0,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    elevation: 6,
  },
});

export interface MapProps {
  initialRegion: Region;
  addressIds: string[];
}

type AddressEntry = [Address, MapDisplayables];

type MapItem =
  | {
      kind: 'single';
      key: string;
      address: Address;
      mapDisplayables: MapDisplayables;
    }
  | {
      kind: 'cluster';
      key: string;
      latitude: number;
      longitude: number;
      count: number;
    };

const NO_ADDRESSES: string[] = [];

/**
 * The root screen in the Map section
 */
export const MapScreen = ({route}: MapScreenProps) => {
  return (
    <Map
      initialRegion={route.params.region || constants.map.defaultRegion}
      addressIds={route.params.addressIds || NO_ADDRESSES}
    />
  );
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Converts a react-native-maps style region (lat/lng deltas) to a MapLibre
 * zoom level.
 */
const regionToZoom = (region: Region, screenWidth: number) =>
  clamp(
    Math.log2((360 * screenWidth) / (region.longitudeDelta * 256)),
    1,
    19,
  );

const addressCoordinate = (address: Address): LngLat => [
  address.longitude,
  address.latitude,
];

const regionToBounds = (region: Region): LngLatBounds => [
  region.longitude - region.longitudeDelta / 2,
  region.latitude - region.latitudeDelta / 2,
  region.longitude + region.longitudeDelta / 2,
  region.latitude + region.latitudeDelta / 2,
];

const isInBounds = (
  [west, south, east, north]: LngLatBounds,
  address: Address,
) => {
  // Render a little beyond the viewport so markers do not pop in at the edge.
  const horizontalPadding = Math.abs(east - west) * 0.1;
  const verticalPadding = Math.abs(north - south) * 0.1;

  return (
    address.longitude >= west - horizontalPadding &&
    address.longitude <= east + horizontalPadding &&
    address.latitude >= south - verticalPadding &&
    address.latitude <= north + verticalPadding
  );
};

/**
 * Groups addresses into screen-space clusters at the current zoom level.
 *
 * This replaces the react-native-map-clustering package that was used with
 * Google Maps. The grouping mirrors its behaviour: at high zoom levels every
 * address gets its own marker, at lower zoom levels groups of at least
 * `minNumber` addresses are shown as a single cluster.
 */
const clusterAddresses = (addresses: AddressEntry[], zoom: number): MapItem[] => {
  const {minNumber, maxZoomLevel} = constants.map.clustering;

  if (zoom > maxZoomLevel) {
    return addresses.map(([address, mapDisplayables]) => ({
      kind: 'single' as const,
      key: address.id,
      address,
      mapDisplayables,
    }));
  }

  const cellSize = 64;
  const worldSize = 256 * Math.pow(2, zoom);
  const groups = new globalThis.Map<string, AddressEntry[]>();

  addresses.forEach(entry => {
    const [address] = entry;
    const x = ((address.longitude + 180) / 360) * worldSize;
    const latitudeRadians = (address.latitude * Math.PI) / 180;
    const y =
      (0.5 -
        Math.log(
          (1 + Math.sin(latitudeRadians)) / (1 - Math.sin(latitudeRadians)),
        ) /
          (4 * Math.PI)) *
      worldSize;

    const key = `${Math.floor(x / cellSize)}:${Math.floor(y / cellSize)}`;
    const group = groups.get(key);
    if (group) {
      group.push(entry);
    } else {
      groups.set(key, [entry]);
    }
  });

  const items: MapItem[] = [];
  groups.forEach((entries, key) => {
    if (entries.length < minNumber) {
      entries.forEach(([address, mapDisplayables]) => {
        items.push({
          kind: 'single',
          key: address.id,
          address,
          mapDisplayables,
        });
      });
      return;
    }

    items.push({
      kind: 'cluster',
      key: `cluster_${key}`,
      latitude:
        entries.reduce((sum, [address]) => sum + address.latitude, 0) /
        entries.length,
      longitude:
        entries.reduce((sum, [address]) => sum + address.longitude, 0) /
        entries.length,
      count: entries.length,
    });
  });

  return items;
};

export const Map = ({initialRegion, addressIds}: MapProps) => {
  const model = useContext(ModelContext);
  const {theme} = useTheme();
  const camera = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  const mapRendered = useRef(false);
  const repaintTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const navigation = useNavigation();

  const locationContext = useContext(UserLocationContext);
  const coordinates: LatLng | undefined = locationContext;

  const addresses = useMemo(
    () => [...model.mapDisplayables().entries()] as AddressEntry[],
    [model],
  );

  const [selectedMarker, setSelectedMarker] = useState<string | undefined>();
  const [visiblePopoverId, setVisiblePopoverId] = useState<string | undefined>(
    undefined,
  );
  const lastClusterPress = useRef(0);
  const lastMarkerPress = useRef(0);
  const [calloutPosition, setCalloutPosition] = useState<{
    x: number;
    y: number;
  }>();
  const [calloutHeight, setCalloutHeight] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [zoom, setZoom] = useState(() =>
    regionToZoom(initialRegion, Dimensions.get('window').width),
  );
  const [visibleBounds, setVisibleBounds] = useState<LngLatBounds>(() =>
    regionToBounds(initialRegion),
  );

  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Covers the actual screen width; the initial zoom state is recalculated
  // below once the real dimensions are available.
  useEffect(() => {
    setZoom(regionToZoom(initialRegion, screen.width));
    setVisibleBounds(regionToBounds(initialRegion));
  }, [initialRegion, screen.width]);

  const initialViewState = useMemo(
    () => ({
      center: [
        initialRegion.longitude,
        initialRegion.latitude,
      ] as LngLat,
      zoom: regionToZoom(initialRegion, screen.width),
    }),
    [initialRegion, screen.width],
  );

  const defaultZoom = useMemo(
    () => regionToZoom(constants.map.defaultRegion, screen.width),
    [screen.width],
  );
  const markerZoom = useMemo(
    () =>
      regionToZoom(
        {...constants.map.defaultRegion, ...constants.map.zoomToMarkerDeltas},
        screen.width,
      ),
    [screen.width],
  );

  // Apart from safe areas, leave some extra space at the bottom. This lets us safely dismiss the popover.
  const bottomInsets =
    insets.bottom + constants.map.popoverBottomSpaceFactor * screen.height;
  const popoverInsets: EdgeInsets = {
    ...insets,
    bottom: bottomInsets,
  };
  const usablePopoverHeight =
    screen.height - insets.top - bottomInsets - (StatusBar.currentHeight || 0);
  const calloutWidth = Math.min(
    screen.width - 24,
    Math.max(220, constants.map.calloutWidthFactor * screen.width),
  );

  const mapItems = useMemo(
    () =>
      clusterAddresses(
        addresses.filter(([address]) => isInBounds(visibleBounds, address)),
        zoom,
      ),
    [addresses, zoom, visibleBounds],
  );

  const selectedAddress = useMemo(
    () => addresses.find(([address]) => address.id === selectedMarker),
    [addresses, selectedMarker],
  );
  const visibleAddress = useMemo(
    () => addresses.find(([address]) => address.id === visiblePopoverId),
    [addresses, visiblePopoverId],
  );

  // Keep the small callout attached to the selected marker.
  useEffect(() => {
    if (!mapReady || !selectedAddress) {
      setCalloutPosition(undefined);
      return;
    }

    let cancelled = false;
    mapRef.current
      ?.project(addressCoordinate(selectedAddress[0]))
      .then(([x, y]) => {
        if (!cancelled) {
          setCalloutPosition({x, y});
        }
      })
      .catch(e => log.debug('Could not project marker position', e));

    return () => {
      cancelled = true;
    };
  }, [mapReady, selectedAddress, visibleBounds, zoom]);

  // Move the camera to the requested addresses once the map is ready.
  useEffect(() => {
    if (!mapReady || addressIds.length === 0) {
      return;
    }

    const requested = addressIds
      .map(addressId => model.address(addressId))
      .filter((address): address is Address => !!address);

    if (requested.length === 0) {
      return;
    }

    if (requested.length === 1) {
      const address = requested[0];
      log.debug('Showing address on map', address.id);
      setSelectedMarker(address.id);
      camera.current?.flyTo({
        center: addressCoordinate(address),
        zoom: markerZoom,
        duration: 500,
      });
      return;
    }

    const latitudes = requested.map(address => address.latitude);
    const longitudes = requested.map(address => address.longitude);
    const bounds: LngLatBounds = [
      Math.min(...longitudes),
      Math.min(...latitudes),
      Math.max(...longitudes),
      Math.max(...latitudes),
    ];
    camera.current?.fitBounds(bounds, {
      padding: {top: 80, right: 40, bottom: 120, left: 40},
      duration: 500,
    });
  }, [mapReady, model, addressIds, markerZoom]);

  // Centre on the user the first time a location is available, unless the
  // screen was explicitly opened for specific addresses.
  const centredOnUser = useRef(false);
  useEffect(() => {
    if (
      !mapReady ||
      !coordinates ||
      centredOnUser.current ||
      addressIds.length > 0
    ) {
      return;
    }

    centredOnUser.current = true;
    camera.current?.flyTo({
      center: [coordinates.longitude, coordinates.latitude],
      zoom: defaultZoom,
      duration: 500,
    });
  }, [mapReady, coordinates, addressIds.length, defaultZoom]);

  const onMarkerPress = useCallback((addressId: string) => {
    lastMarkerPress.current = Date.now();
    setSelectedMarker(addressId);
    setVisiblePopoverId(undefined);
  }, []);

  const openAddressPopup = useCallback((addressId: string) => {
    lastMarkerPress.current = Date.now();
    setSelectedMarker(addressId);
    setVisiblePopoverId(addressId);
  }, []);

  const zoomToCluster = useCallback(
    (item: Extract<MapItem, {kind: 'cluster'}>) => {
      const now = Date.now();
      if (now - lastClusterPress.current < 300) {
        return;
      }
      lastClusterPress.current = now;

      camera.current?.easeTo({
        center: [item.longitude, item.latitude],
        zoom: constants.map.clustering.maxZoomLevel + 1,
        duration: 300,
      });
    },
    [],
  );

  useEffect(
    () => () => {
      if (repaintTimer.current) {
        clearTimeout(repaintTimer.current);
      }
    },
    [],
  );

  // MapLibre Native can drop the first rendered frame after reusing a stale
  // OpenGL error (reported as "std::bad_alloc"). If that happens, force one
  // more camera update so the map requests a fresh frame.
  const ensureMapIsRendered = useCallback(() => {
    if (repaintTimer.current) {
      clearTimeout(repaintTimer.current);
    }
    repaintTimer.current = setTimeout(async () => {
      if (mapRendered.current) {
        return;
      }
      const viewState = await mapRef.current?.getViewState();
      if (viewState) {
        camera.current?.easeTo({
          center: viewState.center,
          zoom: viewState.zoom + 0.01,
          duration: 100,
        });
      }
    }, 750);
  }, []);

  return (
    <View style={styles.container} testID={'Screen:Map'}>
      <MapLibreMap
        ref={mapRef}
        testID={'Map:MapView'}
        style={styles.map}
        mapStyle={OSM_RASTER_STYLE}
        logo={false}
        attribution
        compass={false}
        scaleBar={false}
        onDidFinishLoadingMap={() => {
          setMapReady(true);
          ensureMapIsRendered();
        }}
        onDidFinishLoadingStyle={() => {
          setMapReady(true);
          ensureMapIsRendered();
        }}
        onDidFinishRenderingMap={() => {
          mapRendered.current = true;
        }}
        onRegionDidChange={(
          event: NativeSyntheticEvent<ViewStateChangeEvent>,
        ) => {
          setZoom(event.nativeEvent.zoom);
          setVisibleBounds(event.nativeEvent.bounds);
        }}
        onPress={() => {
          // Marker presses can bubble up to the map. Do not immediately
          // dismiss the small callout we have just opened.
          if (Date.now() - lastMarkerPress.current < 1000) {
            return;
          }
          setSelectedMarker(undefined);
          setVisiblePopoverId(undefined);
        }}>
        <Camera
          ref={camera}
          initialViewState={initialViewState}
          minZoom={1}
          maxZoom={19}
        />

        {mapItems.map(item => {
          if (item.kind === 'cluster') {
            return (
              <Marker
                key={item.key}
                lngLat={[item.longitude, item.latitude]}
                anchor="center"
                onPress={() => zoomToCluster(item)}>
                <Pressable onPress={() => zoomToCluster(item)}>
                  <View
                    pointerEvents="none"
                    style={[
                      styles.cluster,
                      {backgroundColor: theme.colors.primary},
                    ]}>
                    <Text style={styles.clusterText}>{item.count}</Text>
                  </View>
                </Pressable>
              </Marker>
            );
          }

          return (
            <Marker
              key={item.key}
              id={item.address.id}
              lngLat={addressCoordinate(item.address)}
              anchor="bottom"
              onPress={() => onMarkerPress(item.address.id)}>
              <Pressable onPress={() => onMarkerPress(item.address.id)}>
                <View pointerEvents="none">
                  <AddressMarker mapDisplayables={item.mapDisplayables} />
                </View>
              </Pressable>
            </Marker>
          );
        })}

        {coordinates && (
          <Marker
            lngLat={[coordinates.longitude, coordinates.latitude]}
            anchor="center">
            <View style={styles.userLocation} />
          </Marker>
        )}

      </MapLibreMap>

      {selectedAddress && calloutPosition && (
        <View
          pointerEvents={'box-none'}
          style={[
            styles.calloutAnchor,
            {
              left: clamp(
                calloutPosition.x,
                calloutWidth / 2 + 12,
                screen.width - calloutWidth / 2 - 12,
              ),
              top: Math.max(
                calloutPosition.y - 67,
                insets.top + calloutHeight + 8,
              ),
            },
          ]}>
          <Pressable
            onPress={() => openAddressPopup(selectedAddress[0].id)}
            onLayout={event => setCalloutHeight(event.nativeEvent.layout.height)}
            style={[
              styles.calloutBubble,
              {
                width: calloutWidth,
                left: -calloutWidth / 2,
              },
            ]}>
            <AddressCallout
              mapDisplayables={selectedAddress[1]}
              title={
                selectedAddress[0].name ||
                selectedAddress[0].fullAddress?.split('\n')?.[0] ||
                ''
              }
              distanceString={formatDistance(coordinates, {
                latitude: selectedAddress[0].latitude,
                longitude: selectedAddress[0].longitude,
              })}
            />
          </Pressable>
        </View>
      )}

      <View
        style={[
          styles.buttonContainer,
          {paddingBottom: insets.bottom},
        ]}>
        <FAB
          color={theme.colors.grey5}
          icon={
            <Icon
              name={constants.icons.drawer.menu}
              color={theme.colors.grey0}
            />
          }
          onPress={() => navigation.dispatch(DrawerActions.toggleDrawer)}
        />
        <FAB
          visible={coordinates !== undefined}
          color={theme.colors.grey5}
          icon={
            <Icon
              name={constants.icons.map.myLocationButton}
              color={theme.colors.grey0}
            />
          }
          onPress={() => {
            if (coordinates) {
              camera.current?.flyTo({
                center: [coordinates.longitude, coordinates.latitude],
                zoom: markerZoom,
                duration: 500,
              });
            }
          }}
        />
        <FAB
          color={theme.colors.grey5}
          icon={
            <Icon
              name={constants.icons.drawer.Search}
              color={theme.colors.grey0}
            />
          }
          onPress={() => navigation.dispatch(DrawerActions.jumpTo('SearchName'))}
        />
      </View>

      {visibleAddress && (
        <Popover
          displayAreaInsets={popoverInsets}
          animationConfig={{duration: 400}}
          popoverStyle={[
            styles.popover,
            {
              width: 0.95 * screen.width,
            },
          ]}
          isVisible
          onRequestClose={() => setVisiblePopoverId(undefined)}>
          <View>
            {visibleAddress[1].corporations && (
              <CorporationDetails
                key={`popover_${visibleAddress[0].id}`}
                corporations={visibleAddress[1].corporations}
                containerStyle={{maxHeight: usablePopoverHeight}}
                disableAddressButton
              />
            )}
            {visibleAddress[1].pois && (
              <POIDetails
                key={`popover_poi_${visibleAddress[0].id}`}
                pois={visibleAddress[1].pois}
              />
            )}
          </View>
        </Popover>
      )}
    </View>
  );
};

import { useThemeColors } from '@/hooks/use-theme-colors';
import { Ionicons } from '@expo/vector-icons';
import L from 'leaflet';
import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Pressable, Text, View } from 'react-native';
import 'leaflet/dist/leaflet.css';

import type { MapRegion, NearbyMapProps } from '@/components/nearby-map.types';
import { colors } from '@/constants/theme';
import { groupByPlace, placeLabel, spreadPositions } from './map-spread';

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Burbuja con la foto del producto (o del vendedor si no tiene) y el precio debajo, apuntando a su ubicación.
const markerIcon = (photo: string | undefined, label: string, active: boolean) => {
  const ring = active ? colors.red : colors.navy;
  const image = photo
    ? `<img src="${escape(photo)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%" />`
    : `<div style="width:100%;height:100%;border-radius:50%;background:${ring}"></div>`;
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:scale(${active ? 1.15 : 1});transform-origin:bottom center">
      <div style="width:46px;height:46px;border-radius:50%;border:3px solid ${ring};background:white;padding:1px;box-shadow:0 3px 10px #0005">${image}</div>
      <div style="margin-top:-6px;background:${ring};color:white;font:600 10px Inter,sans-serif;padding:2px 6px;border-radius:9px;border:2px solid white;white-space:nowrap">${escape(label)}</div>
      <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${ring}"></div>
    </div>`,
    iconSize: [80, 74],
    iconAnchor: [40, 74],
  });
};

const userIcon = L.divIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#2F80ED;border:4px solid white;box-shadow:0 2px 8px #0005"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function MapEvents({ onRegionChange }: { onRegionChange: (region: MapRegion) => void }) {
  useMapEvents({
    moveend: (event) => {
      const map = event.target;
      const center = map.getCenter();
      const bounds = map.getBounds();
      onRegionChange({
        latitude: center.lat,
        longitude: center.lng,
        latitudeDelta: Math.abs(bounds.getNorth() - bounds.getSouth()),
        longitudeDelta: Math.abs(bounds.getEast() - bounds.getWest()),
      });
    },
  });
  return null;
}

function MapViewport({ region }: { region: MapRegion }) {
  const map = useMap();
  useEffect(() => {
    const current = map.getCenter();
    if (Math.abs(current.lat - region.latitude) > 0.0001 || Math.abs(current.lng - region.longitude) > 0.0001) {
      map.panTo([region.latitude, region.longitude]);
    }
  }, [map, region.latitude, region.longitude]);
  return null;
}

export function NearbyMap({ listings, region, selectedId, mapMode = 'standard', userCoordinates, locationUnavailable, onRegionChange, onSelect, onRequestLocation }: NearbyMapProps) {
  const theme = useThemeColors();
  const places = groupByPlace(listings);
  const positions = spreadPositions(places);
  const centerOnUser = () => {
    if (!userCoordinates) return onRequestLocation();
    onRegionChange({ ...region, ...userCoordinates });
  };

  return (
    <View className="flex-1 overflow-hidden bg-slate-100 dark:bg-slate-700">
      <MapContainer center={[region.latitude, region.longitude]} zoom={15} maxZoom={19} style={{ height: '100%', width: '100%' }} zoomControl={false}>
        <TileLayer
          key={mapMode}
          maxZoom={19}
          maxNativeZoom={mapMode === 'satellite' ? 16 : 18}
          attribution={mapMode === 'satellite' ? '&copy; Esri' : '&copy; OpenStreetMap contributors'}
          url={
            mapMode === 'satellite'
              ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
              : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          }
        />
        <MapEvents onRegionChange={onRegionChange} />
        <MapViewport region={region} />
        {userCoordinates && <Marker position={[userCoordinates.latitude, userCoordinates.longitude]} icon={userIcon} />}
        {places.map((place) => {
          const first = place.listings[0]!;
          return (
            <Marker
              key={place.key}
              position={[positions.get(place.key)!.latitude, positions.get(place.key)!.longitude]}
              icon={markerIcon(first.images[0] || first.ownerAvatar, placeLabel(place.listings), place.listings.some((item) => item.id === selectedId))}
              eventHandlers={{ click: () => onSelect(first) }}
            />
          );
        })}
      </MapContainer>
      {locationUnavailable && (
        <Pressable onPress={onRequestLocation} className="absolute left-5 right-20 top-4 flex-row items-center rounded-2xl bg-white dark:bg-slate-800 p-3 shadow-md">
          <Ionicons name="location-outline" size={21} color={colors.red} />
          <Text className="ml-2 flex-1 font-sans text-xs text-muted">Activa la ubicación para ver publicaciones cercanas.</Text>
        </Pressable>
      )}
      <Pressable className="absolute right-5 top-4 h-12 w-12 items-center justify-center rounded-full bg-white dark:bg-slate-800 shadow-md" onPress={centerOnUser} accessibilityLabel="Centrar mapa en mi ubicación">
        <Ionicons name="locate" size={23} color={theme.navy} />
      </Pressable>
    </View>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Camera,
  Check,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  MapPin,
  Mountain,
  Navigation,
  Plane,
  RefreshCw,
  Satellite,
  Search,
  ShieldCheck,
  Ship,
  Users,
  X,
} from 'lucide-react';
import type {
  PairedDevice,
  RadarTarget,
  ReconQueryIntent,
} from '../types/jarvis';

interface SatelliteReconPanelProps {
  isOnline: boolean;
  offlineMode: boolean;
  userName: string;
  pendingQueryIntent: ReconQueryIntent | null;
  initialPairParams: { roomId: string; token: string } | null;
  onClearPairParams: () => void;
  onOpenHudScan: () => void;
}

interface PlacePin {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  googleMapsURI?: string;
  distanceKm?: number;
}

interface InfoSelection {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  extra?: string;
  googleMapsURI?: string;
  marker: google.maps.marker.AdvancedMarkerElement;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|QuotaExceeded|OverQuota/i.test(msg);
}

interface ReconMarkerWithRefProps {
  position: google.maps.LatLngLiteral;
  title: string;
  zIndex?: number;
  onSelect: (marker: google.maps.marker.AdvancedMarkerElement) => void;
  children?: React.ReactNode;
}

const ReconMarkerWithRef: React.FC<ReconMarkerWithRefProps> = ({
  position,
  title,
  zIndex,
  onSelect,
  children,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  return (
    <AdvancedMarker
      ref={markerRef}
      position={position}
      title={title}
      zIndex={zIndex}
      onClick={() => {
        if (marker) {
          onSelect(marker);
        }
      }}
    >
      {children}
    </AdvancedMarker>
  );
};

interface SatelliteReconInnerProps extends SatelliteReconPanelProps {
  hasMapsKey: boolean;
}

const DEFAULT_CENTER = { lat: -6.8235, lng: 39.2895 }; // Dar es Salaam Port region

const SatelliteReconInner: React.FC<SatelliteReconInnerProps> = ({
  isOnline,
  offlineMode,
  userName,
  pendingQueryIntent,
  initialPairParams,
  onClearPairParams,
  onOpenHudScan,
  hasMapsKey,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const elevationLib = useMapsLibrary('elevation');
  const isApiLoaded = useApiIsLoaded();
  const apiStatus = useApiLoadingStatus();

  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'satellite' | 'terrain'>('hybrid');
  const [center, setCenter] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const [zoom, setZoom] = useState<number>(13);
  const [elevationMeters, setElevationMeters] = useState<number | null>(null);
  const [elevationLoading, setElevationLoading] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [placePins, setPlacePins] = useState<PlacePin[]>([]);
  const [selectedInfo, setSelectedInfo] = useState<InfoSelection | null>(null);

  // Deduplication / no-retry guards for Maps SDK requests
  const lastPlaceKeyRef = useRef<string | null>(null);
  const lastIntentIdRef = useRef<number>(0);

  // Public Radar Layer toggles & targets
  const [showSatellites, setShowSatellites] = useState(false);
  const [showFlights, setShowFlights] = useState(false);
  const [showShips, setShowShips] = useState(false);
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarNote, setRadarNote] = useState<string | null>(null);
  const [radarTargets, setRadarTargets] = useState<RadarTarget[]>([]);

  // Stark Tracker Opt-In Device Pairing state
  const [roomId, setRoomId] = useState(initialPairParams?.roomId ?? '');
  const [inviteToken, setInviteToken] = useState(initialPairParams?.token ?? '');
  const [deviceName, setDeviceName] = useState(() =>
    userName.trim() && userName.trim() !== 'Sir' ? `${userName.trim()}'s Device` : 'Command Unit'
  );
  const [deviceId] = useState(() => {
    const key = 'travis_stark_device_id';
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const generated = `dev-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, generated);
    return generated;
  });
  const [optInConsent, setOptInConsent] = useState(false);
  const [sharingLive, setSharingLive] = useState(false);
  const [pairedDevices, setPairedDevices] = useState<PairedDevice[]>([]);
  const [trackerStatus, setTrackerStatus] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const geoWatchIdRef = useRef<number | null>(null);
  const elevationServiceRef = useRef<google.maps.ElevationService | null>(null);

  useEffect(() => {
    if (initialPairParams?.roomId && initialPairParams?.token) {
      setRoomId(initialPairParams.roomId);
      setInviteToken(initialPairParams.token);
      setTrackerStatus(
        `Invite detected for room ${initialPairParams.roomId}. Enable consent below to share your live GPS.`
      );
      onClearPairParams();
    }
  }, [initialPairParams, onClearPairParams]);

  const sampleElevationAt = useCallback(
    async (lat: number, lng: number) => {
      if (!elevationLib) return;
      setElevationLoading(true);
      try {
        if (!elevationServiceRef.current) {
          elevationServiceRef.current = new elevationLib.ElevationService();
        }
        const resp = await elevationServiceRef.current.getElevationForLocations({
          locations: [{ lat, lng }],
        });
        const first = resp.results?.[0];
        if (first && typeof first.elevation === 'number') {
          setElevationMeters(first.elevation);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      } finally {
        setElevationLoading(false);
      }
    },
    [elevationLib]
  );

  // Sample initial Dar es Salaam elevation once Elevation library is ready
  const initialElevDoneRef = useRef(false);
  useEffect(() => {
    if (elevationLib && !initialElevDoneRef.current) {
      initialElevDoneRef.current = true;
      void sampleElevationAt(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng);
    }
  }, [elevationLib, sampleElevationAt]);

  const executeReconSearch = useCallback(
    async (rawQuery: string, forceNearbyRadiusMeters?: number) => {
      const q = rawQuery.trim();
      if (!q) return;

      // Direct coordinate parsing: "lat, lng"
      const coordMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (coordMatch) {
        const lat = Number(coordMatch[1]);
        const lng = Number(coordMatch[2]);
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          setSearchError(null);
          setCenter({ lat, lng });
          setZoom(15);
          map?.panTo({ lat, lng });
          map?.setZoom(15);
          setPlacePins([
            {
              id: `coord-${lat}-${lng}`,
              name: `Target Coordinates`,
              address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
              lat,
              lng,
            },
          ]);
          void sampleElevationAt(lat, lng);
          return;
        }
      }

      if (!placesLib) {
        setSearchError('Google Maps Places service is still initializing. Please try again in a moment.');
        return;
      }

      // Detect "find <X> within <N> km" natural language
      let textQuery = q
        .replace(/^(?:travis,?\s+)?(?:show|open|display|view|locate|find)\s+(?:me\s+)?(?:a\s+)?(?:satellite\s+view\s+of\s+)?/i, '')
        .trim();
      let radiusMeters = forceNearbyRadiusMeters;
      const withinMatch = textQuery.match(/^(.+?)\s+within\s+(\d+(?:\.\d+)?)\s*(km|kilometers?|m|meters?)\b/i);
      if (withinMatch) {
        textQuery = withinMatch[1].trim();
        const num = Number(withinMatch[2]);
        radiusMeters = withinMatch[3].toLowerCase().startsWith('k') ? num * 1000 : num;
      }

      const requestKey = `${textQuery.toLowerCase()}::${radiusMeters ?? 'global'}::${center.lat.toFixed(2)},${center.lng.toFixed(2)}`;
      if (lastPlaceKeyRef.current === requestKey) return;
      lastPlaceKeyRef.current = requestKey;

      setSearchLoading(true);
      setSearchError(null);
      setSelectedInfo(null);

      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'googleMapsURI'],
          maxResultCount: radiusMeters ? 12 : 6,
          ...(radiusMeters
            ? {
                locationBias: {
                  center: { lat: center.lat, lng: center.lng },
                  radius: Math.min(50000, Math.max(500, radiusMeters)),
                },
              }
            : {}),
        };

        const { places } = await placesLib.Place.searchByText(request);
        const mapped: PlacePin[] = [];
        for (const p of places ?? []) {
          if (!p.location) continue;
          const pLat = p.location.lat();
          const pLng = p.location.lng();
          const distKm = haversineKm(center.lat, center.lng, pLat, pLng);
          if (radiusMeters && distKm * 1000 > radiusMeters * 1.45) {
            continue;
          }
          mapped.push({
            id: p.id || `place-${pLat}-${pLng}`,
            name: p.displayName || textQuery,
            address: p.formattedAddress || `${pLat.toFixed(5)}, ${pLng.toFixed(5)}`,
            lat: pLat,
            lng: pLng,
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            googleMapsURI: p.googleMapsURI ?? undefined,
            distanceKm: distKm,
          });
        }

        if (mapped.length === 0) {
          setSearchError(`No locations returned for "${textQuery}" in that range.`);
          setPlacePins([]);
          return;
        }

        setPlacePins(mapped);
        const primary = mapped[0];
        const nextZoom = radiusMeters ? (radiusMeters <= 5000 ? 13 : 12) : 15;
        setCenter({ lat: primary.lat, lng: primary.lng });
        setZoom(nextZoom);
        map?.panTo({ lat: primary.lat, lng: primary.lng });
        map?.setZoom(nextZoom);
        void sampleElevationAt(primary.lat, primary.lng);
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSearchError(err instanceof Error ? err.message : 'Unable to query Google Places.');
      } finally {
        setSearchLoading(false);
      }
    },
    [placesLib, center.lat, center.lng, map, sampleElevationAt]
  );

  // Execute natural-language Satellite Recon commands sent from Assistant Chat
  useEffect(() => {
    if (!pendingQueryIntent || !placesLib) return;
    if (pendingQueryIntent.id === lastIntentIdRef.current) return;
    lastIntentIdRef.current = pendingQueryIntent.id;
    lastPlaceKeyRef.current = null;
    setSearchInput(pendingQueryIntent.query);
    void executeReconSearch(pendingQueryIntent.query, pendingQueryIntent.radiusMeters);
  }, [pendingQueryIntent, placesLib, executeReconSearch]);

  // Fetch active Public Radar layers (ISS / Starlink / OpenSky / AIS)
  const refreshRadarLayers = useCallback(async () => {
    if (!isOnline || offlineMode) return;
    if (!showSatellites && !showFlights && !showShips) {
      setRadarTargets([]);
      setRadarNote(null);
      return;
    }

    setRadarLoading(true);
    setRadarNote(null);
    const aggregated: RadarTarget[] = [];
    const notes: string[] = [];

    try {
      const tasks: Promise<void>[] = [];

      if (showSatellites) {
        tasks.push(
          fetch(`/api/radar/satellites?lat=${center.lat.toFixed(3)}&lng=${center.lng.toFixed(3)}&filter=all`)
            .then((r) => r.json())
            .then((d: { targets?: RadarTarget[]; warnings?: string[] }) => {
              if (Array.isArray(d.targets)) aggregated.push(...d.targets);
              if (Array.isArray(d.warnings) && d.warnings.length > 0) notes.push(...d.warnings);
            })
        );
      }

      if (showFlights) {
        tasks.push(
          fetch(`/api/radar/flights?lat=${center.lat.toFixed(3)}&lng=${center.lng.toFixed(3)}`)
            .then((r) => r.json())
            .then((d: { targets?: RadarTarget[]; note?: string }) => {
              if (Array.isArray(d.targets)) aggregated.push(...d.targets);
              if (d.note) notes.push(d.note);
            })
        );
      }

      if (showShips) {
        tasks.push(
          fetch(`/api/radar/ships?lat=${center.lat.toFixed(3)}&lng=${center.lng.toFixed(3)}`)
            .then((r) => r.json())
            .then((d: { targets?: RadarTarget[]; note?: string }) => {
              if (Array.isArray(d.targets)) aggregated.push(...d.targets);
              if (d.note) notes.push(d.note);
            })
        );
      }

      await Promise.all(tasks);
      setRadarTargets(aggregated);
      setRadarNote(notes.length > 0 ? notes.join(' · ') : null);
    } catch (err) {
      setRadarNote(err instanceof Error ? err.message : 'Unable to fetch telemetry feeds.');
    } finally {
      setRadarLoading(false);
    }
  }, [isOnline, offlineMode, showSatellites, showFlights, showShips, center.lat, center.lng]);

  useEffect(() => {
    void refreshRadarLayers();
  }, [showSatellites, showFlights, showShips, refreshRadarLayers]);

  // Stark Tracker real-time SSE room subscription
  useEffect(() => {
    if (!roomId.trim() || !inviteToken.trim() || !isOnline || offlineMode) return;
    const url = `/api/tracker/rooms/${encodeURIComponent(roomId.trim())}/stream?token=${encodeURIComponent(inviteToken.trim())}`;
    const es = new EventSource(url);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as { devices?: PairedDevice[] };
        if (Array.isArray(data.devices)) {
          setPairedDevices(data.devices);
        }
      } catch {
        // Ignore keepalive or malformed chunk
      }
    };
    es.onerror = () => {
      setTrackerStatus('Tracker stream disconnected or room invite expired.');
    };
    return () => {
      es.close();
    };
  }, [roomId, inviteToken, isOnline, offlineMode]);

  // Stop live GPS watch on unmount
  useEffect(() => {
    return () => {
      if (geoWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      }
    };
  }, []);

  const handleCreateTrackerRoom = async () => {
    try {
      setTrackerStatus(null);
      const resp = await fetch('/api/tracker/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName: userName.trim() || 'TRAVIS Command' }),
      });
      const data = (await resp.json()) as {
        roomId: string;
        inviteToken: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Failed to create room');
      setRoomId(data.roomId);
      setInviteToken(data.inviteToken);
      setPairedDevices([]);
      setTrackerStatus(
        `Room ${data.roomId} active. Copy the invite link for family/devices with explicit opt-in permission.`
      );
    } catch (err) {
      setTrackerStatus(err instanceof Error ? err.message : 'Unable to create Stark Tracker room.');
    }
  };

  const handleCopyInviteLink = async () => {
    if (!roomId || !inviteToken) return;
    const inviteUrl = `${window.location.origin}/?tab=recon&pair=${encodeURIComponent(
      roomId
    )}&token=${encodeURIComponent(inviteToken)}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      setTrackerStatus(`Invite URL: ${inviteUrl}`);
    }
  };

  const handleStartLiveGpsShare = () => {
    if (!roomId.trim() || !inviteToken.trim()) {
      setTrackerStatus('Create or paste a Pairing Room ID & Token first.');
      return;
    }
    if (!optInConsent) {
      setTrackerStatus('Check the explicit opt-in consent box before broadcasting GPS coordinates.');
      return;
    }
    if (!('geolocation' in navigator)) {
      setTrackerStatus('Browser Geolocation API is unavailable on this device.');
      return;
    }

    setTrackerStatus('Acquiring GPS lock...');
    setSharingLive(true);

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude, accuracy, speed, heading, altitude } = pos.coords;
        try {
          await fetch(`/api/tracker/rooms/${encodeURIComponent(roomId.trim())}/location`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: inviteToken.trim(),
              deviceId,
              deviceName: deviceName.trim() || 'Paired Device',
              lat: latitude,
              lng: longitude,
              accuracy,
              speed,
              heading,
              altitude,
            }),
          });
          setTrackerStatus(`Broadcasting GPS (${latitude.toFixed(5)}, ${longitude.toFixed(5)} · ±${Math.round(accuracy)}m)`);
        } catch {
          setTrackerStatus('Network error uploading GPS update.');
        }
      },
      (err) => {
        setSharingLive(false);
        setTrackerStatus(`GPS permission denied or unavailable: ${err.message}`);
      },
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 12000 }
    );
    geoWatchIdRef.current = watchId;
  };

  const handleStopAndRevokeGps = async () => {
    if (geoWatchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    }
    setSharingLive(false);
    if (roomId.trim() && inviteToken.trim()) {
      try {
        await fetch(
          `/api/tracker/rooms/${encodeURIComponent(roomId.trim())}/devices/${encodeURIComponent(
            deviceId
          )}?token=${encodeURIComponent(inviteToken.trim())}`,
          { method: 'DELETE' }
        );
      } catch {
        // Ignore cleanup failure
      }
    }
    setTrackerStatus('GPS sharing stopped & device coordinates revoked from room.');
  };

  const focusCoordinate = (lat: number, lng: number, targetZoom = 11) => {
    setCenter({ lat, lng });
    setZoom(targetZoom);
    map?.panTo({ lat, lng });
    map?.setZoom(targetZoom);
    void sampleElevationAt(lat, lng);
  };

  const apiBlocked = !hasMapsKey || apiStatus === APILoadingStatus.AUTH_FAILURE || apiStatus === APILoadingStatus.FAILED;

  return (
    <div className="mx-auto max-w-6xl px-6 py-6 space-y-5">
      {/* Header & Quick Search */}
      <div className="flex flex-col gap-4 border-b border-[var(--j-border)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
              Satellite Recon · Stark Tracker · Live Radar
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              High-resolution satellite imagery, ground elevation, Places search, opt-in family GPS rooms, and live ISS / Starlink / OpenSky / AIS feeds.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenHudScan}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer shrink-0"
          >
            <Camera className="w-3.5 h-3.5 text-[var(--j-accent)]" />
            Local Face & Object HUD Scan
          </button>
        </div>

        {/* Search & Map Type Controls */}
        <div className="flex flex-col lg:flex-row gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lastPlaceKeyRef.current = null;
              void executeReconSearch(searchInput);
            }}
            className="flex-1 flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder='Search "Dar es Salaam port", "hospitals within 5 km", or "-6.82, 39.29"...'
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--j-accent)]"
              />
            </div>
            <button
              type="submit"
              disabled={searchLoading || !searchInput.trim()}
              className="rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {searchLoading ? 'Scanning...' : 'Recon Search'}
            </button>
          </form>

          <div className="flex items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-1 shrink-0">
            {(
              [
                { id: 'hybrid', label: 'Hybrid Sat' },
                { id: 'satellite', label: 'Pure Sat' },
                { id: 'terrain', label: 'Terrain' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMapTypeId(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  mapTypeId === opt.id
                    ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Presets & Live Telemetry Readout */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: 'Dar es Salaam Port', q: 'Dar es Salaam port' },
              { label: 'Hospitals within 5 km', q: 'hospitals within 5 km' },
              { label: 'Mount Kilimanjaro', q: 'Mount Kilimanjaro' },
              { label: 'Baltic Maritime Lane', q: '59.85, 23.85' },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setSearchInput(p.q);
                  lastPlaceKeyRef.current = null;
                  void executeReconSearch(p.q);
                }}
                className="rounded-md border border-[var(--j-border)] bg-[var(--j-surface)] px-2.5 py-1 text-xs text-slate-300 hover:border-[var(--j-accent-border)] hover:text-white cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300 tabular-nums">
            <span className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-[var(--j-accent)]" />
              {center.lat.toFixed(5)}, {center.lng.toFixed(5)}
            </span>
            <span className="flex items-center gap-1.5">
              <Mountain className="w-3.5 h-3.5 text-[var(--j-accent)]" />
              Elev:{' '}
              {elevationLoading
                ? '...'
                : elevationMeters !== null
                ? `${elevationMeters.toFixed(1)} m`
                : '—'}
            </span>
            <span>Zoom {zoom}</span>
          </div>
        </div>

        {searchError && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200 flex items-center justify-between">
            <span>{searchError}</span>
            <button type="button" onClick={() => setSearchError(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Satellite Map Viewport */}
      <div className="relative rounded-xl border border-[var(--j-border)] bg-[var(--j-input)] overflow-hidden">
        {!isOnline || offlineMode ? (
          <div className="flex h-[460px] flex-col items-center justify-center p-6 text-center space-y-2">
            <Layers className="w-8 h-8 text-slate-500" />
            <div className="text-sm font-semibold text-slate-200">
              Satellite Recon requires an active network connection
            </div>
            <p className="text-xs text-slate-400 max-w-md">
              High-resolution satellite tiles, Google Places, and live ISS/OpenSky/AIS telemetry cannot load while Offline Mode is enabled.
            </p>
          </div>
        ) : apiBlocked ? (
          <div className="flex h-[460px] flex-col items-center justify-center p-6 text-center space-y-2">
            <Compass className="w-8 h-8 text-amber-400" />
            <div className="text-sm font-semibold text-slate-200">
              Google Maps Satellite Engine Unavailable
            </div>
            <p className="text-xs text-slate-400 max-w-md">
              {!hasMapsKey
                ? 'VITE_GOOGLE_MAPS_API_KEY is not configured in the environment.'
                : 'Google Maps authorization or quota limit prevented loading the satellite canvas.'}
            </p>
          </div>
        ) : (
          <div className="h-[460px] lg:h-[540px] w-full">
            {!isApiLoaded && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 text-xs text-slate-300">
                Initializing orbital satellite canvas...
              </div>
            )}
            <GoogleMap
              style={{ width: '100%', height: '100%' }}
              mapId="DEMO_MAP_ID"
              mapTypeId={mapTypeId}
              center={center}
              zoom={zoom}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onCameraChanged={(ev) => {
                setCenter(ev.detail.center);
                setZoom(Math.round(ev.detail.zoom));
              }}
              onClick={(ev) => {
                const ll = ev.detail.latLng;
                if (ll) {
                  setCenter({ lat: ll.lat, lng: ll.lng });
                  void sampleElevationAt(ll.lat, ll.lng);
                }
              }}
            >
              {/* Places / Landmark Search Pins */}
              {placePins.map((p) => (
                <ReconMarkerWithRef
                  key={p.id}
                  position={{ lat: p.lat, lng: p.lng }}
                  title={p.name}
                  zIndex={120}
                  onSelect={(marker) =>
                    setSelectedInfo({
                      id: p.id,
                      title: p.name,
                      subtitle: p.address,
                      lat: p.lat,
                      lng: p.lng,
                      extra: [
                        p.distanceKm !== undefined ? `${p.distanceKm.toFixed(2)} km away` : null,
                        p.rating !== undefined ? `Rating ${p.rating}/5` : null,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                      googleMapsURI: p.googleMapsURI,
                      marker,
                    })
                  }
                >
                  <Pin background="#38BDF8" borderColor="#0284C7" glyphColor="#06101B" />
                </ReconMarkerWithRef>
              ))}

              {/* Stark Tracker Paired Devices */}
              {pairedDevices.map((dev) => (
                <ReconMarkerWithRef
                  key={dev.deviceId}
                  position={{ lat: dev.lat, lng: dev.lng }}
                  title={dev.deviceName}
                  zIndex={240}
                  onSelect={(marker) =>
                    setSelectedInfo({
                      id: dev.deviceId,
                      title: `${dev.deviceName} (Stark Tracker)`,
                      subtitle: `${dev.lat.toFixed(5)}, ${dev.lng.toFixed(5)}`,
                      lat: dev.lat,
                      lng: dev.lng,
                      extra: `Accuracy ±${Math.round(dev.accuracy ?? 0)}m · Updated ${new Date(
                        dev.updatedAt
                      ).toLocaleTimeString()}`,
                      marker,
                    })
                  }
                >
                  <div className="flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-500 px-2 py-1 text-[11px] font-bold text-slate-950 shadow-lg">
                    <Navigation className="w-3 h-3" />
                    <span>{dev.deviceName}</span>
                  </div>
                </ReconMarkerWithRef>
              ))}

              {/* Public Telemetry Radar Targets (ISS, Starlink, OpenSky, AIS) */}
              {radarTargets.map((target) => (
                <ReconMarkerWithRef
                  key={target.id}
                  position={{ lat: target.lat, lng: target.lng }}
                  title={`${target.name} · ${target.subtitle}`}
                  zIndex={target.kind === 'iss' ? 230 : 180}
                  onSelect={(marker) =>
                    setSelectedInfo({
                      id: target.id,
                      title: target.name,
                      subtitle: target.subtitle,
                      lat: target.lat,
                      lng: target.lng,
                      extra: `Source: ${target.source}`,
                      marker,
                    })
                  }
                >
                  <div
                    className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono font-semibold shadow-md border ${
                      target.kind === 'iss'
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : target.kind === 'starlink'
                        ? 'bg-violet-500 text-white border-violet-200'
                        : target.kind === 'flight'
                        ? 'bg-sky-400 text-slate-950 border-sky-100'
                        : 'bg-teal-400 text-slate-950 border-teal-100'
                    }`}
                  >
                    {target.kind === 'iss' || target.kind === 'starlink' ? (
                      <Satellite className="w-3 h-3" />
                    ) : target.kind === 'flight' ? (
                      <Plane className="w-3 h-3" />
                    ) : (
                      <Ship className="w-3 h-3" />
                    )}
                    <span className="max-w-[85px] truncate">{target.name}</span>
                  </div>
                </ReconMarkerWithRef>
              ))}

              {selectedInfo && (
                <InfoWindow
                  anchor={selectedInfo.marker}
                  pixelOffset={[0, -6]}
                  onCloseClick={() => setSelectedInfo(null)}
                >
                  <div className="min-w-[200px] max-w-[260px] text-slate-900 space-y-1 p-0.5">
                    <div className="font-semibold text-sm">{selectedInfo.title}</div>
                    <div className="text-xs text-slate-600">{selectedInfo.subtitle}</div>
                    {selectedInfo.extra && (
                      <div className="text-xs font-medium text-sky-700">{selectedInfo.extra}</div>
                    )}
                    <div className="text-[11px] font-mono text-slate-500">
                      {selectedInfo.lat.toFixed(5)}, {selectedInfo.lng.toFixed(5)}
                    </div>
                    {selectedInfo.googleMapsURI && (
                      <a
                        href={selectedInfo.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline pt-1"
                      >
                        Open in Google Maps
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        )}
      </div>

      {/* Places Results Strip (when present) */}
      {placePins.length > 0 && (
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Recon Landmarks & Places ({placePins.length})</span>
            <button
              type="button"
              onClick={() => setPlacePins([])}
              className="text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Clear Pins
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {placePins.map((pin) => (
              <button
                key={pin.id}
                type="button"
                onClick={() => focusCoordinate(pin.lat, pin.lng, 16)}
                className="text-left rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-3 hover:border-[var(--j-accent-border)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[var(--j-accent)] shrink-0" />
                  <span className="truncate">{pin.name}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400 truncate">{pin.address}</div>
                <div className="mt-1 text-[11px] font-mono text-[var(--j-accent-text)]">
                  {pin.distanceKm !== undefined ? `${pin.distanceKm.toFixed(2)} km` : ''}
                  {pin.rating !== undefined ? ` · ★ ${pin.rating}` : ''}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lower Dual Tactical Panels: Public Radar + Stark Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Public Satellite, Flight & Ship Radar */}
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Public Satellite, Flight & Ship Radar
              </h2>
              <p className="text-xs text-slate-400">
                Live telemetry from WhereTheISS, CelesTrak SGP4 (Starlink), OpenSky Network, &amp; Digitraffic Open AIS.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshRadarLayers()}
              disabled={radarLoading}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${radarLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowSatellites((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                showSatellites
                  ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                  : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300'
              }`}
            >
              <Satellite className="w-3.5 h-3.5" />
              ISS &amp; Starlink
            </button>

            <button
              type="button"
              onClick={() => setShowFlights((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                showFlights
                  ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                  : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300'
              }`}
            >
              <Plane className="w-3.5 h-3.5" />
              Flights (OpenSky)
            </button>

            <button
              type="button"
              onClick={() => setShowShips((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                showShips
                  ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]'
                  : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300'
              }`}
            >
              <Ship className="w-3.5 h-3.5" />
              Ships (Open AIS)
            </button>
          </div>

          {radarNote && (
            <div className="rounded-lg border border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-3 py-2 text-xs text-slate-200">
              {radarNote}
            </div>
          )}

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {radarTargets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--j-border)] bg-[var(--j-input)] p-4 text-xs text-slate-400 text-center">
                Toggle ISS &amp; Starlink, Flights, or Ships above to plot real-time public telemetry on the satellite map.
              </div>
            ) : (
              radarTargets.slice(0, 24).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    focusCoordinate(
                      t.lat,
                      t.lng,
                      t.kind === 'iss' || t.kind === 'starlink' ? 4 : 11
                    )
                  }
                  className="w-full text-left rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 flex items-center justify-between gap-3 hover:border-[var(--j-accent-border)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {t.name}{' '}
                      <span className="font-normal text-[11px] text-slate-400">
                        · {t.source}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{t.subtitle}</div>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--j-accent-text)] shrink-0">
                    {t.lat.toFixed(2)}, {t.lng.toFixed(2)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* 2. Stark Tracker — Opt-In Family & Device Locator */}
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--j-accent)]" />
                Stark Tracker · Opt-In Device Locator
              </h2>
              <p className="text-xs text-slate-400">
                Pair phones, laptops, or family devices with explicit invite consent and revocable live GPS sharing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCreateTrackerRoom()}
              className="rounded-lg bg-[var(--j-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] cursor-pointer shrink-0"
            >
              Create Room
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Room ID</label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="e.g. ST-4F9A12"
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1.5 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Invite Token</label>
              <input
                type="text"
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                placeholder="Paste invite token"
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1.5 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">My Device Label</label>
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1.5 text-xs text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-start gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={optInConsent}
              onChange={(e) => setOptInConsent(e.target.checked)}
              className="mt-0.5 accent-[var(--j-accent)]"
            />
            <span>
              I explicitly consent to share this device&apos;s live GPS coordinates with authorized members in this Stark Tracker room (revocable anytime).
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {roomId && inviteToken && (
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
              >
                {copiedInvite ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Invite Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Invite Link
                  </>
                )}
              </button>
            )}

            {!sharingLive ? (
              <button
                type="button"
                onClick={handleStartLiveGpsShare}
                disabled={!roomId || !inviteToken}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Share My Live GPS
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStopAndRevokeGps()}
                className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Stop &amp; Revoke GPS
              </button>
            )}
          </div>

          {trackerStatus && (
            <div className="text-xs text-[var(--j-accent-text)]">{trackerStatus}</div>
          )}

          {pairedDevices.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Paired Active Devices ({pairedDevices.length})
              </div>
              {pairedDevices.map((d) => (
                <button
                  key={d.deviceId}
                  type="button"
                  onClick={() => focusCoordinate(d.lat, d.lng, 16)}
                  className="w-full text-left rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 flex items-center justify-between gap-2 hover:bg-emerald-500/15 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-emerald-200">{d.deviceName}</div>
                    <div className="text-[11px] text-emerald-300/80">
                      ±{Math.round(d.accuracy ?? 0)}m · {new Date(d.updatedAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-200">
                    {d.lat.toFixed(4)}, {d.lng.toFixed(4)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SatelliteReconPanel: React.FC<SatelliteReconPanelProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
  const hasMapsKey = Boolean(apiKey && apiKey !== 'undefined');

  if (!hasMapsKey) {
    return <SatelliteReconInner {...props} hasMapsKey={false} />;
  }

  return (
    <APIProvider apiKey={apiKey} libraries={['places', 'marker', 'elevation']}>
      <SatelliteReconInner {...props} hasMapsKey={true} />
    </APIProvider>
  );
};

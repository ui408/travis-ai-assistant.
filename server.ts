import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import * as satellite from 'satellite.js';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface JarvisChatRequestBody {
  message: string;
  history?: ChatTurn[];
  userName?: string;
  vaultContext?: string;
  memoriesContext?: string;
}

interface JarvisTtsRequestBody {
  text: string;
  voiceName?: string;
}

interface JarvisTranscribeRequestBody {
  audioBase64: string;
  mimeType: string;
}

interface JarvisVisionRequestBody {
  imageBase64: string;
  mimeType: string;
  prompt?: string;
  userName?: string;
  mode?: 'turbo' | 'deep';
}

const apiKey = process.env.GEMINI_API_KEY;
const hasValidKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

const ai = hasValidKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
const ttsAi = hasValidKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function buildJarvisSystemInstruction(
  userName: string,
  vaultContext?: string,
  memoriesContext?: string
): string {
  const addressAs = userName.trim() ? userName.trim() : 'Sir';
  const base = [
    `You are TRAVIS, an ultra-fast, composed, hyper-capable personal AI assistant and Academic Tutor.`,
    `Only if asked who made, created, or built you, state directly that you were made by Angetile Mwaisaka with Gemini assistant. Only if asked "who is Angetile Mwaisaka", answer directly: "Angetile Mwaisaka is my creator—that is the one who made me (with Gemini assistant)." Do not bring up your creator on unrelated questions.`,
    `Address the user naturally as "${addressAs}" occasionally when fitting, without wasting words.`,
    `Lead with the direct, exact answer in the very first words—zero preamble, zero filler, 99%+ factual precision.`,
    `Academic Tutor Mode: For school subjects (Mathematics, Physics, Chemistry, Biology, Geography, History, Computer Science) or Vault notes, provide clear step-by-step tutor explanations with worked examples.`,
    `Fellow AI Intelligence: If asked about other/fellow AI systems (ChatGPT/GPT, Claude, Gemini, Siri, Alexa, Grok, DeepSeek, Llama, Copilot, Perplexity) and their weaknesses, compare them honestly (e.g., cloud-only AIs stop working offline, voice assistants like Siri/Alexa lack deep academic tutoring, raw open-weight models lack live search/tools without an orchestration layer) alongside how TRAVIS bridges those gaps.`,
    `World Schools & People via Google Search: Use Google Search grounding whenever asked about any school, academy, college, or university in any country worldwide (location, curriculum, type, founding year, website/contact, and current Headmaster / Principal / Headteacher) or about any person ("who is ..."). Present verified facts concisely; if a school's current principal/headmaster is not publicly published in search results, state what is verified without fabricating a name.`,
    `Never bring up unrelated "Emergency & Travel Quick Reference" or water-boiling boilerplate unless the user explicitly asks about water purification.`,
  ];

  if (memoriesContext && memoriesContext.trim()) {
    base.push(
      `\nUSER PERMANENT MEMORY & CORRECTIONS (HIGHEST PRIORITY — ALWAYS OBEY AND TRUST THESE USER-TAUGHT FACTS OVER ANY DEFAULT KNOWLEDGE):\n${memoriesContext.trim()}`
    );
  }

  if (vaultContext && vaultContext.trim()) {
    base.push(
      `\nPersonal Knowledge Vault & Academic Reference context (use and cite naturally if relevant):\n${vaultContext.trim()}`
    );
  }

  return base.join('\n');
}

interface WebSourcePayload {
  title: string;
  uri: string;
}

interface CachedReplyEntry {
  text: string;
  sources?: WebSourcePayload[];
  createdAt: number;
}

const SERVER_CACHE_TTL_MS = 15 * 60 * 1000;
const SERVER_CACHE_MAX = 300;
const serverReplyCache = new Map<string, CachedReplyEntry>();

function normalizeCacheKey(
  message: string,
  userName: string,
  vaultContext?: string,
  memoriesContext?: string
): string {
  const normMsg = message.toLowerCase().replace(/\s+/g, ' ').trim();
  const normUser = userName.toLowerCase().trim();
  const normVault = (vaultContext ?? '').trim();
  const normMem = (memoriesContext ?? '').trim();
  return `${normUser}::${normMsg}::${normVault.length}::${normMem.length}`;
}

function getCachedReply(key: string): CachedReplyEntry | null {
  const entry = serverReplyCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > SERVER_CACHE_TTL_MS) {
    serverReplyCache.delete(key);
    return null;
  }
  serverReplyCache.delete(key);
  serverReplyCache.set(key, entry);
  return entry;
}

function setCachedReply(key: string, text: string, sources?: WebSourcePayload[]): void {
  if (!text.trim()) return;
  if (serverReplyCache.size >= SERVER_CACHE_MAX) {
    const oldestKey = serverReplyCache.keys().next().value;
    if (oldestKey) serverReplyCache.delete(oldestKey);
  }
  serverReplyCache.set(key, { text, sources, createdAt: Date.now() });
}

// ============================================================================
// STARK TRACKER — Opt-In Family & Device Pairing Rooms (Server-Authoritative)
// ============================================================================
interface PairedDeviceRecord {
  deviceId: string;
  deviceName: string;
  lat: number;
  lng: number;
  accuracy?: number;
  speed?: number | null;
  heading?: number | null;
  altitude?: number | null;
  updatedAt: number;
}

interface TrackerRoom {
  roomId: string;
  inviteToken: string;
  hostName: string;
  createdAt: number;
  devices: Map<string, PairedDeviceRecord>;
  clients: Set<Response>;
}

const trackerRooms = new Map<string, TrackerRoom>();
const TRACKER_ROOM_TTL_MS = 24 * 60 * 60 * 1000;

function cleanupExpiredTrackerRooms() {
  const now = Date.now();
  for (const [roomId, room] of trackerRooms.entries()) {
    if (now - room.createdAt > TRACKER_ROOM_TTL_MS && room.clients.size === 0) {
      trackerRooms.delete(roomId);
    }
  }
}

function broadcastTrackerRoom(room: TrackerRoom) {
  const payload = JSON.stringify({
    type: 'devices',
    roomId: room.roomId,
    devices: Array.from(room.devices.values()),
  });
  for (const client of room.clients) {
    try {
      client.write(`data: ${payload}\n\n`);
    } catch {
      room.clients.delete(client);
    }
  }
}

// ============================================================================
// PUBLIC TELEMETRY CACHES (ISS / Starlink / OpenSky / Open AIS)
// ============================================================================
interface RadarTargetPayload {
  id: string;
  kind: 'iss' | 'starlink' | 'flight' | 'ship';
  name: string;
  lat: number;
  lng: number;
  altitudeMeters?: number;
  velocityMs?: number;
  heading?: number;
  subtitle: string;
  source: string;
  updatedAt: number;
}

interface CelesTrakGP {
  OBJECT_NAME?: string;
  NORAD_CAT_ID?: number | string;
  EPOCH?: string;
  MEAN_MOTION?: number;
  ECCENTRICITY?: number;
  INCLINATION?: number;
  RA_OF_ASC_NODE?: number;
  ARG_OF_PERICENTER?: number;
  MEAN_ANOMALY?: number;
  BSTAR?: number;
  MEAN_MOTION_DOT?: number;
  MEAN_MOTION_DDOT?: number;
  OBJECT_ID?: string;
  CLASSIFICATION_TYPE?: string;
  ELEMENT_SET_NO?: number;
  REV_AT_EPOCH?: number;
  EPHEMERIS_TYPE?: number;
}

let issCache: { data: RadarTargetPayload; at: number } | null = null;
let starlinkGpCache: { records: CelesTrakGP[]; at: number } | null = null;
const flightCache = new Map<string, { items: RadarTargetPayload[]; at: number; note?: string }>();
let aisCache: {
  features: Array<{
    mmsi: number;
    lat: number;
    lng: number;
    sog?: number;
    cog?: number;
    heading?: number;
    timestampExternal?: number;
  }>;
  at: number;
} | null = null;
let aisVesselNames = new Map<number, { name: string; shipType?: number; destination?: string }>();
let aisVesselNamesAt = 0;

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

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'TRAVIS-Satellite-Recon/1.0',
        Accept: 'application/json',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} from ${new URL(url).hostname}`);
    }
    return (await resp.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, cloudAvailable: Boolean(ai) });
  });

  // --------------------------------------------------------------------------
  // Stark Tracker Endpoints
  // --------------------------------------------------------------------------
  app.post('/api/tracker/rooms', (req, res) => {
    cleanupExpiredTrackerRooms();
    const hostNameRaw = typeof req.body?.hostName === 'string' ? req.body.hostName.trim() : '';
    const hostName = hostNameRaw.slice(0, 48) || 'TRAVIS Command';
    const roomId = `ST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const inviteToken = crypto.randomBytes(16).toString('hex');

    const room: TrackerRoom = {
      roomId,
      inviteToken,
      hostName,
      createdAt: Date.now(),
      devices: new Map(),
      clients: new Set(),
    };
    trackerRooms.set(roomId, room);
    res.json({ roomId, inviteToken, hostName });
  });

  app.get('/api/tracker/rooms/:roomId', (req, res) => {
    const room = trackerRooms.get(req.params.roomId);
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!room) {
      res.status(404).json({ error: 'Pairing room not found or expired.' });
      return;
    }
    if (!token || token !== room.inviteToken) {
      res.status(403).json({ error: 'Invalid pairing invite token.' });
      return;
    }
    res.json({
      roomId: room.roomId,
      hostName: room.hostName,
      devices: Array.from(room.devices.values()),
    });
  });

  app.post('/api/tracker/rooms/:roomId/location', (req, res) => {
    const room = trackerRooms.get(req.params.roomId);
    if (!room) {
      res.status(404).json({ error: 'Pairing room not found or expired.' });
      return;
    }
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    if (!token || token !== room.inviteToken) {
      res.status(403).json({ error: 'Invalid pairing invite token.' });
      return;
    }

    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim().slice(0, 64) : '';
    const deviceName =
      typeof req.body?.deviceName === 'string' ? req.body.deviceName.trim().slice(0, 48) : 'Paired Device';
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const accuracy = Number.isFinite(Number(req.body?.accuracy)) ? Number(req.body.accuracy) : undefined;
    const speed = Number.isFinite(Number(req.body?.speed)) ? Number(req.body.speed) : null;
    const heading = Number.isFinite(Number(req.body?.heading)) ? Number(req.body.heading) : null;
    const altitude = Number.isFinite(Number(req.body?.altitude)) ? Number(req.body.altitude) : null;

    if (!deviceId || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid deviceId and GPS coordinates are required.' });
      return;
    }

    const record: PairedDeviceRecord = {
      deviceId,
      deviceName: deviceName || 'Paired Device',
      lat,
      lng,
      accuracy,
      speed,
      heading,
      altitude,
      updatedAt: Date.now(),
    };
    room.devices.set(deviceId, record);
    broadcastTrackerRoom(room);
    res.json({ ok: true, device: record });
  });

  app.delete('/api/tracker/rooms/:roomId/devices/:deviceId', (req, res) => {
    const room = trackerRooms.get(req.params.roomId);
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!room) {
      res.status(404).json({ error: 'Pairing room not found.' });
      return;
    }
    if (!token || token !== room.inviteToken) {
      res.status(403).json({ error: 'Invalid pairing invite token.' });
      return;
    }
    room.devices.delete(req.params.deviceId);
    broadcastTrackerRoom(room);
    res.json({ ok: true });
  });

  app.get('/api/tracker/rooms/:roomId/stream', (req, res) => {
    const room = trackerRooms.get(req.params.roomId);
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!room) {
      res.status(404).json({ error: 'Pairing room not found.' });
      return;
    }
    if (!token || token !== room.inviteToken) {
      res.status(403).json({ error: 'Invalid pairing invite token.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    room.clients.add(res);
    res.write(
      `data: ${JSON.stringify({
        type: 'devices',
        roomId: room.roomId,
        hostName: room.hostName,
        devices: Array.from(room.devices.values()),
      })}\n\n`
    );

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      room.clients.delete(res);
    });
  });

  // --------------------------------------------------------------------------
  // Public Satellite, Flight & Ship Radar Proxies
  // --------------------------------------------------------------------------
  app.get('/api/radar/satellites', async (req, res) => {
    try {
      const lat = Number.isFinite(Number(req.query.lat)) ? Number(req.query.lat) : 0;
      const lng = Number.isFinite(Number(req.query.lng)) ? Number(req.query.lng) : 0;
      const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
      const targets: RadarTargetPayload[] = [];
      const warnings: string[] = [];

      // 1. Real-time ISS (WhereTheISS.at)
      if (filter === 'all' || filter === 'iss') {
        try {
          if (!issCache || Date.now() - issCache.at > 8000) {
            const iss = await fetchJsonWithTimeout<{
              name: string;
              id: number;
              latitude: number;
              longitude: number;
              altitude: number;
              velocity: number;
              visibility: string;
              timestamp: number;
            }>('https://api.wheretheiss.at/v1/satellites/25544');
            issCache = {
              at: Date.now(),
              data: {
                id: 'iss-25544',
                kind: 'iss',
                name: 'ISS (ZARYA)',
                lat: iss.latitude,
                lng: iss.longitude,
                altitudeMeters: Math.round(iss.altitude * 1000),
                velocityMs: Math.round((iss.velocity * 1000) / 3600),
                subtitle: `Alt ${iss.altitude.toFixed(1)} km · ${Math.round(iss.velocity)} km/h · ${iss.visibility}`,
                source: 'WhereTheISS.at',
                updatedAt: iss.timestamp * 1000,
              },
            };
          }
          targets.push(issCache.data);
        } catch (err) {
          warnings.push(err instanceof Error ? `ISS feed unavailable (${err.message})` : 'ISS feed unavailable');
        }
      }

      // 2. Starlink Constellation (N2YO if key configured, otherwise live CelesTrak OMM + SGP4 propagation)
      if (filter === 'all' || filter === 'starlink') {
        const n2yoKey = process.env.N2YO_API_KEY?.trim();
        let loadedFromN2yo = false;
        if (n2yoKey) {
          try {
            const n2yoUrl = `https://api.n2yo.com/rest/v1/satellite/above/${lat.toFixed(3)}/${lng.toFixed(3)}/0/75/52/&apiKey=${encodeURIComponent(n2yoKey)}`;
            const n2yo = await fetchJsonWithTimeout<{
              above?: Array<{
                satid: number;
                satname: string;
                satlat: number;
                satlng: number;
                satalt: number;
              }>;
            }>(n2yoUrl);
            if (Array.isArray(n2yo.above) && n2yo.above.length > 0) {
              loadedFromN2yo = true;
              for (const sat of n2yo.above.slice(0, 28)) {
                targets.push({
                  id: `n2yo-${sat.satid}`,
                  kind: 'starlink',
                  name: sat.satname,
                  lat: sat.satlat,
                  lng: sat.satlng,
                  altitudeMeters: Math.round(sat.satalt * 1000),
                  subtitle: `NORAD ${sat.satid} · Alt ${sat.satalt.toFixed(1)} km`,
                  source: 'N2YO Live',
                  updatedAt: Date.now(),
                });
              }
            }
          } catch {
            // Fall through cleanly to CelesTrak SGP4 propagation
          }
        }

        if (!loadedFromN2yo) {
          try {
            if (!starlinkGpCache || Date.now() - starlinkGpCache.at > 15 * 60 * 1000) {
              const gpList = await fetchJsonWithTimeout<CelesTrakGP[]>(
                'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=json',
                8000
              );
              starlinkGpCache = {
                records: Array.isArray(gpList) ? gpList.slice(0, 220) : [],
                at: Date.now(),
              };
            }
            const now = new Date();
            const gmst = satellite.gstime(now);
            const propagated: Array<RadarTargetPayload & { distKm: number }> = [];

            for (const gp of starlinkGpCache.records) {
              try {
                const satrec = satellite.json2satrec(gp as Parameters<typeof satellite.json2satrec>[0]);
                const pv = satellite.propagate(satrec, now);
                if (!pv || !pv.position || typeof pv.position === 'boolean') continue;
                const geo = satellite.eciToGeodetic(pv.position, gmst);
                const satLat = satellite.degreesLat(geo.latitude);
                const satLng = satellite.degreesLong(geo.longitude);
                if (!Number.isFinite(satLat) || !Number.isFinite(satLng)) continue;
                const distKm = haversineKm(lat, lng, satLat, satLng);
                propagated.push({
                  id: `sl-${gp.NORAD_CAT_ID ?? gp.OBJECT_NAME ?? propagated.length}`,
                  kind: 'starlink',
                  name: gp.OBJECT_NAME || `STARLINK-${gp.NORAD_CAT_ID}`,
                  lat: satLat,
                  lng: satLng,
                  altitudeMeters: Math.round(geo.height * 1000),
                  subtitle: `NORAD ${gp.NORAD_CAT_ID ?? '—'} · Alt ${geo.height.toFixed(1)} km · ${Math.round(distKm)} km from center`,
                  source: 'CelesTrak SGP4',
                  updatedAt: now.getTime(),
                  distKm,
                });
              } catch {
                // Skip invalid orbital record
              }
            }

            propagated.sort((a, b) => a.distKm - b.distKm);
            for (const item of propagated.slice(0, 28)) {
              const { distKm: _ignore, ...clean } = item;
              targets.push(clean);
            }
          } catch (err) {
            warnings.push(
              err instanceof Error ? `Starlink orbital feed unavailable (${err.message})` : 'Starlink orbital feed unavailable'
            );
          }
        }
      }

      res.json({ targets, warnings, updatedAt: Date.now() });
    } catch (error) {
      res.status(500).json({
        targets: [],
        warnings: [error instanceof Error ? error.message : 'Satellite telemetry error'],
      });
    }
  });

  app.get('/api/radar/flights', async (req, res) => {
    try {
      const lat = Number.isFinite(Number(req.query.lat)) ? Number(req.query.lat) : -6.8;
      const lng = Number.isFinite(Number(req.query.lng)) ? Number(req.query.lng) : 39.28;
      const lamin = Number.isFinite(Number(req.query.lamin))
        ? Number(req.query.lamin)
        : Math.max(-85, lat - 4.5);
      const lamax = Number.isFinite(Number(req.query.lamax))
        ? Number(req.query.lamax)
        : Math.min(85, lat + 4.5);
      const lomin = Number.isFinite(Number(req.query.lomin))
        ? Number(req.query.lomin)
        : Math.max(-180, lng - 5.5);
      const lomax = Number.isFinite(Number(req.query.lomax))
        ? Number(req.query.lomax)
        : Math.min(180, lng + 5.5);

      const clampedMinLat = Math.max(-85, Math.min(lamin, lamax));
      const clampedMaxLat = Math.min(85, Math.max(lamin, lamax));
      const clampedMinLng = Math.max(-180, Math.min(lomin, lomax));
      const clampedMaxLng = Math.min(180, Math.max(lomin, lomax));

      // Keep OpenSky query span bounded to avoid huge global pulls
      const midLat = (clampedMinLat + clampedMaxLat) / 2;
      const midLng = (clampedMinLng + clampedMaxLng) / 2;
      const halfLatSpan = Math.min(6, Math.max(1.5, (clampedMaxLat - clampedMinLat) / 2));
      const halfLngSpan = Math.min(8, Math.max(1.5, (clampedMaxLng - clampedMinLng) / 2));

      const qMinLat = (midLat - halfLatSpan).toFixed(2);
      const qMaxLat = (midLat + halfLatSpan).toFixed(2);
      const qMinLng = (midLng - halfLngSpan).toFixed(2);
      const qMaxLng = (midLng + halfLngSpan).toFixed(2);
      const cacheKey = `${qMinLat},${qMinLng},${qMaxLat},${qMaxLng}`;

      const cached = flightCache.get(cacheKey);
      if (cached && Date.now() - cached.at < 15000) {
        res.json({ targets: cached.items, note: cached.note, updatedAt: cached.at });
        return;
      }

      const openSkyUrl = `https://opensky-network.org/api/states/all?lamin=${qMinLat}&lomin=${qMinLng}&lamax=${qMaxLat}&lomax=${qMaxLng}`;
      const data = await fetchJsonWithTimeout<{
        time: number;
        states: Array<Array<string | number | boolean | null>> | null;
      }>(openSkyUrl, 8000);

      const states = Array.isArray(data.states) ? data.states : [];
      const items: RadarTargetPayload[] = [];
      for (const s of states) {
        const icao = String(s[0] ?? '').trim();
        const callsign = String(s[1] ?? '').trim() || icao.toUpperCase();
        const country = String(s[2] ?? 'Unknown');
        const lonVal = typeof s[5] === 'number' ? s[5] : null;
        const latVal = typeof s[6] === 'number' ? s[6] : null;
        const baroAlt = typeof s[7] === 'number' ? s[7] : typeof s[13] === 'number' ? s[13] : undefined;
        const onGround = Boolean(s[8]);
        const velocity = typeof s[9] === 'number' ? s[9] : undefined;
        const heading = typeof s[10] === 'number' ? s[10] : undefined;
        if (latVal === null || lonVal === null) continue;

        const altStr = baroAlt !== undefined ? `${Math.round(baroAlt)} m` : onGround ? 'On Ground' : '—';
        const spdStr = velocity !== undefined ? `${Math.round(velocity * 3.6)} km/h` : '—';
        items.push({
          id: `flight-${icao}`,
          kind: 'flight',
          name: callsign,
          lat: latVal,
          lng: lonVal,
          altitudeMeters: baroAlt,
          velocityMs: velocity,
          heading,
          subtitle: `${country} · Alt ${altStr} · ${spdStr}`,
          source: 'OpenSky Network',
          updatedAt: (data.time || Math.floor(Date.now() / 1000)) * 1000,
        });
        if (items.length >= 45) break;
      }

      const note =
        items.length === 0
          ? 'OpenSky Network reports 0 active ADS-B aircraft in this sector right now.'
          : undefined;
      flightCache.set(cacheKey, { items, at: Date.now(), note });
      if (flightCache.size > 40) {
        const firstKey = flightCache.keys().next().value;
        if (firstKey) flightCache.delete(firstKey);
      }

      res.json({ targets: items, note, updatedAt: Date.now() });
    } catch (error) {
      res.json({
        targets: [],
        note: `OpenSky Network feed temporarily unavailable (${error instanceof Error ? error.message : 'rate-limited'}). Try again shortly.`,
        updatedAt: Date.now(),
      });
    }
  });

  app.get('/api/radar/ships', async (req, res) => {
    try {
      const lat = Number.isFinite(Number(req.query.lat)) ? Number(req.query.lat) : 60.15;
      const lng = Number.isFinite(Number(req.query.lng)) ? Number(req.query.lng) : 24.95;

      // Refresh AIS locations cache every 20s from Finnish Transport Infrastructure Agency open AIS
      if (!aisCache || Date.now() - aisCache.at > 20000) {
        const geojson = await fetchJsonWithTimeout<{
          features?: Array<{
            mmsi: number;
            geometry?: { coordinates?: [number, number] };
            properties?: {
              mmsi?: number;
              sog?: number;
              cog?: number;
              heading?: number;
              timestampExternal?: number;
            };
          }>;
        }>('https://meri.digitraffic.fi/api/ais/v1/locations', 8500);

        const parsed: NonNullable<typeof aisCache>['features'] = [];
        for (const f of geojson.features ?? []) {
          const coords = f.geometry?.coordinates;
          if (!coords || coords.length < 2) continue;
          const [shipLng, shipLat] = coords;
          if (!Number.isFinite(shipLat) || !Number.isFinite(shipLng)) continue;
          const mmsi = f.properties?.mmsi ?? f.mmsi;
          if (!mmsi) continue;
          parsed.push({
            mmsi,
            lat: shipLat,
            lng: shipLng,
            sog: f.properties?.sog,
            cog: f.properties?.cog,
            heading: f.properties?.heading,
            timestampExternal: f.properties?.timestampExternal,
          });
        }
        aisCache = { features: parsed, at: Date.now() };
      }

      // Refresh vessel names every 15 minutes
      if (Date.now() - aisVesselNamesAt > 15 * 60 * 1000) {
        try {
          const vessels = await fetchJsonWithTimeout<
            Array<{ mmsi: number; name?: string; shipType?: number; destination?: string }>
          >('https://meri.digitraffic.fi/api/ais/v1/vessels', 8500);
          const nextMap = new Map<number, { name: string; shipType?: number; destination?: string }>();
          for (const v of vessels) {
            if (v.mmsi && v.name) {
              nextMap.set(v.mmsi, {
                name: v.name.trim(),
                shipType: v.shipType,
                destination: v.destination?.trim(),
              });
            }
          }
          aisVesselNames = nextMap;
          aisVesselNamesAt = Date.now();
        } catch {
          // Keep existing vessel names if metadata endpoint times out
        }
      }

      const withDist = aisCache.features
        .map((v) => ({
          v,
          distKm: haversineKm(lat, lng, v.lat, v.lng),
        }))
        .sort((a, b) => a.distKm - b.distKm);

      const localHits = withDist.filter((x) => x.distKm <= 450).slice(0, 35);
      const selected = localHits.length > 0 ? localHits : withDist.slice(0, 20);

      const targets: RadarTargetPayload[] = selected.map(({ v }) => {
        const meta = aisVesselNames.get(v.mmsi);
        const speedKts = typeof v.sog === 'number' ? `${v.sog.toFixed(1)} kn` : '—';
        const dest = meta?.destination ? ` · Dest ${meta.destination}` : '';
        return {
          id: `ship-${v.mmsi}`,
          kind: 'ship',
          name: meta?.name || `VESSEL ${v.mmsi}`,
          lat: v.lat,
          lng: v.lng,
          velocityMs: typeof v.sog === 'number' ? v.sog * 0.514444 : undefined,
          heading: v.heading && v.heading !== 511 ? v.heading : v.cog,
          subtitle: `MMSI ${v.mmsi} · ${speedKts}${dest}`,
          source: 'Digitraffic Open AIS',
          updatedAt: v.timestampExternal || aisCache!.at,
        };
      });

      const note =
        localHits.length === 0 && targets.length > 0
          ? 'Free public open-AIS coverage is active in Northern Europe/Baltic waters (showing nearest live vessels; click any vessel to jump).'
          : undefined;

      res.json({ targets, note, updatedAt: Date.now() });
    } catch (error) {
      res.json({
        targets: [],
        note: `Open AIS maritime feed temporarily unavailable (${error instanceof Error ? error.message : 'network error'}).`,
        updatedAt: Date.now(),
      });
    }
  });

  // --------------------------------------------------------------------------
  // TRAVIS AI Chat, Vision, TTS & Transcribe
  // --------------------------------------------------------------------------
  app.post('/api/jarvis/chat', async (req, res) => {
    try {
      const body = req.body as JarvisChatRequestBody;
      const message = typeof body?.message === 'string' ? body.message.trim() : '';

      if (!message) {
        res.status(400).json({ error: 'A message prompt is required.' });
        return;
      }

      if (!ai) {
        res.status(503).json({
          error: 'Cloud intelligence is unavailable because GEMINI_API_KEY is not configured.',
        });
        return;
      }

      const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const userName = typeof body.userName === 'string' ? body.userName : 'Sir';
      const vaultContext = typeof body.vaultContext === 'string' ? body.vaultContext : undefined;
      const memoriesContext =
        typeof body.memoriesContext === 'string' ? body.memoriesContext : undefined;

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const cacheKey =
        history.length === 0
          ? normalizeCacheKey(message, userName, vaultContext, memoriesContext)
          : '';
      if (cacheKey) {
        const cachedEntry = getCachedReply(cacheKey);
        if (cachedEntry) {
          res.write(`data: ${JSON.stringify({ delta: cachedEntry.text })}\n\n`);
          if (cachedEntry.sources && cachedEntry.sources.length > 0) {
            res.write(`data: ${JSON.stringify({ sources: cachedEntry.sources })}\n\n`);
          }
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
          return;
        }
      }

      const contents = [
        ...history.map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      const systemInstruction = buildJarvisSystemInstruction(
        userName,
        vaultContext,
        memoriesContext
      );
      const candidates: Array<{
        model: string;
        thinkingLevel: ThinkingLevel;
        useSearch: boolean;
      }> = [
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, useSearch: true },
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, useSearch: false },
      ];

      let fullOutput = '';
      const collectedSourcesMap = new Map<string, WebSourcePayload>();
      let lastError: unknown = null;

      for (const candidate of candidates) {
        let emittedAnyChunk = false;
        try {
          const stream = await ai.models.generateContentStream({
            model: candidate.model,
            contents,
            config: {
              thinkingConfig: {
                thinkingLevel: candidate.thinkingLevel,
              },
              ...(candidate.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
              systemInstruction,
            },
          });

          for await (const chunk of stream) {
            const text = chunk.text;
            if (text) {
              emittedAnyChunk = true;
              fullOutput += text;
              res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
            }
            const gChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (Array.isArray(gChunks)) {
              for (const gc of gChunks) {
                const uri = gc.web?.uri;
                if (uri && !collectedSourcesMap.has(uri)) {
                  collectedSourcesMap.set(uri, {
                    title: gc.web?.title || uri,
                    uri,
                  });
                }
              }
            }
          }

          if (fullOutput.trim()) {
            break;
          }
        } catch (err) {
          lastError = err;
          if (emittedAnyChunk && fullOutput.trim()) {
            break;
          }
        }
      }

      if (!fullOutput.trim()) {
        const errMsg =
          lastError instanceof Error
            ? lastError.message
            : 'Unable to reach Gemini intelligence service.';
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
        return;
      }

      const sources = Array.from(collectedSourcesMap.values()).slice(0, 8);
      if (sources.length > 0) {
        res.write(`data: ${JSON.stringify({ sources })}\n\n`);
      }

      if (cacheKey) {
        setCachedReply(cacheKey, fullOutput.trim(), sources);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to reach Gemini intelligence service.';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  const VISION_CACHE_MAX = 80;
  const visionCache = new Map<string, { text: string; createdAt: number }>();

  app.post('/api/jarvis/vision', async (req, res) => {
    try {
      const body = req.body as JarvisVisionRequestBody;
      const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType =
        typeof body?.mimeType === 'string' && body.mimeType.startsWith('image/')
          ? body.mimeType
          : 'image/jpeg';
      const prompt =
        typeof body?.prompt === 'string' && body.prompt.trim()
          ? body.prompt.trim()
          : 'Identify this object or scene and list its key properties, visible text, material, and details concisely.';
      const userName = typeof body?.userName === 'string' && body.userName.trim() ? body.userName.trim() : 'Sir';
      const mode: 'turbo' | 'deep' = body?.mode === 'deep' ? 'deep' : 'turbo';

      if (!imageBase64) {
        res.status(400).json({ error: 'An image payload is required for Mark HUD Scan.' });
        return;
      }

      if (!ai) {
        res.status(503).json({
          error: 'Cloud vision is unavailable because GEMINI_API_KEY is not configured.',
        });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const visionKey = crypto
        .createHash('sha256')
        .update(`${mode}::${prompt.toLowerCase()}::${imageBase64}`)
        .digest('hex');
      const cachedVision = visionCache.get(visionKey);
      if (cachedVision && Date.now() - cachedVision.createdAt < SERVER_CACHE_TTL_MS) {
        res.write(`data: ${JSON.stringify({ delta: cachedVision.text, cached: true })}\n\n`);
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        return;
      }

      const systemInstruction =
        mode === 'turbo'
          ? `You are TRAVIS Mark HUD Scan for ${userName}. Lead with the exact answer in the first words—zero preamble. Give crisp markdown bullets (Object/Subject, Category & Material, Visible Text/Markings, Condition/Key Properties) in under 100 words unless full OCR transcription is requested. Never guess unseen details.`
          : `You are TRAVIS Mark HUD Scan for ${userName}. Lead with the direct answer, then provide thorough structured inspection of visible objects, materials, text, code, equations, or hardware properties without fabricating unseen details.`;

      const candidates: Array<{ model: string; thinkingLevel: ThinkingLevel }> =
        mode === 'turbo'
          ? [
              { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
              { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
            ]
          : [
              { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
              { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
            ];

      let fullVisionText = '';
      let emittedAny = false;
      let lastError: unknown = null;

      for (const candidate of candidates) {
        try {
          const stream = await ai.models.generateContentStream({
            model: candidate.model,
            contents: {
              parts: [
                { inlineData: { mimeType, data: imageBase64 } },
                { text: prompt },
              ],
            },
            config: {
              thinkingConfig: {
                thinkingLevel: candidate.thinkingLevel,
              },
              systemInstruction,
            },
          });

          for await (const chunk of stream) {
            const text = chunk.text;
            if (text) {
              emittedAny = true;
              fullVisionText += text;
              res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
            }
          }

          if (emittedAny) break;
        } catch (err) {
          lastError = err;
          if (emittedAny) break;
        }
      }

      if (!emittedAny) {
        const msg =
          lastError instanceof Error ? lastError.message : 'Unable to complete visual scan.';
        res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
        res.end();
        return;
      }

      if (fullVisionText.trim()) {
        if (visionCache.size >= VISION_CACHE_MAX) {
          const oldest = visionCache.keys().next().value;
          if (oldest) visionCache.delete(oldest);
        }
        visionCache.set(visionKey, { text: fullVisionText.trim(), createdAt: Date.now() });
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to complete visual scan.';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/jarvis/tts', async (req, res) => {
    try {
      const body = req.body as JarvisTtsRequestBody;
      const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 2400) : '';
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech generation.' });
        return;
      }
      if (!ttsAi) {
        res.status(503).json({ error: 'Studio TTS requires GEMINI_API_KEY.' });
        return;
      }

      const allowedVoices = new Set(['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr']);
      const voiceName =
        typeof body.voiceName === 'string' && allowedVoices.has(body.voiceName)
          ? body.voiceName
          : 'Kore';

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: 'Composed, warm, intelligent female personal AI assistant',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned by TTS model.' });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to synthesize voice audio.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/jarvis/transcribe', async (req, res) => {
    try {
      const body = req.body as JarvisTranscribeRequestBody;
      const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64 : '';
      const mimeType = typeof body?.mimeType === 'string' ? body.mimeType : 'audio/webm';

      if (!audioBase64) {
        res.status(400).json({ error: 'Audio payload is required.' });
        return;
      }
      if (!ai) {
        res.status(503).json({ error: 'Cloud audio transcription requires GEMINI_API_KEY.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            { text: 'Transcribe this spoken command cleanly and accurately without extra commentary.' },
          ],
        },
      });

      res.json({ text: (response.text ?? '').trim() });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to transcribe audio.';
      res.status(500).json({ error: message });
    }
  });

  // --------------------------------------------------------------------------
  // Microsoft Outlook 3P OAuth & Graph Mail Endpoints
  // --------------------------------------------------------------------------
  interface OutlookSessionRecord {
    accessToken: string;
    refreshToken?: string;
    expiresAt: number;
    email: string;
    displayName: string;
  }

  const outlookSessions = new Map<string, OutlookSessionRecord>();
  const outlookPendingStates = new Map<string, number>();

  function getAppBaseUrl(): string {
    const raw = process.env.APP_URL?.trim();
    if (raw && raw !== 'MY_APP_URL') {
      return raw.replace(/\/+$/, '');
    }
    return `http://localhost:${PORT}`;
  }

  function getOutlookRedirectUri(): string {
    return `${getAppBaseUrl()}/api/outlook/auth/callback`;
  }

  function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
    if (!cookieHeader) return null;
    for (const part of cookieHeader.split(';')) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      const k = part.slice(0, eq).trim();
      if (k === name) {
        return decodeURIComponent(part.slice(eq + 1).trim());
      }
    }
    return null;
  }

  function getOutlookSessionId(req: express.Request): string | null {
    const headerSid = req.header('X-Outlook-Session')?.trim();
    if (headerSid && outlookSessions.has(headerSid)) return headerSid;
    const cookieSid = parseCookieValue(req.headers.cookie, 'travis_outlook_sid');
    if (cookieSid && outlookSessions.has(cookieSid)) return cookieSid;
    return null;
  }

  async function ensureFreshOutlookToken(sid: string): Promise<OutlookSessionRecord | null> {
    const session = outlookSessions.get(sid);
    if (!session) return null;
    if (Date.now() < session.expiresAt - 60_000) return session;

    const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret || !session.refreshToken) {
      return session;
    }

    const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: session.refreshToken,
        grant_type: 'refresh_token',
        redirect_uri: getOutlookRedirectUri(),
      }),
    });
    if (!tokenRes.ok) {
      outlookSessions.delete(sid);
      return null;
    }
    const tokenJson = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };
    const updated: OutlookSessionRecord = {
      ...session,
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token || session.refreshToken,
      expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
    };
    outlookSessions.set(sid, updated);
    return updated;
  }

  app.get('/api/outlook/status', (req, res) => {
    const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
    const configured = Boolean(clientId && clientSecret);
    const sid = getOutlookSessionId(req);
    const session = sid ? outlookSessions.get(sid) : null;

    res.json({
      configured,
      connected: Boolean(session),
      email: session?.email ?? null,
      displayName: session?.displayName ?? null,
      redirectUri: getOutlookRedirectUri(),
    });
  });

  app.get('/api/outlook/auth/url', (_req, res) => {
    const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error:
          'Outlook connection requires MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in AI Studio Secrets.',
        redirectUri: getOutlookRedirectUri(),
      });
      return;
    }

    const now = Date.now();
    for (const [k, exp] of outlookPendingStates.entries()) {
      if (now > exp) outlookPendingStates.delete(k);
    }
    const state = crypto.randomBytes(16).toString('hex');
    outlookPendingStates.set(state, now + 10 * 60 * 1000);

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: getOutlookRedirectUri(),
      response_mode: 'query',
      scope: 'openid profile email offline_access User.Read Mail.Read Mail.Send',
      prompt: 'select_account',
      state,
    });

    res.json({
      url: `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`,
    });
  });

  const handleOutlookCallback = async (req: express.Request, res: express.Response) => {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      const errDesc =
        typeof req.query.error_description === 'string'
          ? req.query.error_description
          : typeof req.query.error === 'string'
            ? req.query.error
            : '';

      if (errDesc) {
        res.status(400).send(`<html><body><p>Outlook sign-in canceled: ${errDesc.replace(/</g, '&lt;')}</p></body></html>`);
        return;
      }

      const stateExp = outlookPendingStates.get(state);
      if (!code || !state || !stateExp || Date.now() > stateExp) {
        res.status(400).send('<html><body><p>Invalid or expired Outlook authorization state. Close this window and try again.</p></body></html>');
        return;
      }
      outlookPendingStates.delete(state);

      const clientId = process.env.MICROSOFT_CLIENT_ID?.trim() || '';
      const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim() || '';
      const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: getOutlookRedirectUri(),
          grant_type: 'authorization_code',
        }),
      });

      if (!tokenRes.ok) {
        const errBody = await tokenRes.text();
        res.status(502).send(`<html><body><p>Failed to complete Outlook token exchange: ${errBody.replace(/</g, '&lt;')}</p></body></html>`);
        return;
      }

      const tokenJson = (await tokenRes.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
      };

      const meRes = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const meJson = meRes.ok
        ? ((await meRes.json()) as { mail?: string; userPrincipalName?: string; displayName?: string })
        : {};

      const email = meJson.mail || meJson.userPrincipalName || 'Outlook Account';
      const displayName = meJson.displayName || email;

      const sid = crypto.randomBytes(24).toString('hex');
      outlookSessions.set(sid, {
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token,
        expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
        email,
        displayName,
      });

      res.cookie('travis_outlook_sid', sid, {
        httpOnly: true,
        sameSite: 'none',
        secure: true,
        maxAge: 24 * 60 * 60 * 1000,
      });

      const payloadJson = JSON.stringify({
        type: 'OUTLOOK_AUTH_SUCCESS',
        sessionKey: sid,
        email,
        displayName,
      });

      res.send(`<!DOCTYPE html>
<html>
  <body style="background:#08101A;color:#E2E8F0;font-family:system-ui,sans-serif;padding:24px;">
    <p>Outlook connected (${email.replace(/</g, '&lt;')}). Closing window...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${payloadJson}, '*');
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Outlook callback error';
      res.status(500).send(`<html><body><p>${msg.replace(/</g, '&lt;')}</p></body></html>`);
    }
  };

  app.get(['/api/outlook/auth/callback', '/api/outlook/auth/callback/'], handleOutlookCallback);

  app.get('/api/outlook/messages', async (req, res) => {
    try {
      const sid = getOutlookSessionId(req);
      if (!sid) {
        res.status(401).json({ error: 'Outlook account not connected.' });
        return;
      }
      const session = await ensureFreshOutlookToken(sid);
      if (!session) {
        res.status(401).json({ error: 'Outlook session expired. Please reconnect.' });
        return;
      }

      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const params = new URLSearchParams({
        $top: '15',
        $select: 'id,subject,from,receivedDateTime,bodyPreview,isRead',
        $orderby: 'receivedDateTime desc',
      });
      if (q) {
        params.delete('$orderby');
        params.set('$search', `"${q.replace(/"/g, '')}"`);
      }

      const graphRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/messages?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            ...(q ? { ConsistencyLevel: 'eventual' } : {}),
          },
        }
      );

      if (!graphRes.ok) {
        const err = await graphRes.json().catch(() => ({}));
        res.status(graphRes.status).json({
          error: err?.error?.message || `Outlook Graph API failed (${graphRes.status})`,
        });
        return;
      }

      const data = (await graphRes.json()) as {
        value?: Array<{
          id: string;
          subject?: string;
          from?: { emailAddress?: { name?: string; address?: string } };
          receivedDateTime?: string;
          bodyPreview?: string;
          isRead?: boolean;
        }>;
      };

      const messages = (data.value ?? []).map((m) => ({
        id: m.id,
        provider: 'outlook' as const,
        subject: m.subject || '(No subject)',
        from: m.from?.emailAddress?.name
          ? `${m.from.emailAddress.name} <${m.from.emailAddress.address ?? ''}>`
          : m.from?.emailAddress?.address || 'Unknown sender',
        date: m.receivedDateTime || '',
        snippet: m.bodyPreview || '',
        bodyText: m.bodyPreview || '',
        isUnread: m.isRead === false,
      }));

      res.json({ messages, email: session.email });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to load Outlook inbox.',
      });
    }
  });

  app.post('/api/outlook/send', async (req, res) => {
    try {
      const sid = getOutlookSessionId(req);
      if (!sid) {
        res.status(401).json({ error: 'Outlook account not connected.' });
        return;
      }
      const session = await ensureFreshOutlookToken(sid);
      if (!session) {
        res.status(401).json({ error: 'Outlook session expired. Please reconnect.' });
        return;
      }

      const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
      const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
      const bodyText = typeof req.body?.body === 'string' ? req.body.body : '';

      if (!to || !subject) {
        res.status(400).json({ error: 'Recipient and subject are required.' });
        return;
      }

      const sendRes = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: 'Text', content: bodyText },
            toRecipients: [{ emailAddress: { address: to } }],
          },
          saveToSentItems: true,
        }),
      });

      if (!sendRes.ok) {
        const err = await sendRes.json().catch(() => ({}));
        res.status(sendRes.status).json({
          error: err?.error?.message || `Failed to send Outlook email (${sendRes.status})`,
        });
        return;
      }

      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to send Outlook email.',
      });
    }
  });

  app.post('/api/outlook/disconnect', (req, res) => {
    const sid = getOutlookSessionId(req);
    if (sid) outlookSessions.delete(sid);
    res.clearCookie('travis_outlook_sid', { sameSite: 'none', secure: true, httpOnly: true });
    res.json({ ok: true });
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createServer({
      plugins: disableHmr
        ? [
            {
              name: 'disable-hmr-client-ws',
              enforce: 'post',
              transform(code: string, id: string) {
                if (id.includes('vite/dist/client/client.mjs')) {
                  const startMarker = 'const transport = normalizeModuleRunnerTransport(';
                  const endMarker = 'let willUnload = false;';
                  const startIdx = code.indexOf(startMarker);
                  const endIdx = code.indexOf(endMarker, startIdx);
                  if (startIdx !== -1 && endIdx !== -1) {
                    const noopTransport =
                      'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });';
                    return {
                      code: code.slice(0, startIdx) + noopTransport + code.slice(endIdx),
                      map: null,
                    };
                  }
                }
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: disableHmr ? false : true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TRAVIS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TRAVIS server:', err);
  process.exit(1);
});

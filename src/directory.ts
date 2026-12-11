import { invoke, isTauri } from '@tauri-apps/api/core';
import directory from './radio-directory.json';
import localCatalog from './stations.json';

export type Station = {
  id: string;
  name: string;
  source: string;
  kind: 'loop' | 'stream';
};

type RadioEntry = {
  stationuuid: string;
  name: string;
  url_resolved: string;
  hls?: number;
};

export const fallbackStations = localCatalog as Station[];

export async function findStations(): Promise<Station[]> {
  const entries = isTauri()
    ? await invoke<RadioEntry[]>('search_lofi_stations')
    : await fetchDirectory();

  const sources = new Set(fallbackStations.map(station => station.source));
  const ids = new Set(fallbackStations.map(station => station.id));
  const stations: Station[] = [];
  for (const entry of entries) {
    if (!entry || entry.hls || typeof entry.name !== 'string' || !entry.name.trim() ||
      typeof entry.stationuuid !== 'string' || !entry.stationuuid || ids.has(entry.stationuuid)) continue;
    const url = httpsStream(entry.url_resolved);
    if (!url || sources.has(url.href)) continue;

    sources.add(url.href);
    ids.add(entry.stationuuid);
    stations.push({ id: entry.stationuuid, name: entry.name.trim(), source: url.href, kind: 'stream' });
  }
  return stations;
}

function httpsStream(source: unknown): URL | undefined {
  if (typeof source !== 'string') return;

  try {
    const url = new URL(source);
    if (url.protocol === 'https:' && !url.username && !url.password) return url;
  } catch {
    return undefined;
  }
}

async function fetchDirectory(): Promise<RadioEntry[]> {
  for (const mirror of directory.mirrors) {
    try {
      const response = await fetch(mirror + directory.search, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) continue;
      const stations: unknown = await response.json();
      if (Array.isArray(stations) && stations.length) return stations;
    } catch {
      continue;
    }
  }
  return [];
}

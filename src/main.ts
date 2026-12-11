import { invoke, isTauri } from '@tauri-apps/api/core';
import { fallbackStations, findStations, type Station } from './directory';
import { Visualizer } from './visualizer';
import './style.css';

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const play = element<HTMLButtonElement>('play');
const previous = element<HTMLButtonElement>('previous');
const next = element<HTMLButtonElement>('next');
const stationName = element('station-name');
const feedback = element('feedback');
const visualizer = new Visualizer(element<HTMLCanvasElement>('frequency'));

let stations = fallbackStations;
let selected: Station;
let audio: HTMLAudioElement;
let wantsPlayback = false;
let connected = false;
let hasInteracted = false;
let playRequest = 0;

function setPlaybackState(state: 'idle' | 'loading' | 'playing') {
  document.body.dataset.playback = state;
  play.setAttribute('aria-label', state === 'idle' ? 'Play' : 'Pause');
  if (state === 'playing') {
    visualizer.start();
  } else {
    visualizer.stop();
  }
}

function stopPlayback(message = '') {
  wantsPlayback = false;
  connected = false;
  ++playRequest;
  audio.pause();
  setPlaybackState('idle');
  feedback.textContent = message;
}

async function playBeforeTimeout(player: HTMLAudioElement) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Stream timeout')), 7000);
  });

  try {
    await Promise.race([player.play(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function startPlayback() {
  const request = ++playRequest;
  const player = audio;
  wantsPlayback = true;
  feedback.textContent = '';
  setPlaybackState('loading');
  visualizer.prepare();

  if (!player.src || player.error) player.src = selected.source;

  try {
    try {
      await playBeforeTimeout(player);
    } catch (error) {
      if (request !== playRequest) return;
      const playbackBlocked = error instanceof DOMException && error.name === 'NotAllowedError';
      if (selected.kind !== 'stream' || player.crossOrigin === null || playbackBlocked) throw error;

      player.pause();
      player.removeAttribute('crossorigin');
      player.src = selected.source;
      await playBeforeTimeout(player);
    }

    if (request !== playRequest) return;
    connected = true;
    if (selected.kind === 'loop' || player.crossOrigin !== null) visualizer.connect(player);
    setPlaybackState('playing');
  } catch {
    if (request === playRequest) stopPlayback('This station is unavailable. Try another one.');
  }
}

function selectStation(station: Station) {
  const resume = wantsPlayback;
  if (audio) {
    stopPlayback();
    visualizer.disconnect();
    audio.removeAttribute('src');
    audio.load();
  }

  selected = station;
  stationName.textContent = station.name;
  const player = new Audio();
  audio = player;
  player.preload = 'none';
  player.loop = station.kind === 'loop';
  if (station.kind === 'stream') player.crossOrigin = 'anonymous';

  player.addEventListener('waiting', () => {
    if (audio === player && wantsPlayback) setPlaybackState('loading');
  });
  player.addEventListener('playing', () => {
    if (audio === player && connected && wantsPlayback) setPlaybackState('playing');
  });
  player.addEventListener('pause', () => {
    if (audio === player && connected && wantsPlayback && player.paused) stopPlayback();
  });
  player.addEventListener('ended', () => {
    if (audio === player && wantsPlayback) stopPlayback('The stream has ended.');
  });
  player.addEventListener('error', () => {
    if (audio === player && connected && wantsPlayback) {
      stopPlayback('Connection to the station was lost.');
    }
  });

  if (resume) void startPlayback();
}

function switchStation(offset: number) {
  hasInteracted = true;
  const index = stations.findIndex(station => station.id === selected.id);
  const station = stations[(index + offset + stations.length) % stations.length];
  if (station) selectStation(station);
}

play.addEventListener('click', () => {
  hasInteracted = true;
  if (wantsPlayback) {
    stopPlayback();
  } else {
    void startPlayback();
  }
});

previous.addEventListener('click', () => switchStation(-1));
next.addEventListener('click', () => switchStation(1));

element<HTMLAnchorElement>('github').addEventListener('click', event => {
  if (!isTauri()) return;
  event.preventDefault();
  void invoke('open_github').catch(() => {
    feedback.textContent = 'Could not open GitHub.';
  });
});

async function initialize() {
  const firstStation = stations[0];
  if (!firstStation) return;

  selectStation(firstStation);
  play.disabled = false;
  previous.disabled = stations.length < 2;
  next.disabled = stations.length < 2;

  try {
    const discovered = await findStations();
    const firstLive = discovered[0];
    if (!firstLive) return;

    stations = [...discovered, ...fallbackStations];
    if (!hasInteracted) selectStation(firstLive);
  } catch (error) {
    console.warn('Radio Browser is unavailable. Using the built-in stations.', error);
  }
}

void initialize();

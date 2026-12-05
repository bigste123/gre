'use strict';
const el = id => document.getElementById(id);
const video = el('video');
const pageSize = 100;
let entries = [], matches = [], catalogue, selection, page = 0, activeLoad = 0, player, playback = Promise.resolve(), lastTile;

async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function updateMatches() {
  const words = el('search').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  matches = entries.filter(entry => {
    const description = [entry.name, entry.group, entry.section].join(' ').toLowerCase();
    return words.every(word => description.includes(word));
  });
  page = 0;
  render();
}

function render() {
  const start = page * pageSize;
  const list = document.createDocumentFragment();
  for (const entry of matches.slice(start, start + pageSize)) {
    const button = document.createElement('button');
    button.className = 'channel';
    const caption = document.createElement('span');
    const name = document.createElement('strong');
    const group = document.createElement('small');
    name.textContent = entry.name;
    group.textContent = entry.group && entry.group !== entry.section ? entry.section + ' · ' + entry.group : entry.section;
    caption.append(name, group);
    if (/^https:\/\//i.test(entry.logo)) {
      const img = document.createElement('img');
      img.src = entry.logo;
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('error', () => img.remove(), {once:true});
      button.append(img);
    }
    const action = document.createElement('span');
    action.className = 'play-label';
    action.textContent = 'Play';
    action.setAttribute('aria-hidden', 'true');
    button.setAttribute('aria-label', 'Play ' + entry.name);
    button.append(caption, action);
    button.addEventListener('click', () => {
      lastTile = button;
      openStream(entry);
    });
    list.append(button);
  }
  el('channels').replaceChildren(list);
  const pages = Math.ceil(matches.length / pageSize);
  const count = matches.length.toLocaleString();
  const scope = el('search').value.trim() ? 'search results' : 'channels';
  el('results').textContent = matches.length
    ? `${(start+1).toLocaleString()}–${Math.min(start+pageSize,matches.length).toLocaleString()} of ${count} ${scope}`
    : 'No matching channels.';
  setDownloads(matches.length > 0);
  el('pagination').hidden = pages <= 1;
  el('page-number').textContent = `Page ${page+1} of ${pages}`;
  el('previous').disabled = page === 0;
  el('next').disabled = page + 1 >= pages;
}

async function loadSelection() {
  const token = ++activeLoad;
  const slug = el('playlist').value;
  selection = catalogue.sections.find(section => section.slug === slug);
  el('copy-m3u-no-mpd').disabled = !(selection || catalogue).noMpdFile;
  el('copy-status').textContent = '';
  el('copy-url').hidden = true;
  const path = 'exports/' + (slug || 'crexify-all');
  setDownloads(false);
  entries = [];
  el('channels').replaceChildren();
  el('pagination').hidden = true;
  el('search').disabled = true;
  el('results').textContent = 'Loading channels…';
  try {
    const data = await getJson(path + '.json');
    if (token !== activeLoad) return;
    entries = data;
    updateMatches();
  } catch (error) {
    if (token === activeLoad) el('results').textContent = 'Could not load the catalogue. Reload to retry.';
  } finally {
    if (token === activeLoad) el('search').disabled = false;
  }
}

function isMpd(entry) {
  return /^(mpd|dash)$/i.test(entry.manifestType?.trim() || '') ||
    /\.mpd(?:[/?#|]|$)|[?&]format=(?:mpd|dash)(?:[&#|]|$)/i.test(entry.url);
}

function setDownloads(enabled) {
  const searching = Boolean(el('search').value.trim());
  const noMpd = el('download-m3u-no-mpd');
  noMpd.disabled = !enabled || matches.every(isMpd);
  noMpd.textContent = searching ? 'Download results · M3U (No MPD)' : 'Download M3U (No MPD)';
  for (const format of ['m3u', 'json']) {
    const button = el('download-' + format);
    button.disabled = !enabled;
    button.textContent = (searching ? 'Download results · ' : 'Download ') + format.toUpperCase();
  }
}

function download(format, omitMpd = false) {
  const slug = selection?.slug || 'crexify-all';
  const link = document.createElement('a');
  let objectUrl;
  const searching = Boolean(el('search').value.trim());
  if (searching || omitMpd) {
    const exported = omitMpd ? matches.filter(entry => !isMpd(entry)) : matches;
    if (!exported.length) return;
    const isM3u = format === 'm3u';
    const header = selection?.m3uHeader || catalogue.m3uHeader;
    const content = isM3u
      ? [header + '\n', ...exported.map(entry => [...entry.m3uDirectives, (entry.m3uUrl || entry.url)].join('\n') + '\n')]
      : [JSON.stringify(exported) + '\n'];
    objectUrl = URL.createObjectURL(new Blob(content, {
      type: isM3u ? 'audio/x-mpegurl;charset=utf-8' : 'application/json;charset=utf-8'
    }));
    link.href = objectUrl;
    link.download = slug + (searching ? '-search' : '') + (omitMpd ? '-no-mpd' : '') + '.' + format;
  } else {
    link.href = 'exports/' + slug + '.' + format;
    link.download = slug + '.' + format;
  }
  document.body.append(link);
  link.click();
  link.remove();
  if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}
el('copy-m3u-no-mpd').addEventListener('click', async () => {
  const selected = selection || catalogue;
  const path = selected.noMpdFile;
  if (!path) return;
  const url = new URL(path, document.baseURI).href;
  try {
    await navigator.clipboard.writeText(url);
    if ((selection || catalogue) !== selected) return;
    el('copy-url').hidden = true;
    el('copy-status').textContent = 'Copied No MPD URL for ' + (selection?.name || 'all playlists') + '.';
  } catch {
    if ((selection || catalogue) !== selected) return;
    const field = el('copy-url');
    field.value = url;
    field.hidden = false;
    field.focus();
    field.select();
    el('copy-status').textContent = 'Copy this URL into your IPTV app.';
  }
});
el('download-m3u').addEventListener('click', () => download('m3u'));
el('download-m3u-no-mpd').addEventListener('click', () => download('m3u', true));
el('download-json').addEventListener('click', () => download('json'));

async function resetPlayback() {
  video.pause();
  if (player) {
    await player.destroy();
    player = null;
  }
  video.removeAttribute('src');
  video.load();
}

function openStream(entry) {
  el('player-panel').hidden = false;
  el('playing').textContent = entry.name;
  el('playback-status').textContent = 'Opening stream…';
  el('player-panel').scrollIntoView({block:'start'});
  el('close-player').focus({preventScroll:true});
  playback = playback.then(async () => {
    await resetPlayback();
    if (!entry.url.startsWith('https://')) {
      el('playback-status').textContent = 'Use the playlist download and open this entry in an IPTV player.';
      return;
    }
    const useShaka = window.shaka?.Player.isBrowserSupported();
    const manifestType = entry.manifestType?.trim().toLowerCase();
    const mime = manifestType === 'mpd' || manifestType === 'dash' ? 'application/dash+xml'
      : manifestType === 'hls' || manifestType === 'm3u8' ? 'application/x-mpegurl' : undefined;
    if (useShaka) {
      player = new shaka.Player();
      await player.attach(video);
      const key = entry.licenseKey || '';
      const clearKeys = Object.fromEntries([...key.matchAll(/([\da-f]{32}):([\da-f]{32})/gi)]
        .map(match => [match[1].toLowerCase(), match[2].toLowerCase()]));
      if (Object.keys(clearKeys).length) player.configure({drm:{clearKeys}});
      if (/^https:\/\//i.test(key) && /clearkey/i.test(entry.licenseType || '')) {
        player.configure({drm:{servers:{'org.w3.clearkey':key}}});
      }
      const types = shaka.net.NetworkingEngine.RequestType;
      player.getNetworkingEngine().registerRequestFilter((type, request) => {
        const headers = type === types.LICENSE ? entry.licenseHeaders
          : type === types.MANIFEST ? {...entry.headers, ...entry.manifestHeaders} : entry.headers;
        for (const [name, value] of Object.entries(headers || {})) {
          if (!/^(?:cookie2?|referer|referrer|origin|user-agent|host|connection|content-length|proxy-.*|sec-.*)$/i.test(name)) {
            request.headers[name] = String(value);
          }
        }
      });
      if (el('player-panel').hidden) return;
      await player.load(entry.url, undefined, mime);
    } else {
      video.src = entry.url;
    }
    if (el('player-panel').hidden) return;
    await video.play().catch(() => {});
    el('playback-status').textContent = '';
  }).catch(() => {
    el('playback-status').textContent = 'Browser playback failed. Try the M3U in an IPTV player with the original playback settings.';
  });
}

el('close-player').addEventListener('click', () => {
  el('player-panel').hidden = true;
  playback = playback.then(resetPlayback).catch(() => {});
  lastTile?.focus();
});
video.addEventListener('error', () => {
  el('playback-status').textContent = 'Browser playback failed. Try the M3U in an IPTV player.';
});
el('search').addEventListener('input', updateMatches);
el('playlist').addEventListener('change', loadSelection);
function changePage(step) {
  page += step;
  render();
  el('channels').querySelector('button')?.focus();
}
el('previous').addEventListener('click', () => changePage(-1));
el('next').addEventListener('click', () => changePage(1));

getJson('catalogue.json').then(data => {
  catalogue = data;
  const playlists = catalogue.sections.filter(section => section.type === 'playlist');
  el('summary').textContent = `${catalogue.count.toLocaleString()} entries across ${playlists.length} playlists`;
  for (const section of playlists) {
    el('playlist').add(new Option(section.name + ' (' + section.count.toLocaleString() + ')', section.slug));
  }
  for (const section of catalogue.sections.filter(section => section.type === 'web' && section.url.startsWith('https://'))) {
    const link = document.createElement('a');
    link.href = section.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = section.name + ' website ↗';
    el('web-links').append(link);
  }
  return loadSelection();
}).catch(() => {
  el('results').textContent = 'Could not load the catalogue. Reload to retry.';
});

// Relay for the DC Metro map (flights; at /wmata arrival predictions, alerts and elevator outages; at /buses live buses), deployed as the Cloudflare Worker "metro-planes".
// The flight feeds don't let a web page read them directly. On 2026-12-24 a FlyItalyADSB key (the
// secret FLYITALY_KEY, never in this file) answered dependably but heard fewer aircraft around
// Washington than adsb.lol, and adsb.lol answers from Cloudflare only while its daily quota lasts
// (500 per address, shared with other Workers). So both are asked and their aircraft combined.
// adsb.fi is the spare (it refused Cloudflare with a 403 that day).
const SITE = 'https://jjwillis111.github.io';

// WMATA's key (the secret WMATA_KEY) stays here. Its terms allow sharing the data with this app's
// visitors only, not serving it onward as an API, so only this site's requests are answered.
// Each feed is fetched at most once per cache period, however many people are looking.
const WMATA = {
  predictions: ['StationPrediction.svc/json/GetPrediction/All', 'Trains', 20],
  incidents: ['Incidents.svc/json/Incidents', 'Incidents', 60],
  elevators: ['Incidents.svc/json/ElevatorIncidents', 'ElevatorIncidents', 300],
};
async function wmata(request, env, headers) {
  if (request.headers.get('origin') !== SITE) return new Response('{"error":"not for this caller"}', { status: 403, headers });
  if (!env.WMATA_KEY) return new Response('{"error":"no WMATA key yet"}', { status: 503, headers });
  const out = { at: Date.now() };
  await Promise.all(Object.entries(WMATA).map(async ([name, [path, field, ttl]]) => {
    try {
      const r = await fetch('https://api.wmata.com/' + path, { headers: { api_key: env.WMATA_KEY }, signal: AbortSignal.timeout(6000), cf: { cacheTtlByStatus: { '200-299': ttl, '300-599': 0 }, cacheEverything: true } });
      if (!r.ok) return;
      out[name] = (await r.json())[field];
      // the predictions are as old as the copy that was cached
      if (name === 'predictions') out.at = Date.parse(r.headers.get('date')) || out.at;
    } catch (e) {}
  }));
  return new Response(JSON.stringify(out), { headers });
}
// Where one aircraft has been on its present flight, from FlyItalyADSB's daily track files (readsb
// trace format: seconds after "timestamp", lat, lon, altitude or "ground", speed, heading, flags).
async function track(request, env, url, headers) {
  if (request.headers.get('origin') !== SITE) return new Response('{"error":"not for this caller"}', { status: 403, headers });
  if (!env.FLYITALY_KEY) return new Response('{"error":"no flight key"}', { status: 503, headers });
  const hex = url.searchParams.get('hex') || '';
  if (!/^[0-9a-f]{6}$/.test(hex)) return new Response('{"error":"bad hex"}', { status: 400, headers });
  const day = t => new Date(t).toISOString().slice(0, 10);
  const get = async d => {
    try {
      const r = await fetch(`https://api.flyitalyadsb.com/v2/history/${hex}/${d}`, { headers: { 'X-Api-Key': env.FLYITALY_KEY, 'user-agent': 'metro-planes-relay' }, signal: AbortSignal.timeout(7000), cf: { cacheTtlByStatus: { '200-299': 60, '404': 60 }, cacheEverything: true } });
      if (!r.ok) return [];
      const j = await r.json();
      return (j.trace || []).map(p => [Math.round(j.timestamp + p[0]), p[1], p[2], p[3], p[6]]);
    } catch (e) { return []; }
  };
  let pts = await get(day(Date.now()));
  // the files turn over at midnight UTC, so a flight under way then starts in yesterday's
  if (!pts.length || pts[0][0] < Date.parse(day(Date.now())) / 1000 + 1800) pts = (await get(day(Date.now() - 864e5))).concat(pts);
  // only the flight it is on now: after the last new-leg mark, long silence or long stop on the ground
  let start = 0, down = null;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][4] & 2 || pts[i][0] - pts[i - 1][0] > 1200) { start = i; down = null; }
    if (pts[i][3] === 'ground') down ??= pts[i][0];
    else { if (down !== null && pts[i][0] - down > 240) start = i - 1; down = null; }
  }
  pts = pts.slice(start);
  const step = Math.max(1, Math.ceil(pts.length / 400));
  return new Response(JSON.stringify({ points: pts.filter((p, i) => i % step === 0 || i === pts.length - 1).map(p => p.slice(0, 4)) }), { headers });
}

// Every Metrobus WMATA can see, trimmed to what the map draws: [vehicle, lat, lng, route, headsign, minutes late, trip, direction, seconds since it was heard].
async function buses(request, env, url, headers) {
  if (request.headers.get('origin') !== SITE) return new Response('{"error":"not for this caller"}', { status: 403, headers });
  if (!env.WMATA_KEY) return new Response('{"error":"no WMATA key yet"}', { status: 503, headers });
  const ask = (path, ttl) => fetch('https://api.wmata.com/Bus.svc/json/' + path, { headers: { api_key: env.WMATA_KEY }, signal: AbortSignal.timeout(8000), cf: { cacheTtlByStatus: { '200-299': ttl, '300-599': 0 }, cacheEverything: true } });
  try {
    const route = url.searchParams.get('route');
    if (route !== null) { // the streets one route follows and its stops, which change only with the timetable
      if (!/^[A-Z0-9]{1,6}$/.test(route)) return new Response('{"error":"bad route"}', { status: 400, headers });
      const r = await ask('jRouteDetails?RouteID=' + route, 43200);
      if (!r.ok) return new Response(JSON.stringify({ error: 'WMATA ' + r.status }), { status: 502, headers });
      const j = await r.json(), line = d => (d?.Shape || []).map(p => [+p.Lat.toFixed(5), +p.Lon.toFixed(5)]);
      return new Response(JSON.stringify({ name: j.Name, shapes: [line(j.Direction0), line(j.Direction1)], stops: [j.Direction0, j.Direction1].map(d => (d?.Stops || []).map(p => [p.Name, +p.Lat.toFixed(5), +p.Lon.toFixed(5)])) }), { headers: { ...headers, 'cache-control': 'max-age=43200' } });
    }
    const r = await ask('jBusPositions', 8);
    if (!r.ok) return new Response(JSON.stringify({ error: 'WMATA ' + r.status }), { status: 502, headers });
    // WMATA gives times on Washington's clock, without saying so
    const now = Date.now(), east = now - Date.parse(new Date(now).toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' UTC');
    const list = (await r.json()).BusPositions.map(b => [b.VehicleID, b.Lat, b.Lon, b.RouteID, b.TripHeadsign, Math.round(b.Deviation), b.TripID, b.DirectionNum, Math.round((now - Date.parse(b.DateTime + 'Z') - east) / 1000)]);
    return new Response(JSON.stringify({ at: now, buses: list }), { headers: { ...headers, 'cache-control': 'max-age=5' } });
  } catch (e) { return new Response('{"error":"WMATA did not answer"}', { status: 502, headers }); }
}

export default {
  async fetch(request, env) {
    const headers = { 'access-control-allow-origin': SITE, 'content-type': 'application/json', 'cache-control': 'max-age=10' };
    if (new URL(request.url).pathname === '/wmata') return wmata(request, env, headers);
    const url = new URL(request.url);
    if (url.pathname === '/track') return track(request, env, url, headers);
    if (url.pathname === '/buses') return buses(request, env, url, headers);
    const tried = [];
    const ask = async (source, url, extra) => {
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'metro-planes-relay', ...extra }, signal: AbortSignal.timeout(5000), cf: { cacheTtlByStatus: { '200-299': 10, '300-599': 0 }, cacheEverything: true } });
        if (!r.ok) { tried.push(source + ' ' + r.status); return null; }
        const { ac } = await r.json();
        if (Array.isArray(ac)) return { source, ac };
      } catch (e) { tried.push(source + ' failed'); }
      return null;
    };
    // FlyItalyADSB takes its radius in kilometres, the others in nautical miles
    let got = (await Promise.all([
      env.FLYITALY_KEY && ask('flyitalyadsb', 'https://api.flyitalyadsb.com/v2/lat/38.9/lon/-77.03/dist/75', { 'X-Api-Key': env.FLYITALY_KEY }),
      ask('adsb.lol', 'https://api.adsb.lol/v2/point/38.9/-77.03/40'),
    ])).filter(Boolean);
    if (!got.length) got = [await ask('adsb.fi', 'https://opendata.adsb.fi/api/v3/lat/38.9/lon/-77.03/dist/40')].filter(Boolean);
    if (!got.length) return new Response(JSON.stringify({ error: 'no flight data', tried }), { status: 502, headers });
    // one record per aircraft, the most recently heard position
    const best = new Map();
    for (const { ac } of got) for (const a of ac) {
      const b = best.get(a.hex);
      if (!b || (a.seen_pos ?? 1e9) < (b.seen_pos ?? 1e9)) best.set(a.hex, a);
    }
    return new Response(JSON.stringify({ source: got.map(g => g.source).join('+'), ac: [...best.values()] }), { headers });
  },
};

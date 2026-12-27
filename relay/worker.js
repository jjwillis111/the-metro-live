// Relay for the DC Metro map (flights; at /wmata arrival predictions, alerts and elevator outages; at /buses live buses; at /rail MARC and VRE trains), deployed as the Cloudflare Worker "metro-planes".
// The flight feeds don't let a web page read them directly. A FlyItalyADSB key (the secret
// FLYITALY_KEY, never in this file) answers dependably but hears fewer aircraft around Washington
// than adsb.lol, so both are asked and their aircraft combined. adsb.fi is the spare (it refused
// Cloudflare with a 403 on 2026-12-24).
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
  if (!spare()) return new Response('{"error":"busy, live positions come first"}', { status: 429, headers });
  const get = async d => {
    extra();
    try {
      const r = await fetch(`https://api.flyitalyadsb.com/v2/history/${hex}/${d}`, { headers: { 'X-Api-Key': env.FLYITALY_KEY, 'user-agent': 'metro-planes-relay' }, signal: AbortSignal.timeout(7000), cf: { cacheTtlByStatus: { '200-299': 60, '404': 60 }, cacheEverything: true } });
      if (!r.ok) return r.status === 404 ? [] : null; // 404: nothing recorded that day
      const j = await r.json();
      return (j.trace || []).map(p => [Math.round(j.timestamp + p[0]), p[1], p[2], p[3], p[6]]);
    } catch (e) { return null; }
  };
  let pts = await get(day(Date.now()));
  // without today's file, yesterday's last flight would be passed off as this one
  if (!pts) return new Response('{"error":"flight record did not answer"}', { status: 502, headers });
  // the files turn over at midnight UTC, so a flight under way then starts in yesterday's
  if (!pts.length || pts[0][0] < Date.parse(day(Date.now())) / 1000 + 1800) pts = (await get(day(Date.now() - 864e5)) || []).concat(pts);
  // only the flight it is on now: after the last new-leg mark, long silence or long stop on the ground
  let start = 0, down = null;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][4] & 2 || pts[i][0] - pts[i - 1][0] > 1200) { start = i; down = null; }
    if (pts[i][3] === 'ground') down ??= pts[i][0];
    else { if (down !== null && pts[i][0] - down > 240) start = i - 1; down = null; }
  }
  pts = pts.slice(start);
  if (pts.length && Date.now() / 1000 - pts.at(-1)[0] > 1200) pts = []; // an earlier flight, not one under way
  const step = Math.max(1, Math.ceil(pts.length / 400));
  return new Response(JSON.stringify({ points: pts.filter((p, i) => i % step === 0 || i === pts.length - 1).map(p => p.slice(0, 4)) }), { headers });
}

// The flights seen under one flight number in the past week, with the airports each really left and reached
// (FlyItalyADSB's observed flights, CC BY-SA 4.0). Kept for a day: it only changes overnight.
const flownBy = new Map();
async function flights(request, env, url, headers) {
  if (request.headers.get('origin') !== SITE) return new Response('{"error":"not for this caller"}', { status: 403, headers });
  if (!env.FLYITALY_KEY) return new Response('{"error":"no flight key"}', { status: 503, headers });
  const cs = url.searchParams.get('cs') || '';
  if (!/^[A-Z]{3}[0-9A-Z]{1,5}$/.test(cs)) return new Response('{"error":"bad flight"}', { status: 400, headers });
  const kept = flownBy.get(cs);
  if (kept && Date.now() - kept.when < 864e5) return new Response(kept.body, { headers });
  if (!spare()) return new Response('{"error":"busy, live positions come first"}', { status: 429, headers });
  extra();
  try {
    const r = await fetch(`https://api.flyitalyadsb.com/v2/flights/callsign/${cs}?days=7`, { headers: { 'X-Api-Key': env.FLYITALY_KEY, 'user-agent': 'metro-planes-relay' }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) return new Response('{"error":"flight history did not answer"}', { status: 502, headers });
    const body = await r.text();
    if (flownBy.size > 500) flownBy.clear();
    flownBy.set(cs, { when: Date.now(), body });
    return new Response(body, { headers });
  } catch (e) { return new Response('{"error":"flight history did not answer"}', { status: 502, headers }); }
}

// Every Metrobus WMATA can see, trimmed to what the map draws: [vehicle, lat, lng, route, headsign, minutes late, trip, direction, seconds since it was heard].
async function buses(request, env, url, headers) {
  if (request.headers.get('origin') !== SITE) return new Response('{"error":"not for this caller"}', { status: 403, headers });
  if (!env.WMATA_KEY) return new Response('{"error":"no WMATA key yet"}', { status: 503, headers });
  const ask = (path, ttl) => fetch('https://api.wmata.com/Bus.svc/json/' + path, { headers: { api_key: env.WMATA_KEY }, signal: AbortSignal.timeout(8000), cf: { cacheTtlByStatus: { '200-299': ttl, '300-599': 0 }, cacheEverything: true } });
  try {
    // the stops around a spot ("lat,lng,metres"), handed on as they come
    const near = url.searchParams.get('near');
    if (near !== null && !/^3[89]\.\d{1,2},-7[67]\.\d{1,2},\d{3,5}$/.test(near)) return new Response('{"error":"bad place"}', { status: 400, headers });
    const [lat, lon, reach] = (near || '').split(',');
    const s = near && await ask('jStops?Lat=' + lat + '&Lon=' + lon + '&Radius=' + reach, 43200);
    if (s) return new Response(s.body, { status: s.ok ? 200 : 502, headers: { ...headers, 'cache-control': s.ok ? 'max-age=43200' : 'no-store' } });
    // today's trips on one route, each with the stops it makes: buses often run only part of a route
    const trips = url.searchParams.get('trips');
    if (trips !== null) {
      if (!/^[A-Z0-9]{1,6}$/.test(trips)) return new Response('{"error":"bad route"}', { status: 400, headers });
      const r = await ask('jRouteSchedule?IncludingVariations=true&RouteID=' + trips, 10800);
      return new Response(r.body, { status: r.ok ? 200 : 502, headers: { ...headers, 'cache-control': r.ok ? 'max-age=10800' : 'no-store' } });
    }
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

// FlyItalyADSB's free key allows 30 requests a minute and 300,000 a month, and Cloudflare was seen not
// to cache its answers. So this copy of the Worker keeps the live one for 9 seconds, shared by everyone
// looking, and stops asking for flight paths once 18 requests have gone out in the past minute.
let flyAsked;
const flySpent = [];
function flyUsed() {
  while (flySpent.length && flySpent[0] <= Date.now() - 60000) flySpent.shift();
  return flySpent.length;
}
// Live positions, asked every 10 seconds nonstop, would take 260,000 of the month's 300,000. So flight paths and
// past flights also share 1,000 a day (30,000 a month), and stop first. Counted by each copy of the Worker.
let extraDay, extras = 0;
const today = () => new Date().toISOString().slice(0, 10);
function spare() {
  if (extraDay !== today()) { extraDay = today(); extras = 0; }
  return flyUsed() < 18 && extras < 1000;
}
function extra() { extras++; flySpent.push(Date.now()); }

// adsb.lol allows 500 requests a day from one address without a key and 1,000 with its free key (the
// secret ADSBLOL_KEY, never in this file), so it is asked only every 2 minutes (720 a day at most, in each
// Cloudflare data center). It adds mainly planes parked at Reagan, which can wait that long. If
// FlyItalyADSB is down it is all there is, and is asked every 15 seconds until FlyItaly is back (the key
// allows 300 an hour, and repeated refusals can get it revoked, so after one it is left 10 minutes).
let lolAsked, lastLol; // this copy of the Worker's own latest ask, and its last good answer

// One feed's aircraft, or why there are none. Only status codes and error names go out, never a key.
async function feed(url, headers, ttl, hold = ttl) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'metro-planes-relay', ...headers }, signal: AbortSignal.timeout(5000), cf: { cacheTtlByStatus: { '200-299': ttl, '300-428': ttl, '429': hold, '430-599': ttl }, cacheEverything: true } });
    const out = { status: r.status, at: Date.parse(r.headers.get('date')) || Date.now(), cache: r.headers.get('cf-cache-status') };
    const left = r.headers.get('x-ratelimit-remaining');
    if (left !== null) out.left = +left;
    if (r.ok) {
      const { ac, now } = await r.json();
      // the feed's own time of the data, which a cached copy keeps
      if (now > 1e12) out.at = now; else if (now > 1e9) out.at = now * 1000;
      if (Array.isArray(ac)) out.ac = ac; else out.why = 'no aircraft list';
    } else out.why = r.status === 429 ? 'over its request limit' : 'refused';
    return out;
  } catch (e) { return { at: Date.now(), why: e.name === 'TimeoutError' ? 'timed out' : 'failed' }; }
}
const ageOf = f => Math.max(0, Math.round((Date.now() - f.at) / 1000));

// ── MARC and VRE trains ──
// Both publish GTFS-realtime, which is protocol buffers, and neither lets a web page read it. No key is needed. VRE asks
// not to be read more than about once a minute. (Amtrak's trains are read by the page itself, from Amtraker.)
const RAIL = {
  marc: ['https://mdotmta-gtfs-rt.s3.amazonaws.com/MARC+RT/marc-vp.pb', 'https://mdotmta-gtfs-rt.s3.amazonaws.com/MARC+RT/marc-tu.pb', 20],
  vre: ['https://gtfs.vre.org/containercdngtfsupload/VehiclePositionFeed', 'https://gtfs.vre.org/containercdngtfsupload/TripUpdateFeed', 55],
};
// one protocol buffer message as { field number: [values] }: whole numbers as numbers, everything else as bytes
function proto(b) {
  const out = {};
  let i = 0;
  const varint = () => { let v = 0n, s = 0n, c; do { c = b[i++]; v |= BigInt(c & 127) << s; s += 7n; } while (c & 128); return Number(BigInt.asIntN(64, v)); };
  while (i < b.length) {
    const tag = varint(), type = tag & 7;
    let v;
    if (type === 0) v = varint();
    else { const n = type === 2 ? varint() : type === 5 ? 4 : 8; v = b.subarray(i, i += n); }
    (out[Math.floor(tag / 8)] ??= []).push(v);
  }
  return out;
}
const sub = (m, f) => m?.[f] ? proto(m[f][0]) : undefined;
const text = (m, f) => m?.[f] ? new TextDecoder().decode(m[f][0]) : '';
const float = (m, f) => m?.[f] ? new DataView(m[f][0].buffer, m[f][0].byteOffset, 4).getFloat32(0, true) : null;
// [trip, route, lat, lng, bearing, metres a second, seconds since heard, seconds late, next stop, last stop, vehicle]
async function line([positions, updates, ttl]) {
  const read = async url => {
    const r = await fetch(url, { signal: AbortSignal.timeout(7000), cf: { cacheTtlByStatus: { '200-299': ttl, '300-599': 0 }, cacheEverything: true } });
    if (!r.ok) throw new Error(r.status);
    return (proto(new Uint8Array(await r.arrayBuffer()))[2] || []).map(proto);
  };
  const [vp, tu] = await Promise.all([read(positions), read(updates).catch(() => [])]);
  const now = Date.now() / 1000, trips = new Map();
  for (const e of tu) {
    const u = sub(e, 3);
    if (u) trips.set(text(sub(u, 1), 1), (u[2] || []).map(proto));
  }
  return vp.flatMap(e => {
    const v = sub(e, 4), p = sub(v, 2), t = sub(v, 1);
    if (!p) return [];
    const trip = text(t, 1), stops = trips.get(trip) || [];
    const when = s => (sub(s, 3) || sub(s, 2))?.[2]?.[0];
    const next = stops.find(s => when(s) > now);
    const late = (sub(next, 2) || sub(next, 3))?.[1]?.[0] ?? (next ? 0 : null);
    return [[trip, text(t, 5), float(p, 1), float(p, 2), float(p, 3), float(p, 5), v[5] ? Math.round(now - v[5][0]) : 0, late, text(next, 4), text(stops.at(-1), 4), text(sub(v, 8), 2) || text(sub(v, 8), 1)]];
  });
}
async function rail(request, headers) {
  if (request.headers.get('origin') !== SITE) return new Response('{"error":"not for this caller"}', { status: 403, headers });
  const out = { at: Date.now() };
  await Promise.all(Object.entries(RAIL).map(async ([name, feed]) => { try { out[name] = await line(feed); } catch (e) {} })); // one railroad's feed failing leaves the other
  return new Response(JSON.stringify(out), { headers });
}

export default {
  // GitHub's own timer runs the closures job only every few hours, so this Worker's cron trigger starts it on time.
  // Needs the secret GITHUB_TOKEN (fine-grained: this repository only, Actions read and write) and the trigger 11,41 * * * *.
  async scheduled(event, env) {
    if (!env.GITHUB_TOKEN) return;
    const r = await fetch('https://api.github.com/repos/jjwillis111/the-metro-live/actions/workflows/closures.yml/dispatches', {
      method: 'POST', body: '{"ref":"main"}',
      headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'metro-planes-relay' },
    });
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
  },
  async fetch(request, env) {
    const headers = { 'access-control-allow-origin': SITE, 'content-type': 'application/json', 'cache-control': 'max-age=10' };
    if (new URL(request.url).pathname === '/wmata') return wmata(request, env, headers);
    const url = new URL(request.url);
    if (url.pathname === '/rail') return rail(request, headers);
    if (url.pathname === '/track') return track(request, env, url, headers);
    if (url.pathname === '/flights') return flights(request, env, url, headers);
    if (url.pathname === '/buses') return buses(request, env, url, headers);
    // FlyItalyADSB takes its radius in kilometres, the others in nautical miles
    if (env.FLYITALY_KEY && !(flyAsked && Date.now() - flyAsked.when < 9000)) {
      const when = Date.now();
      flySpent.push(when);
      flyAsked = { when, answer: await feed('https://api.flyitalyadsb.com/v2/lat/38.9/lon/-77.03/dist/75', { 'X-Api-Key': env.FLYITALY_KEY }, 10) };
    }
    const fly = env.FLYITALY_KEY ? { ...flyAsked.answer } : { why: 'no key set' };
    if (fly.at) fly.age = ageOf(fly);
    const slow = !!fly.ac, ttl = slow ? 120 : 15;
    // Cloudflare's cache holds the pace; this copy of the Worker also keeps to it by itself.
    // Only a finished answer is kept: a Worker may not wait on another visitor's request.
    let answer = lolAsked && lolAsked.slow === slow && Date.now() - lolAsked.when < (lolAsked.answer.status === 429 ? 600 : ttl) * 1000 ? lolAsked.answer : null;
    if (!answer) {
      const when = Date.now();
      answer = await feed('https://api.adsb.lol/v2/point/38.9/-77.03/40' + (slow ? '' : '?live'), env.ADSBLOL_KEY ? { 'x-api-key': env.ADSBLOL_KEY } : {}, ttl, slow ? ttl : 600);
      lolAsked = { slow, when, answer };
    }
    const lol = { ...answer };
    lol.age = ageOf(lol);
    const feeds = { flyitalyadsb: fly, 'adsb.lol': lol };
    lol.key = !!env.ADSBLOL_KEY;
    if (lol.ac) lastLol = { at: lol.at, ac: lol.ac };
    else if (lastLol && Date.now() - lastLol.at < 600000) {
      lol.ac = lastLol.ac;
      lol.age = ageOf(lastLol);
    }

    // one record per aircraft, the most recently heard position
    const best = new Map(), heard = new Map(), used = [];
    const take = (a, seen) => {
      if (best.has(a.hex) && seen >= heard.get(a.hex)) return false;
      best.set(a.hex, a); heard.set(a.hex, seen); return true;
    };
    if (fly.ac) {
      used.push('flyitalyadsb');
      // a shared copy's planes in the air were heard that much longer ago, which the map carries them forward by
      for (const a of fly.ac) take(!fly.age || a.alt_baro === 'ground' || a.seen_pos === undefined ? a : { ...a, seen_pos: a.seen_pos + fly.age }, (a.seen_pos ?? 1e9) + fly.age);
    }
    if (lol.ac) {
      let added = 0, left = 0;
      for (const a of lol.ac) {
        // From the slow or an old copy, only planes on the ground: one in the air would stand still, jump or blink.
        // A parked plane keeps the "seen" it had when fetched, or the map would drop it between copies.
        if ((slow || lol.age > 15) && a.alt_baro !== 'ground') { if (!best.has(a.hex)) left++; continue; }
        if (take(a, (a.seen_pos ?? 1e9) + lol.age)) added++;
      }
      if (added) used.push('adsb.lol');
      lol.added = added;
      lol.airborneLeftOut = left;
    }
    if (!used.length) {
      const fi = feeds['adsb.fi'] = await feed('https://opendata.adsb.fi/api/v3/lat/38.9/lon/-77.03/dist/40', {}, 10);
      if (fi.ac) { used.push('adsb.fi'); for (const a of fi.ac) take(a, a.seen_pos ?? 1e9); }
    }
    for (const f of Object.values(feeds)) { delete f.at; if (f.ac) { f.planes = f.ac.length; delete f.ac; } }
    if (!used.length) return new Response(JSON.stringify({ error: 'no flight data', feeds }), { status: 502, headers });
    return new Response(JSON.stringify({ source: used.join('+'), feeds, ac: [...best.values()] }), { headers });
  },
};

// Relay for the Planes switch on the DC Metro map, deployed as the Cloudflare Worker "metro-planes".
// The flight feeds don't let a web page read them directly. On 2026-12-24 a FlyItalyADSB key (the
// secret FLYITALY_KEY, never in this file) answered dependably but heard fewer aircraft around
// Washington than adsb.lol, and adsb.lol answers from Cloudflare only while its daily quota lasts
// (500 per address, shared with other Workers). So both are asked and their aircraft combined.
// adsb.fi is the spare (it refused Cloudflare with a 403 that day).
const SITE = 'https://jjwillis111.github.io';
export default {
  async fetch(request, env) {
    const headers = { 'access-control-allow-origin': SITE, 'content-type': 'application/json', 'cache-control': 'max-age=10' };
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

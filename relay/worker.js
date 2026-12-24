// Relay for the Planes switch on the DC Metro map, deployed as the Cloudflare Worker "metro-planes".
// The flight feeds don't let a web page read them directly. On 2026-12-24, from Cloudflare,
// adsb.fi refused (403) and adsb.lol answered only while its daily quota (500 per address,
// shared with other Workers) lasted. A free FlyItalyADSB key, saved as the secret FLYITALY_KEY
// (never in this file), is tried first, then an airplanes.live key in AIRPLANES_KEY if there is one.
const SITE = 'https://jjwillis111.github.io';
export default {
  async fetch(request, env) {
    const headers = { 'access-control-allow-origin': SITE, 'content-type': 'application/json', 'cache-control': 'max-age=10' };
    const skies = [['adsb.fi', 'https://opendata.adsb.fi/api/v3/lat/38.9/lon/-77.03/dist/40'], ['adsb.lol', 'https://api.adsb.lol/v2/point/38.9/-77.03/40']];
    if (env.AIRPLANES_KEY) skies.unshift(['airplanes.live', 'https://api.airplanes.live/v2/point/38.9/-77.03/40', { 'X-API-Key': env.AIRPLANES_KEY }]);
    // same record format as the others; this one takes its radius in kilometres
    if (env.FLYITALY_KEY) skies.unshift(['flyitalyadsb', 'https://api.flyitalyadsb.com/v2/lat/38.9/lon/-77.03/dist/75', { 'X-Api-Key': env.FLYITALY_KEY }]);
    const tried = [];
    for (const [source, url, extra] of skies) {
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'metro-planes-relay', ...extra }, cf: { cacheTtlByStatus: { '200-299': 10, '300-599': 0 }, cacheEverything: true } });
        if (!r.ok) { tried.push(source + ' ' + r.status); continue; }
        const { ac } = await r.json();
        if (Array.isArray(ac)) return new Response(JSON.stringify({ source, ac }), { headers });
      } catch (e) { tried.push(source + ' failed'); }
    }
    return new Response(JSON.stringify({ error: 'no flight data', tried }), { status: 502, headers });
  },
};

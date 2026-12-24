// A small relay for the Planes switch, run as a free Cloudflare Worker.
// The flight feeds don't let a web page read them directly, so this fetches them and says the site may.
const SITE = 'https://jjwillis111.github.io';
const SKIES = [
  ['adsb.fi', 'https://opendata.adsb.fi/api/v3/lat/38.9/lon/-77.03/dist/40'],
  ['adsb.lol', 'https://api.adsb.lol/v2/point/38.9/-77.03/40'],
];
export default {
  async fetch(request) {
    const headers = { 'access-control-allow-origin': SITE, 'content-type': 'application/json', 'cache-control': 'max-age=5' };
    for (const [source, url] of SKIES) {
      try {
        // every visitor in the same 5 seconds shares one request to the feed
        const r = await fetch(url, { cf: { cacheTtl: 5, cacheEverything: true } });
        if (!r.ok) continue;
        const { ac } = await r.json();
        if (Array.isArray(ac)) return new Response(JSON.stringify({ source, ac }), { headers });
      } catch {}
    }
    return new Response('{"error":"no flight data"}', { status: 502, headers });
  },
};

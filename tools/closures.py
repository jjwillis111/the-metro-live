#!/usr/bin/env python3
"""Collects DC street closures into closures.json for the map. Run by .github/workflows/closures.yml.

Two sources:
  police: MPD traffic advisories (mpdc.dc.gov), which name the streets and hours for events
  permits: DDOT occupancy permits for events that close the street (dates only, no hours)
Neither is complete. Park Police, Capitol Police and sudden closures may appear in neither, so the
map must never say that a street is open, only that no closure is listed.

python3 tools/closures.py OUT.json        needs only the standard library
tools/streets.json is DC's named streets from Overture Maps (OpenStreetMap), delta coded at 1e-5 degrees.
"""
import datetime as dt, heapq, html, json, math, os, re, sys, urllib.parse, urllib.request
from collections import defaultdict
from zoneinfo import ZoneInfo

ET = ZoneInfo('America/New_York')
MPD = 'https://mpdc.dc.gov'
TOPS = 'https://maps2.dcgis.dc.gov/dcgis/rest/services/DDOT/TOPS/MapServer/1/query'
AHEAD = 14  # days to look ahead
QUADS = {'nw': 'Northwest', 'ne': 'Northeast', 'sw': 'Southwest', 'se': 'Southeast'}
SUFFIX = {'st': 'street', 'str': 'street', 'streets': 'street', 'ave': 'avenue', 'av': 'avenue', 'avenues': 'avenue', 'rd': 'road',
          'roads': 'road', 'dr': 'drive', 'drives': 'drive', 'pl': 'place', 'cir': 'circle', 'sq': 'square', 'blvd': 'boulevard',
          'ter': 'terrace', 'ct': 'court', 'pkwy': 'parkway', 'ln': 'lane', 'hwy': 'highway'}
KINDS = 'street avenue road drive place circle square boulevard terrace court parkway lane highway plaza way alley bridge'.split()


def get(url, tries=3):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; street-closures-map)'})
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:
            err = e
    raise err


# ── Streets ──────────────────────────────────────────────────────────
def metres(a, b):
    return math.hypot((a[0] - b[0]) * 1.1132, (a[1] - b[1]) * 1.1132 * .7785)  # points are in 1e-5 degrees


class Streets:
    def __init__(self, path):
        self.lines = defaultdict(dict)  # 'pennsylvania avenue' -> {'nw': [lines]}
        for name, ls in json.load(open(path)).items():
            *words, quad = name.split()
            q = next(k for k, v in QUADS.items() if v == quad)
            out = []
            for a in ls:
                p = [(a[0], a[1])]
                for i in range(2, len(a), 2):
                    p.append((p[-1][0] + a[i], p[-1][1] + a[i + 1]))
                out.append(p)
            self.lines[self.key(' '.join(words))].setdefault(q, []).extend(out)

    @staticmethod
    def key(name):
        w = re.sub(r"[.'’]", '', name.lower())
        w = re.sub(r'[^a-z0-9]+', ' ', w).split()
        w = [SUFFIX.get(x, x) if i else x for i, x in enumerate(w)]
        return ' '.join({'eye': 'i'}.get(x, x) if i == 0 and len(w) == 2 else x for i, x in enumerate(w))

    def graph(self, name, quads):
        g, ends = defaultdict(list), []
        for q in quads:
            for l in self.lines.get(name, {}).get(q, []):
                ends += [l[0], l[-1]]
                for a, b in zip(l, l[1:]):
                    d = metres(a, b)
                    g[a].append((b, d)); g[b].append((a, d))
        ends = list(set(ends))
        for i, a in enumerate(ends):  # step across the small gaps at circles and jogs
            for b in ends[i + 1:]:
                d = metres(a, b)
                if d < 70:
                    g[a].append((b, d * 2 + 5)); g[b].append((a, d * 2 + 5))
        return g

    def meets(self, g, name, quads):
        """Nodes of the graph where the cross street meets it."""
        cross = [p for q in quads for l in self.lines.get(name, {}).get(q, []) for p in l]
        if not cross:
            return []
        for near in (3, 30, 80):
            hit = [n for n in g if any(abs(n[0] - c[0]) < 100 and metres(n, c) <= near for c in cross)]
            if hit:
                return hit
        return []

    def path(self, g, a, b):
        todo, best, back = [(0, n) for n in a], {n: 0 for n in a}, {}
        heapq.heapify(todo); goal = set(b)
        while todo:
            d, n = heapq.heappop(todo)
            if d > best[n]:
                continue
            if n in goal and d > 0:
                out = [n]
                while n in back:
                    n = back[n]; out.append(n)
                return d, out[::-1]
            for m, w in g[n]:
                if d + w < best.get(m, 1e18):
                    best[m] = d + w; back[m] = n; heapq.heappush(todo, (d + w, m))
        return None

    def between(self, street, a, b, quads):
        """The stretch of street from cross street a to cross street b."""
        for qs in ([q for q in quads if q], list(QUADS)):
            if not qs:
                continue
            g = self.graph(street, qs)
            if not g:
                continue
            A, B = self.meets(g, a, qs), self.meets(g, b, qs)
            A, B = [n for n in A if n not in B] or A, [n for n in B if n not in A] or B
            got = A and B and self.path(g, A, B)
            if got and got[0] < 5000:
                return got[1]
        return None

    def around(self, street, quad, at, half):
        """The stretch of street reaching half metres each way from a point on it."""
        g = self.graph(street, [quad])
        if not g:
            return None
        near = min(g, key=lambda n: metres(n, at))
        if metres(near, at) > 150:
            return None
        line = min((l for l in self.lines[street][quad]), key=lambda l: min(metres(p, at) for p in l))
        far = [n for n in g if metres(n, at) <= half]
        if len(far) < 2:
            return line
        a = max(far, key=lambda n: metres(n, at))
        b = max(far, key=lambda n: metres(n, a))
        got = self.path(g, [a], [b])
        return got[1] if got else line


def degrees(line):
    return [[round(a / 1e5, 5), round(b / 1e5, 5)] for a, b in line]


# ── Reading an advisory ──────────────────────────────────────────────
MONTHS = 'january february march april may june july august september october november december'.split()
MONTH = r'(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?'
DATE = re.compile(MONTH + r'\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?', re.I)
TIME = re.compile(r'\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b\.?|\b(noon|midnight)\b', re.I)
QUAD = re.compile(r'\b([NS])\.?\s?([EW])\b\.?', re.I)
KIND = re.compile(r'\b(' + '|'.join(KINDS + [k for k in SUFFIX]) + r')\b', re.I)


def lines_of(page):
    page = re.sub(r'(?is)<(script|style|nav|header|footer)\b.*?</\1>', ' ', page)
    m = re.search(r'(?is)<div[^>]*class="[^"]*field-name-body[^"]*".*', page)
    page = m.group(0) if m else page
    page = re.sub(r'(?i)<br\s*/?>|</(p|li|h\d|div|tr|ul|ol)>', '\n', page)
    text = html.unescape(re.sub(r'<[^>]+>', '', page)).replace('\xa0', ' ')
    return [x for x in (re.sub(r'\s+', ' ', l).strip(' •·*-–\t') for l in text.split('\n')) if x]


def dates_in(s, near):
    out = []
    for m in DATE.finditer(s):
        mon = next(i for i, n in enumerate(MONTHS, 1) if n.startswith(m[1].lower()[:3]))
        try:
            d = dt.date(int(m[3] or near.year), mon, int(m[2]))
        except ValueError:
            continue
        if not m[3] and (d - near).days < -180:
            d = d.replace(year=d.year + 1)
        out.append((m.start(), d))
    return out


def times_in(s):
    out = []
    for m in TIME.finditer(s):
        if m[4]:
            t = dt.time(12 if m[4].lower() == 'noon' else 0, 0)
        else:
            h, n = int(m[1]), int(m[2] or 0)
            if not 1 <= h <= 12 or n > 59:
                continue
            t = dt.time(h % 12 + (12 if m[3].lower() == 'p' else 0), n)
        out.append((m.start(), t))
    return out


def window(s, near, event):
    """Start and end from a heading such as 'Friday, Apr 17 at 7:00 p.m. to Sunday, Apr 19 at 4:00 a.m.'"""
    days, hours = dates_in(s, near), times_in(s)
    if len(hours) < 2:
        return None
    a, b = hours[0], hours[-1]
    d0 = days[0][1] if days else event
    if not d0:
        return None
    d1 = days[-1][1] if days else d0
    start, end = dt.datetime.combine(d0, a[1], ET), dt.datetime.combine(d1, b[1], ET)
    if end <= start:
        end += dt.timedelta(days=1)
    return (start, end) if start < end else None


def split_street(s):
    """'Pennsylvania Avenue between 3rd and 7th Streets, NW' -> list of (street, from, to, quads)"""
    s = re.sub(r'\([^)]*\)', ' ', s)
    s = re.sub(r'\b(upper|lower|the|both directions of|(?:north|south|east|west)bound(?: lanes?)?(?: of)?)\b', ' ', s, flags=re.I)
    quads = [(m[1] + m[2]).lower() for m in QUAD.finditer(s)]
    s = re.sub(r'\s+', ' ', QUAD.sub('', s)).strip(' ,;.:')
    block = re.search(r'\b(\d+)(?:00)?\s+block\s+of\s+(.+)', s, re.I)
    m = re.match(r'(.+?),?\s+(?:from|between)\s+(.+)', s, re.I) or re.match(r'(.+?),\s*(.+)', s)
    if block or not m or not KIND.search(s):
        return []
    left, rest = m[1], m[2]
    ends = re.split(r'\s+(?:to|and|&|through|until|thru)\s+', rest, maxsplit=1, flags=re.I)
    if len(ends) != 2:
        return []
    clean = lambda x: re.sub(r'\s+', ' ', re.split(r'[,;/(]', x)[0]).strip(' .')
    a, b = clean(ends[0]), clean(ends[1])
    kind = lambda x: (KIND.findall(x) or [''])[-1]
    if not kind(b):
        b += ' ' + (kind(a) or 'Street')
    if not kind(a):
        a += ' ' + kind(b)
    names = [x.strip() for x in re.split(r',\s*(?:and\s+)?|\s+and\s+|\s*&\s*', left.split('/')[0]) if x.strip()]
    if not names or len(names) > 8:
        return []
    k = kind(names[-1])
    if not k:
        return []
    single = lambda x: re.sub(r'\b(Street|Avenue|Road|Drive)s\b', r'\1', x)
    return [tuple(single(x) for x in (n if kind(n) else n + ' ' + k, a, b)) + (quads,) for n in names]


def read_advisory(page, title, url, posted, streets):
    out, missed, event, now = [], [], None, None
    for s in lines_of(page):
        low = s.lower()
        if re.search(r'motorists could encounter|may be affected|all street closures|for timely traffic', low):
            now = None
            continue
        head = len(times_in(s)) >= 2 or re.search(r'following|emergency no parking', low)
        got = [] if head and low.endswith(':') else split_street(s) if len(s) < 170 else []
        if head and not got:
            shut = re.search(r'clos(ed|ure|ing)', low)
            when = window(s, posted, event)
            if when:
                now = {'when': when}
            if now is not None:
                now = {**now, 'shut': bool(shut), 'soft': 'intermittent' if 'intermittent' in low else 'local' if re.search(r'local traffic|thru traffic|through traffic', low) else ''}
            continue
        if got and now and now.get('shut'):
            for street, a, b, quads in got:
                key = streets.key
                line = streets.between(key(street), key(a), key(b), quads)
                q = (quads or ['nw'])[0].upper()
                rec = {'src': 'police', 'title': title, 'url': url, 'street': street, 'from': a, 'to': b, 'quad': q,
                       'start': now['when'][0].isoformat(), 'end': now['when'][1].isoformat()}
                if now['soft']:
                    rec['soft'] = now['soft']
                if line:
                    rec['line'] = degrees(line)
                out.append(rec)
        elif now and now.get('shut') and KIND.search(s) and len(s) < 170:
            missed.append(s)
        if not event:
            d = [x for _, x in dates_in(s, posted) if x >= posted]
            if d:
                event = d[0]
    return out, missed


def police(streets, pages=2, since=None):
    today = dt.datetime.now(ET).date()
    found, seen = [], set()
    for n in range(pages):
        page = get(f'{MPD}/newsroom?' + urllib.parse.urlencode({'keys': 'traffic advisory', 'sort_by': 'field_date_value', 'sort_order': 'DESC', 'page': n}))
        for m in re.finditer(r'(?is)<a[^>]+href="((?:https://mpdc\.dc\.gov)?/release/[^"]+)"[^>]*>(.*?)</a>', page):
            url = urllib.parse.urljoin(MPD, html.unescape(m[1]))
            name = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', m[2]))).strip()
            if url in seen or not re.search(r'traffic|closure', name, re.I):
                continue
            seen.add(url)
            around = re.sub(r'<[^>]+>', ' ', page[max(0, m.start() - 500):m.end() + 500])
            found.append((url, name, around))
    if not found:
        raise RuntimeError('no advisories in the newsroom list')
    out, missed = [], []
    for url, name, around in found:
        page = get(url)
        lines = lines_of(page)
        stamp = [d for l in lines[:6] for _, d in dates_in(l, today)]
        posted = stamp[0] if stamp else today
        title = re.sub(r'(?i)^\W*(updated?\W+)?traffic advisory\W*', '', name) or 'Special Event'
        got, bad = read_advisory(page, title, url, posted, streets)
        out += got; missed += [{'url': url, 'text': b} for b in bad]
        if os.environ.get('DUMP'):
            DUMPED.append({'url': url, 'name': name, 'posted': str(posted), 'lines': lines[:120], 'got': [{k: v for k, v in g.items() if k not in ('title', 'url')} for g in got], 'missed': bad})
    return out, missed


DUMPED = []


def permits(streets):
    today = dt.datetime.now(ET).date()
    kinds = "'Parade','Marathon','City Event','Other Special Events','After-Hours Activities'"
    q = {'where': f"IsRoadClosed='Y' AND Status='ISSUED' AND EventTypeDescription IN ({kinds}) AND ExpirationDate>=DATE '{today}'",
         'outFields': 'TrackingNumber,EventTypeDescription,OtherEventType,WorkLocationFullAddress,EffectiveDate,ExpirationDate,Latitude,Longitude',
         'returnGeometry': 'false', 'resultRecordCount': '1000', 'f': 'json'}
    got = json.loads(get(TOPS + '?' + urllib.parse.urlencode(q)))
    if 'features' not in got:
        raise RuntimeError(str(got)[:300])
    out = []
    for f in got['features']:
        a = f['attributes']
        m = re.match(r'(\d+)\s*-\s*(\d+)\s+BLOCK OF\s+(.+?)\s+(NW|NE|SW|SE)\b', a['WorkLocationFullAddress'] or '', re.I)
        if not m or not a['Latitude']:
            continue
        d0, d1 = (dt.datetime.fromtimestamp(a[k] / 1000, dt.timezone.utc).date() for k in ('EffectiveDate', 'ExpirationDate'))
        street = re.sub(r"[A-Za-z]+", lambda w: w[0].capitalize(), m[3].lower())
        street = re.sub(r'(\d)(St|Nd|Rd|Th)\b', lambda w: w[1] + w[2].lower(), street)
        blocks = max(1, round((int(m[2]) - int(m[1]) + 1) / 100))
        line = streets.around(streets.key(street), m[4].lower(), (round(a['Latitude'] * 1e5), round(a['Longitude'] * 1e5)), 75 * blocks)
        rec = {'src': 'permit', 'title': (a['OtherEventType'] or a['EventTypeDescription']).strip(), 'permit': str(a['TrackingNumber']), 'street': street,
               'block': f'{m[1]} to {m[2]} Block', 'quad': m[4].upper(), 'start': dt.datetime.combine(d0, dt.time(0), ET).isoformat(),
               'end': dt.datetime.combine(d1, dt.time(23, 59), ET).isoformat()}
        if line:
            rec['line'] = degrees(line)
        out.append(rec)
    return out, []


def main(path):
    now = dt.datetime.now(ET)
    streets = Streets(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'streets.json'))
    try:
        old = json.load(open(path))
    except Exception:
        old = {}
    out = {'updated': now.isoformat(timespec='seconds'), 'sources': {}, 'closures': [], 'unread': []}
    for name, run in (('police', lambda: police(streets, int(os.environ.get('PAGES', 2)))), ('permit', lambda: permits(streets))):
        try:
            got, missed = run()
            out['sources'][name] = {'ok': True, 'checked': out['updated']}
        except Exception as e:  # keep what was last read, with its own time, so the map can say how old it is
            print(name, 'failed:', repr(e))
            got, missed = [c for c in old.get('closures', []) if c['src'] == name], []
            out['sources'][name] = {**old.get('sources', {}).get(name, {}), 'ok': False, 'why': repr(e)[:200]}
        print(name, len(got), 'read,', len(missed), 'not understood')
        out['closures'] += got
        out['unread'] += missed
    soon = now + dt.timedelta(days=AHEAD)
    seen, keep = set(), []
    for c in sorted(out['closures'], key=lambda c: c['start']):
        k = (c['src'], c['street'], c.get('from'), c.get('to'), c.get('block'), c['quad'], c['start'], c['end'])
        if k in seen or dt.datetime.fromisoformat(c['end']) < now or dt.datetime.fromisoformat(c['start']) > soon:
            continue
        seen.add(k); keep.append(c)
    out['closures'] = keep
    out['unread'] = out['unread'][:40]
    json.dump(out, open(path, 'w'), separators=(',', ':'))
    if DUMPED:
        json.dump(DUMPED, open(os.path.join(os.path.dirname(path) or '.', 'samples.json'), 'w'), indent=1)
    print(len(keep), 'closures now or in the next', AHEAD, 'days')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'closures.json')

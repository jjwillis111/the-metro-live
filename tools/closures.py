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
          'ter': 'terrace', 'ct': 'court', 'pkwy': 'parkway', 'ln': 'lane', 'hwy': 'highway', 'avenu': 'avenue', 'steet': 'street'}
ORDINAL = dict(zip('first second third fourth fifth sixth seventh eighth ninth tenth'.split(), '1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th'.split()))
SAME = {'mlk': 'martin luther king', 'eye': 'i'}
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
        w = ' '.join(SAME.get(ORDINAL.get(x, x) if len(w) == 2 else x, ORDINAL.get(x, x) if len(w) == 2 else x) for x in w)
        return re.sub(r'^rock creek parkway$', 'rock creek and potomac parkway', re.sub(r'(luther king) jr\b', r'\1 junior', w))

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
                if d < 140:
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
        named = [q for q in quads if q] or list(QUADS)
        for qs in (named, list(QUADS)):
            g = self.graph(street, qs)
            A, B = self.meets(g, a, qs), self.meets(g, b, qs)
            A, B = [n for n in A if n not in B] or A, [n for n in B if n not in A] or B
            if not A or not B:
                continue
            got = self.path(g, A, B) or self.path(self.shared(g, A + B, qs), A, B)
            if not got or got[0] > 9000:
                continue
            line = got[1]
            # the quadrant in the notice has to be right, and the way there has to be fairly direct
            home = {p for q in named for l in self.lines.get(street, {}).get(q, []) for p in l}
            long = sum(metres(p, q) for p, q in zip(line, line[1:]))
            if (not home or any(metres(p, q) < 600 for p in line for q in home)) and long < 1.7 * metres(line[0], line[-1]) + 150:
                return line
        return None

    def shared(self, g, around, quads):
        """Some streets run along another for a while, as Constitution Avenue does on Pennsylvania Avenue."""
        out = defaultdict(list, {k: list(v) for k, v in g.items()})
        lo = [min(p[i] for p in around) - 300 for i in (0, 1)]
        hi = [max(p[i] for p in around) + 300 for i in (0, 1)]
        inside = lambda p: lo[0] < p[0] < hi[0] and lo[1] < p[1] < hi[1]
        for by in self.lines.values():
            for q in quads:
                for l in by.get(q, []):
                    for a, b in zip(l, l[1:]):
                        if inside(a) and inside(b):
                            d = metres(a, b) * 3
                            out[a].append((b, d)); out[b].append((a, d))
        return out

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
    """(start, end, hours known) from a heading such as 'Friday, Apr 17 at 7:00 p.m. to Sunday, Apr 19 at 4:00 a.m.'"""
    days, hours = dates_in(s, near), times_in(s)
    d0 = days[0][1] if days else event
    if not d0 or not (days or len(hours) >= 2):
        return None
    d1 = days[-1][1] if days else d0
    first, last = dt.time(0), dt.time(23, 59)
    if len(hours) >= 2:
        first, last = hours[0][1], hours[-1][1]
    elif hours and len(days) >= 2:  # 'from Nov 1 at 11:30 p.m. through Dec 29'
        if hours[0][0] < days[-1][0]:
            first = hours[0][1]
        else:
            last = hours[0][1]
    start, end = dt.datetime.combine(d0, first, ET), dt.datetime.combine(d1, last, ET)
    if end <= start:
        end += dt.timedelta(days=1)
    return (start, end, len(hours) >= 2) if start < end else None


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


def softness(low):
    """Closures that don't shut the street to everyone all the time."""
    if 'intermittent' in low:
        return 'intermittent'
    if re.search(r'(local|thru|through) traffic', low):
        return 'local'
    if re.search(r'\b(curb|lanes?) only|travel lane|\blanes?\b.*\bof\b', low):
        return 'partial'
    return ''


def each_day(start, end):
    """'Aug 3 through Aug 7, nightly from 8 p.m. to 6 a.m.' is one closure a night."""
    out, day = [], start.date()
    while day <= end.date() and len(out) < 60:
        a, b = dt.datetime.combine(day, start.timetz()), dt.datetime.combine(day, end.timetz())
        out.append((a, b if b > a else b + dt.timedelta(days=1)))
        day += dt.timedelta(days=1)
    return out


SMALL = {'a', 'an', 'and', 'at', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'by', 'from', 'x'}


def headline(s):
    if s.upper() == s and len(s) > 12:
        s = s.lower()
    w = s.split()
    return ' '.join(x if i and x.lower() in SMALL else x[:1].upper() + x[1:] for i, x in enumerate(w))


def reason(title, intro):
    """Why the streets are closed, as named by the notice. Its first sentence often says more than its title:
    'Special Events' can turn out to be 'the Turnstile concert'. None if the police don't say."""
    vague = re.fullmatch(r'(?i)\W*(special events?( in the district of columbia)?|movie detail|event)\W*', title)
    if re.search(r'(?i)\bfilming\b', intro):
        return 'Filming'
    last = [m.end() for m in DATE.finditer(intro.split(' will ')[0])]
    m = re.match(r'(?i)[\s,]*(?:the\s+)?(.{4,110}?)\s+(?:will take place|will be (?:held|occurring)|is scheduled)', intro[last[-1] if last else 0:])
    name = m and re.sub(r'(?i)\s+(set-?up, event,? and breakdown|setup and event)$', '', m[1])
    if name and not re.match(r'(?i)(an?|there)\s', name):
        return headline(name)
    return None if vague else headline(title)


def read_advisory(page, title, url, posted, streets):
    out, missed, event, now = [], [], None, None
    for s in lines_of(page):
        low = s.lower()
        if re.search(r'motorists could encounter|all street closures|for timely traffic', low):
            now = None
            continue
        own = re.match(r'(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\s+)?' + MONTH + r'\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+20\d\d)?\s*[–—:-]+\s*(?=\S)', s, re.I)
        body = s[own.end():] if own else s
        body = re.sub(r'(?i)\b(to|from|and)(?=\d)', r'\1 ', re.sub(r'(?i)\bnorthbound travel lanes? on|\bsouthbound travel lanes? on', '', body))
        head = not own and (len(times_in(s)) >= 2 or re.search(r'\bfollowing\b|emergency no parking', low))
        got = [] if head and re.search(r':$|following', low) else split_street(body) if len(s) < 170 else []
        if head and not got:
            when = None if re.search(r'previously closed|remain closed', low) else window(s, posted, event)
            now = when and {'when': when, 'shut': bool(re.search(r'\b(closed|closures?|closing)\b', low)) and not re.search(r'(curb|parking) lanes', low),
                            'soft': softness(low).replace('partial', ''), 'daily': bool(re.search(r'\b(daily|nightly|each (day|night)|every (day|night))\b', low))}
            if not when and re.search(r'\bclosed\b', low):
                missed.append(s)
        elif got and now and now['shut']:
            start, end, hours = now['when']
            if own:
                d = dates_in(s, posted)[0][1]
                end, start = dt.datetime.combine(d, end.timetz()), dt.datetime.combine(d, start.timetz())
                end += dt.timedelta(days=end <= start)
            spans = each_day(start, end) if now['daily'] and hours else [(start, end)]
            for street, a, b, quads in got:
                line = streets.between(streets.key(street), streets.key(a), streets.key(b), quads)
                for start, end in spans:
                    rec = {'src': 'police', 'title': title, 'url': url, 'street': street, 'from': a, 'to': b, 'quad': (quads or ['nw'])[0].upper(),
                           'start': start.isoformat(), 'end': end.isoformat()}
                    if not hours:
                        rec['days'] = 1  # only dates were given
                    if softness(low) or now['soft']:
                        rec['soft'] = softness(low) or now['soft']
                    if line:
                        rec['line'] = degrees(line)
                    out.append(rec)
        elif now and now['shut'] and KIND.search(s) and len(s) < 170:
            missed.append(s)
        if not event:
            d = [x for _, x in dates_in(s, posted) if x >= posted]
            if d:
                event = d[0]
    return out, missed


def police(streets, pages=2):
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
            found.append((url, name))
    if not found:
        raise RuntimeError('no advisories in the newsroom list')
    out, missed, newer = [], [], set()
    for url, name in found:
        page = get(url); READ.append(url)
        lines = lines_of(page)
        stamp = [d for l in lines[:6] for _, d in dates_in(l, today)]
        posted = stamp[0] if stamp else today
        title = re.sub(r'(?i)^\W*(updated?\W+)?traffic advisory\W*', '', name) or 'Special Event'
        why = reason(title, lines[0] if lines else '')
        same = Streets.key(title)
        if same in newer:  # replaced by an updated notice
            continue
        if re.search(r'(?i)\bupdate', name):
            newer.add(same)
        got, bad = read_advisory(page, why or 'Special Event', url, posted, streets)
        if not why:
            for g in got:
                g['unnamed'] = 1
        out += got; missed += [{'url': url, 'text': b} for b in bad]
        if os.environ.get('DUMP'):
            DUMPED.append({'url': url, 'name': name, 'posted': str(posted), 'lines': lines[:120], 'got': [{k: v for k, v in g.items() if k not in ('title', 'url')} for g in got], 'missed': bad})
    return out, missed


DUMPED, READ = [], []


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
        rec = {'src': 'permit', 'title': headline((a['OtherEventType'] or a['EventTypeDescription']).strip()), 'permit': str(a['TrackingNumber']), 'street': street,
               'block': f'{m[1]} to {m[2]} Block', 'quad': m[4].upper(), 'start': dt.datetime.combine(d0, dt.time(0), ET).isoformat(),
               'end': dt.datetime.combine(d1, dt.time(23, 59), ET).isoformat(), 'days': 1}
        if line:
            rec['line'] = degrees(line)
        out.append(rec)
    return out, []


def told(permit, p):
    """The police notice already covers this permit, with better hours."""
    if p['src'] != 'police' or 'line' not in p or 'line' not in permit or Streets.key(p['street']) != Streets.key(permit['street']):
        return False
    if p['end'] < permit['start'] or p['start'] > permit['end'] or p['end'] < dt.datetime.now(ET).isoformat():
        return False
    at = lambda n: (n[0] * 1e5, n[1] * 1e5)
    mid = at(permit['line'][len(permit['line']) // 2])
    return any(metres(mid, at(n)) < 90 for n in p['line'])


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
            if name == 'police':  # long closures whose notice has dropped off the first pages
                urls = {c['url'] for c in got} | set(READ)
                got += [c for c in old.get('closures', []) if c['src'] == name and c['url'] not in urls]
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
        if c['src'] == 'permit' and any(told(c, p) for p in out['closures']):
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

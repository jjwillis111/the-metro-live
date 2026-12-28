# Capital in Motion

A live map of every Metrorail train in the Washington, DC area, drawn four ways:

- **Modern:** a flat city poster, with a dark mode
- **Pictorial:** in the style of a 1926 pictorial map
- **Survey:** in the style of an 1801 survey map
- **Road map:** in the style of the 1950s

The other three also have a night version on a black background. A panel in the top right corner tells you when to leave: look up any place by name or address, or press and hold the map, and it works out the walk to the station, the train and the walk at the other end.

Add `?map=modern`, `?map=pictorial`, `?map=survey` or `?map=fifties` to the address to open one directly.

## How it works

The whole site is `index.html`. Train positions come from the server behind WMATA's own train map, which is undocumented and may change. Arrival times are WMATA's own predictions, by way of the relay, and are estimated from train positions if that drops out.

To change the site, edit `src/`, then run `npm install` and `npm run build`.

## Sources

- Stations and track: WMATA GIS data, by way of [yanjz124/dc-metro-system](https://github.com/yanjz124/dc-metro-system)
- Parks and city blocks: Open Data DC and MWCOG, by way of [benbalter/dc-maps](https://github.com/benbalter/dc-maps)
- Parks and water on the zoomed-out map and beyond its edges: `region.js` (parks: `tools/regionparks.py`; water: US Census)
- Streets, bridges, tunnels and water: [Overture Maps](https://overturemaps.org), from OpenStreetMap data (`tools/network.py`, `tools/water.py`)

Walking routes are worked out in the browser over the paths in `walk/` (`tools/walk.py`: Overture, from OpenStreetMap data; station doors from DC GIS). Place names are searched in the browser too, from `places/` (`tools/places.py`: Overture places, each pin checked against its street address and OpenStreetMap by `tools/placecheck.py`; `tools/known.py` for short names like SEC). Only a typed street address is sent out, to OpenStreetMap's Nominatim, when you press Find. Walks use 3 mph. Train times are WMATA's live ones where listed, otherwise its timetable (`tools/timetable.py`, refreshed by `.github/workflows/timetable.yml`), which also gives each station's doors and the minutes from door to platform.

Side streets (every map, close up) are not in the page: `streets/` holds them in squares that are fetched only when needed.
- Map library: [Leaflet](https://leafletjs.com) 1.9.4, BSD 2-Clause

Not affiliated with WMATA.

Close up (`src/pois.js`, the "Places" switch): hospitals with an emergency room, satellite campuses, big theatres, courthouses, police stations, public libraries, schools and embassies, from `data/pois.json` (`tools/pois.py`: DC GIS in the city, OpenStreetMap and Overture outside it, `tools/embassies.txt`) and the flags in `data/flags.json` (`tools/flags.js`, from [flag-icons](https://github.com/lipis/flag-icons), MIT).

Live buses: the relay (`relay/worker.js`, route `/buses`) passes on WMATA's bus positions and route lines, and `src/buses.js` draws them. Off until switched on, and a small chip for each farther out than zoom 14, the drawn bus on its street from there in. A tapped bus shows its own trip's path and stops, from WMATA's schedule for the day (`/buses?trips=`) and list of stops (`/buses?near=`). Where WMATA's line has a gap, `data/busgaps.json` holds the way OpenStreetMap's bus route takes. See the Whole Route folds its card into a strip and fits the route where no panel covers it (`seeWay`).

Street closures: `.github/workflows/closures.yml` runs `tools/closures.py` twice an hour and saves `closures.json` on the `closures` branch, which `src/closures.js` reads. If GitHub pauses the schedule (it does after 60 days without activity in the repository), turn it back on under Actions. Traffic (`src/traffic.js`) needs a free TomTom key in `TOMTOM`.

Amtrak, MARC and VRE trains (`src/rail.js`, off until switched on): Amtrak's positions come from [Amtraker](https://amtraker.com), an unofficial service (ODC-By), MARC's and VRE's from their own GTFS-realtime feeds by way of the relay's `/rail` route. They ride the tracks in `data/rail.json` (`tools/rail.py`). Positions are never guessed ahead of the latest report.

A tapped train's card names where it started, its last and next stops and where it ends (`data/trips.json`, `tools/trips.py`), and the map draws its way along the track: solid behind, dotted ahead.


About: "About This Map" in the menu opens a page over the map (`#about` in `src/page.html`) that says in plain words where everything comes from and how sure it is. Change it when a source or a rule changes.

The menu: one panel (`openPanel` in `src/app.js`) with four parts, Layers, Style, Go To and Menu. Screens up to 600 px wide open them from the bar along the bottom; wider ones have the layers, Style and Go To as buttons down the right side (`dock`, end of `src/app.js`), Menu in the top bar, and Street Closures inside Menu. A new layer gets a tile with `layerTile` and a place in `LAYERS`. `node tools/centercheck.js` measures whether what is on every button is in its middle.

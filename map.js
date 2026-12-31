const VIEWS = { world:[[-6, 20], [90, 57]], uk:[[-5.2, 50.4], [1.6, 53.6]], nepal:[[83.3, 26.3], [87.6, 28.8]], hills:[[83.6, 27.45], [85.6, 28.65]],
  london:[[-0.55, 51.28], [0.30, 51.70]], ktm:[[85.20, 27.60], [85.48, 27.80]] };   // city and valley scale, never closer   // hills: Kathmandu valley to the Annapurna treks
// drawn bottom to top
const KINDS = [
  ['vehicle', 'Road and rail', '#8d95a1', .55, 0],
  ['older',   'Older routes',  '#9db7e0', .6,  0],
  ['flight',  'Flights',       '#e9dcae', .45, 0],
  ['walk',    'Walks',         '#4aa8ff', .9,  1],
  ['ride',    'Bike rides',    '#25d39a', .95, 1],
  ['run',     'Runs',          '#ff6a2b', .95, 1],
];
// highlights: well-known public places only, each sitting on a drawn path. name, kind, lon, lat, zoom, bearing
const SPOTS = [["Annapurna Base Camp", "hike", 83.8792, 28.5308, 11.6, -10], ["Mardi Himal", "hike", 83.8785, 28.4508, 11.8, -10], ["Sarangkot", "hike", 83.9485, 28.2439, 12.8, -20], ["Shivapuri", "hike", 85.3861, 27.8126, 12.6, 0], ["Phulchoki", "hike", 85.4057, 27.571, 12.8, 160], ["Jamacho", "hike", 85.2666, 27.7452, 13.2, -30], ["Snowdon", "hike", -4.0763, 53.0685, 12.4, -20], ["Seven Sisters", "hike", 0.1539, 50.7587, 12.6, 0], ["Durdle Door", "hike", -2.2756, 50.6216, 13.5, 0], ["Rhossili", "hike", -4.2899, 51.5691, 12.8, 0], ["Oxford loop", "uk", -1.2589, 51.754, 13.2, 0], ["Bath", "uk", -2.3592, 51.381, 13.6, 0], ["Dover", "uk", 1.3363, 51.1314, 13.2, 0], ["Ashford", "uk", 0.8753, 51.1468, 13.2, 0], ["Rye", "uk", 0.7339, 50.9499, 13.6, 0], ["Hastings", "uk", 0.5852, 50.8552, 13, 0], ["Eastbourne", "uk", 0.292, 50.767, 13, 0], ["Isle of Wight", "uk", -1.5696, 50.6691, 12, 0], ["Portsmouth", "uk", -1.1077, 50.7904, 12.6, 0], ["Chichester", "uk", -0.7793, 50.8365, 13.2, 0], ["Bognor Regis", "uk", -0.6733, 50.782, 13, 0], ["Swansea", "uk", -3.9434, 51.6216, 12.2, 0], ["Mumbles", "uk", -3.9933, 51.5733, 12.8, 0], ["Manchester", "uk", -2.2418, 53.4811, 12.8, 0], ["Birmingham", "uk", -1.9025, 52.4786, 13, 0], ["Nuwakot Durbar", "nepal", 85.1646, 27.9138, 13.4, 0], ["Swayambhu", "nepal", 85.2905, 27.7148, 14, 0], ["Pokhara lakeside", "nepal", 83.9592, 28.2095, 13, 0]];
const LABELS = 8.5;   // place labels only show once zoomed in this far, and never in an embedded card
const ORDER = ['walk', 'run', 'ride', 'vehicle', 'flight', 'older'];       // in the panel
const Q = new URLSearchParams(location.search), embed = Q.get('embed') === '1';   // ?embed=1: bare map for an iframe
document.body.classList.toggle('embed', embed);
const start = Object.hasOwn(VIEWS, Q.get('view') || '') ? Q.get('view') : embed ? 'hills' : 'world';   // ?view=world|uk|nepal|hills|london|ktm picks the opening view
const quiet = embed && start !== 'world';                                    // a close-up card: long flight lines only get in the way
const $ = id => document.getElementById(id), num = n => Math.round(n).toLocaleString('en-GB');
const shown = new Set(KINDS.map(k => k[0]));

function decode(s, scale) {
  const out = []; let i = 0, lat = 0, lon = 0;
  const next = () => { let b, r = 0, k = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { lat += next(); lon += next(); out.push([lon / scale, lat / scale]); }
  return out;
}
const lines = (list, scale) => ({ type:'Feature', properties:{}, geometry:{ type:'MultiLineString', coordinates:list.map(s => decode(s, scale)) } });

const phone = () => innerWidth <= 700;
if (phone()) { document.getElementById('panel').classList.add('folded'); document.getElementById('fold').textContent = 'Show'; document.getElementById('fold').setAttribute('aria-expanded', 'false'); }   // start small on a phone
const room = () => embed ? 20 : phone() ? { top:20, left:20, right:20, bottom:Math.min(innerHeight * .5, $('panel').offsetHeight + 20) } : { top:30, right:30, bottom:30, left:340 };
const map = new maplibregl.Map({
  container:'map', style:'https://tiles.openfreemap.org/styles/dark', bounds:VIEWS[start],
  fitBoundsOptions:{ padding:room() }, attributionControl:false, cooperativeGestures:embed, maxZoom:17, maxPitch:75,
});
map.addControl(new maplibregl.AttributionControl({ compact:true }), phone() && !embed ? 'top-left' : 'bottom-right');   // on a phone the panel covers the bottom
map.addControl(new maplibregl.NavigationControl({ visualizePitch:true }), 'top-right');
let tilted = false;
const tilt = on => { tilted = on; $('tilt').setAttribute('aria-pressed', on); $('tilt').textContent = on ? 'Back to flat' : 'Tilt to 3D'; };
document.querySelectorAll('nav button[data-to]').forEach(b => b.onclick = () => {
  if (b.dataset.to === 'treks') { tilt(true); return map.flyTo({ center:[83.88, 28.43], zoom:10.7, pitch:68, bearing:-12, padding:room() }); }   // Annapurna and Mardi Himal
  tilt(false); map.fitBounds(VIEWS[b.dataset.to], { padding:room(), pitch:0, bearing:0 });
});
const go = i => { const [, g, lon, lat, zoom, bearing] = SPOTS[i], hike = g === 'hike'; tilt(hike); map.flyTo({ center:[lon, lat], zoom, pitch:hike ? 66 : 0, bearing:hike ? bearing : 0, padding:room() }); };
for (const g of ['hike', 'uk', 'nepal']) $(g).innerHTML = SPOTS.map((s, i) => s[1] === g ? `<button type="button" data-i="${i}">${s[0]}</button>` : '').join('');
document.querySelectorAll('.chips button').forEach(b => b.onclick = () => go(+b.dataset.i));
$('tilt').onclick = () => { tilt(!tilted); map.easeTo({ pitch:tilted ? 65 : 0, bearing:tilted ? map.getBearing() : 0, duration:900 }); };
$('fold').onclick = () => { const f = $('panel').classList.toggle('folded'); $('fold').textContent = f ? 'Show' : 'Hide'; $('fold').setAttribute('aria-expanded', !f); };

function panel(T) {
  const name = Object.fromEntries(KINDS.map(k => [k[0], k]));
  $('kinds').innerHTML = ORDER.map(k => `<button type="button" data-k="${k}" aria-pressed="true"><span class="dot" style="background:${name[k][2]}"></span><span>${name[k][1]}</span><b>${num(T[k])} km</b></button>`).join('');
  $('kinds').querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = b.dataset.k, on = !shown.has(k);
    on ? shown.add(k) : shown.delete(k);
    b.setAttribute('aria-pressed', on);
    for (const part of ['glow', 'core']) if (map.getLayer(`${k}-${part}`)) map.setLayoutProperty(`${k}-${part}`, 'visibility', on ? 'visible' : 'none');
  });
  $('lead').textContent = 'Each road and path is drawn once. Tap a kind to hide it.';
  $('stats').textContent = `${num(T.days)} days recorded · ${num(T.up)} m climbed · ${T.countries} ${T.countries === 1 ? 'country' : 'countries'}`;
}

// the page that embeds this map may ask for another view; nobody else may
const PARENTS = ['https://shrestharajat.com', 'http://localhost:9999', 'http://127.0.0.1:9999'];
if (embed && parent !== window) {
  addEventListener('message', e => {
    const m = e.data;
    if (!PARENTS.includes(e.origin) || !m || m.type !== 'view' || typeof m.to !== 'string' || !Object.hasOwn(VIEWS, m.to)) return;
    map.fitBounds(VIEWS[m.to], { padding:room(), pitch:0, bearing:0 });
  });
  map.once('load', () => PARENTS.forEach(o => { try { parent.postMessage({ type:'map-ready', views:Object.keys(VIEWS) }, o); } catch (e) {} }));
}

const data = fetch('paths.json?v=5').then(r => { if (!r.ok) throw r.status; return r.json(); });
map.on('load', async () => {
  try {
    const d = await data, w = (a, b) => ['interpolate', ['linear'], ['zoom'], 4, a, 15, b];
    const cap = { 'line-cap':'round', 'line-join':'round' };
    // real ground heights, so mountains stand up when the map is tilted
    const dem = { type:'raster-dem', tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding:'terrarium', tileSize:256, maxzoom:13,
                  attribution:'Terrain: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Tilezen, AWS</a>' };
    map.addSource('dem', dem); map.addSource('hills', dem);
    const label = map.getStyle().layers.find(l => l.type === 'symbol');
    map.addLayer({ id:'hills', type:'hillshade', source:'hills', paint:{ 'hillshade-exaggeration':.45, 'hillshade-shadow-color':'#000', 'hillshade-highlight-color':'#5a6470', 'hillshade-accent-color':'#101418' } }, label && label.id);
    map.setTerrain({ source:'dem', exaggeration:1.5 });
    for (const [k, , colour, opacity, strong] of KINDS) {
      map.addSource(k, { type:'geojson', data: k === 'flight' ? lines(d.flights, 1e4) : lines(d.kinds[k] || [], 1e5), tolerance:.3 });
      if (k !== 'flight') map.addLayer({ id:`${k}-glow`, type:'line', source:k, layout:cap,   // flights: one clean dashed line, no halo
        paint:{ 'line-color':colour, 'line-opacity': k === 'flight' ? .06 : strong ? .28 : .12, 'line-width':w(strong ? 3 : 2, strong ? 12 : 8), 'line-blur':w(2, 8) } });
      map.addLayer({ id:`${k}-core`, type:'line', source:k, layout:cap,
        paint:{ 'line-color':colour, 'line-opacity':opacity, 'line-width':w(strong ? .9 : .6, strong ? 3 : 2), ...(k === 'flight' ? { 'line-dasharray':[2, 3] } : {}) } });
    }
    map.addSource('spots', { type:'geojson', data:{ type:'FeatureCollection', features:SPOTS.map((s, i) => ({ type:'Feature', properties:{ i, name:s[0] }, geometry:{ type:'Point', coordinates:[s[2], s[3]] } })) } });
    map.addLayer({ id:'spots-dot', type:'circle', source:'spots', minzoom:LABELS, layout:{ visibility:embed ? 'none' : 'visible' }, paint:{ 'circle-radius':4.5, 'circle-color':'#fff', 'circle-stroke-color':'#0c0c0c', 'circle-stroke-width':2 } });
    map.addLayer({ id:'spots', type:'symbol', source:'spots', minzoom:LABELS,
      layout:{ visibility:embed ? 'none' : 'visible', 'text-field':['get', 'name'], 'text-font':(label && label.layout && label.layout['text-font']) || ['Noto Sans Regular'], 'text-size':13, 'text-offset':[0, -1.1], 'text-anchor':'bottom', 'text-allow-overlap':false, 'text-optional':true },
      paint:{ 'text-color':'#fff', 'text-halo-color':'#0c0c0c', 'text-halo-width':1.6 } });
    for (const id of ['spots', 'spots-dot']) {
      map.on('click', id, e => go(e.features[0].properties.i));
      map.on('mouseenter', id, () => map.getCanvas().style.cursor = 'pointer');
      map.on('mouseleave', id, () => map.getCanvas().style.cursor = '');
    }
    if (quiet) { shown.delete('flight'); map.setLayoutProperty('flight-core', 'visibility', 'none'); }
    panel(d.totals);
    if (quiet) document.querySelector('#kinds [data-k=flight]').setAttribute('aria-pressed', false);
  } catch (e) { $('lead').textContent = 'The paths could not be loaded. Please try again.'; console.error(e); }
});

const VIEWS = { world:[[-6, 20], [90, 57]], uk:[[-5.2, 50.4], [1.6, 53.6]], nepal:[[83.3, 26.3], [87.6, 28.8]] };
// drawn bottom to top
const KINDS = [
  ['vehicle', 'Road and rail', '#8d95a1', .55, 0],
  ['older',   'Older routes',  '#9db7e0', .6,  0],
  ['flight',  'Flights',       '#e9dcae', .45, 0],
  ['walk',    'Walks',         '#4aa8ff', .9,  1],
  ['ride',    'Bike rides',    '#25d39a', .95, 1],
  ['run',     'Runs',          '#ff6a2b', .95, 1],
];
const ORDER = ['walk', 'run', 'ride', 'vehicle', 'flight', 'older'];       // in the panel
const embed = new URLSearchParams(location.search).get('embed') === '1';   // ?embed=1: bare map for an iframe
document.body.classList.toggle('embed', embed);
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
  container:'map', style:'https://tiles.openfreemap.org/styles/dark', bounds:VIEWS.world,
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

const data = fetch('paths.json').then(r => { if (!r.ok) throw r.status; return r.json(); });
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
      map.addLayer({ id:`${k}-glow`, type:'line', source:k, layout:cap,
        paint:{ 'line-color':colour, 'line-opacity': k === 'flight' ? .06 : strong ? .28 : .12, 'line-width':w(strong ? 3 : 2, strong ? 12 : 8), 'line-blur':w(2, 8) } });
      map.addLayer({ id:`${k}-core`, type:'line', source:k, layout:cap,
        paint:{ 'line-color':colour, 'line-opacity':opacity, 'line-width':w(strong ? .9 : .6, strong ? 3 : 2), ...(k === 'flight' ? { 'line-dasharray':[2, 3] } : {}) } });
    }
    panel(d.totals);
  } catch (e) { $('lead').textContent = 'The paths could not be loaded. Please try again.'; console.error(e); }
});

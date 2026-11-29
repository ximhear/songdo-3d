import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const HOME = { center: [126.6395, 37.3905], zoom: 14.6, pitch: 60, bearing: -30 };

// 좌표는 OpenStreetMap(Nominatim) 기준입니다. building: true 인 곳은 클릭한 건물 이름을 정할 때도 씁니다.
const PLACES = [
  { name: '송도 센트럴파크', lngLat: [126.63956, 37.39327], zoom: 16, bearing: -20 },
  { name: '동북아무역타워(포스코타워-송도)', lngLat: [126.64423, 37.38939], zoom: 16.8, bearing: 40, building: true },
  { name: 'G타워', lngLat: [126.63428, 37.39609], zoom: 16.8, bearing: -60, building: true },
  { name: '송도컨벤시아', lngLat: [126.64674, 37.38878], zoom: 16.5, bearing: 10, building: true },
  { name: '트리플스트리트', lngLat: [126.66070, 37.37994], zoom: 16.3, bearing: 0 },
  { name: '현대프리미엄아울렛 송도', lngLat: [126.65752, 37.38150], zoom: 16.3, bearing: 20, building: true },
  { name: '연세대 국제캠퍼스', lngLat: [126.67281, 37.38013], zoom: 15.8, bearing: -10 },
  { name: '인천대학교 송도캠퍼스', lngLat: [126.63234, 37.37514], zoom: 15.8, bearing: 30 },
  { name: '송도 국제업무지구 전경', lngLat: [126.6420, 37.3900], zoom: 14.8, bearing: -45 },
];

const heightColor = [
  'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0],
  0, '#d9dde8', 20, '#a9c4ea', 60, '#6f9be0', 120, '#4766c8', 200, '#6b3fb8', 300, '#c23a8c',
];
const heightColorNight = [
  'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0],
  0, '#2b3350', 20, '#3b4f86', 60, '#4f74c9', 120, '#7aa2ff', 200, '#ffd36b', 300, '#ff8f5a',
];
const HL_COLOR = '#ffb000';

let night = false;
const firstSymbolId = () => map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

function addBuildingLayer() {
  // 기본 3D 건물 레이어를 높이 기반 색상 레이어로 교체
  if (map.getLayer('building-3d')) map.removeLayer('building-3d');
  if (map.getLayer('songdo-buildings')) return;
  const before = firstSymbolId();
  map.addLayer({
    id: 'songdo-buildings',
    type: 'fill-extrusion',
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 13,
    filter: ['!=', ['get', 'hide_3d'], true],
    paint: {
      'fill-extrusion-color': heightColor,
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.92,
      'fill-extrusion-vertical-gradient': true,
    },
  }, before);
  // 선택한 건물 한 채만 덧그리는 강조 레이어 (라벨 아래에 둠)
  map.addSource('hl', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'hl', type: 'fill-extrusion', source: 'hl',
    paint: {
      'fill-extrusion-color': HL_COLOR,
      'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-base': ['get', 'b'],
      'fill-extrusion-opacity': 1,
    },
  }, before);
  saveDayPaint();
}

let loadedOnce = false;
let errorShown = false;
function showError(msg) {
  if (loadedOnce) return;
  const box = document.getElementById('info');
  box.classList.add('error');
  box.innerHTML = msg;
  errorShown = true;
}
// 늦게라도 지도가 뜨면 오류 표시를 지우고 기본 안내로 되돌림
function clearError() {
  const box = document.getElementById('info');
  box.classList.remove('error');
  if (errorShown) { box.innerHTML = DEFAULT_INFO; errorShown = false; }
}

const HELP = '지도 데이터를 불러오지 못했습니다. Claude 앱 미리보기에서는 외부 지도 서버 접속이 막혀 있어 지도가 보이지 않습니다. 파일을 내려받아 Chrome이나 Safari로 열어 주세요. (인터넷 연결 필요)';
window.addEventListener('error', (e) => { e.preventDefault(); showError(HELP); });
window.addEventListener('unhandledrejection', (e) => { e.preventDefault(); showError(HELP); });
setTimeout(() => { if (!map.loaded() && !loadedOnce) showError(HELP); }, 12000);

const map = new maplibregl.Map({
  container: 'map',
  style: STYLE_URL,
  ...HOME,
  maxPitch: 80,
  maxBounds: [[126.55, 37.33], [126.74, 37.45]],
  hash: true,
  attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl(), 'bottom-right');
window.map = map;

map.on('style.load', addBuildingLayer);
map.on('error', (e) => {
  if (loadedOnce) return;
  console.error(e.error || e);
  showError(HELP);
});
map.on('load', () => {
  loadedOnce = true;
  clearError();
  setLight();
});

// ── 명소 목록 ──
const ul = document.getElementById('places');
for (const p of PLACES) {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.textContent = p.name;
  b.onclick = () => { stopOrbit(); map.flyTo({ center: p.lngLat, zoom: p.zoom, bearing: p.bearing, pitch: 62, duration: 2800, essential: true }); };
  li.appendChild(b); ul.appendChild(li);
}

// ── 도형 계산 도우미 ──
function ringContains(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function polygonsOf(geom) {
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}
function geomContains(geom, pt) {
  return polygonsOf(geom).some((poly) => ringContains(poly[0], pt) && !poly.slice(1).some((hole) => ringContains(hole, pt)));
}
function bboxOf(geom) {
  const bb = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polygonsOf(geom)) for (const [x, y] of poly[0]) {
    if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y;
  }
  return bb;
}
function metersBetween([x1, y1], [x2, y2]) {
  const k = 111320;
  return Math.hypot((x2 - x1) * k * Math.cos(((y1 + y2) / 2) * Math.PI / 180), (y2 - y1) * k);
}
// 다각형을 중심에서 바깥으로 조금 키움 (원래 건물 벽과 겹쳐 깜빡이는 것 방지)
function inflate(geom, meters) {
  const [x0, y0, x1, y1] = bboxOf(geom);
  const c = [(x0 + x1) / 2, (y0 + y1) / 2];
  const r = Math.max(1, metersBetween([x0, y0], [x1, y1]) / 2);
  const s = 1 + meters / r;
  const scale = (ring) => ring.map(([x, y]) => [c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s]);
  return { type: 'MultiPolygon', coordinates: polygonsOf(geom).map((poly) => poly.map(scale)) };
}

// ── 1. 건물 이름 찾기 ──
// 건물 타일에는 이름이 없어서, 건물 안(또는 바로 옆)의 POI와 명소 목록에서 이름을 찾습니다.
const poiName = (f) => f.properties['name:ko'] || f.properties.name;
function findBuildingNames(geom, clickLngLat) {
  const landmark = PLACES.find((p) => p.building && geomContains(geom, p.lngLat));
  const pois = map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' })
    .filter((f) => f.geometry.type === 'Point' && f.properties.name);
  const seen = new Set();
  const inside = [];
  for (const f of pois.filter((f) => geomContains(geom, f.geometry.coordinates))
    .sort((a, b) => (a.properties.rank ?? 99) - (b.properties.rank ?? 99))) {
    const n = poiName(f);
    if (!seen.has(n)) { seen.add(n); inside.push(n); }
  }
  if (landmark) return { title: landmark.name, others: inside.filter((n) => n !== landmark.name) };
  if (inside.length) return { title: inside[0], others: inside.slice(1) };
  // 건물 안에 POI가 없으면 클릭 지점에서 25m 안의 가장 가까운 곳
  let best = null; let bestD = 25;
  for (const f of pois) {
    const d = metersBetween(f.geometry.coordinates, clickLngLat);
    if (d < bestD) { bestD = d; best = f; }
  }
  return { title: null, near: best ? poiName(best) : null };
}

// ── 2. 건물 강조 ──
// 지도 타일은 높이가 같은 건물 여러 채를 한 피처(같은 id, MultiPolygon)로 묶어 보냅니다.
// 그래서 id로 강조하면 떨어진 건물까지 함께 칠해지므로, 클릭한 한 채의 다각형만 골라 따로 그립니다.
const piecesOf = (f) => (f.id === undefined || f.id === null
  ? [f]
  : map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' }).filter((g) => g.id === f.id));
function bboxesTouch(a, b, pad) {
  return a[0] <= b[2] + pad && a[2] >= b[0] - pad && a[1] <= b[3] + pad && a[3] >= b[1] - pad;
}
// 클릭 지점(땅 위 좌표)에서 카메라 쪽으로 건물 높이만큼 거슬러 가며, 화면에서 맨 앞에 보이는 다각형을 찾음
function pickBuilding(f, ground) {
  const polys = piecesOf(f).flatMap((g) => polygonsOf(g.geometry));
  if (!polys.length) return null;
  const h = f.properties.render_height ?? 6;
  const reach = Math.min(800, h * Math.tan((map.getPitch() * Math.PI) / 180));
  const back = ((map.getBearing() + 180) * Math.PI) / 180;
  const kx = 111320 * Math.cos((ground[1] * Math.PI) / 180);
  const step = Math.max(0.5, reach / 400);
  let hit = null; let at = ground;
  for (let d = 0; d <= reach + 1e-9; d += step) {
    const pt = [ground[0] + (d * Math.sin(back)) / kx, ground[1] + (d * Math.cos(back)) / 111320];
    const poly = polys.find((pl) => ringContains(pl[0], pt) && !pl.slice(1).some((hole) => ringContains(hole, pt)));
    if (poly) { hit = poly; at = pt; } // 더 먼 d(카메라에 더 가까운 쪽)가 화면에서 앞에 있음
  }
  if (!hit) {
    // 못 찾으면 클릭 지점에 가장 가까운 다각형
    let best = Infinity;
    for (const pl of polys) {
      const [x0, y0, x1, y1] = bboxOf({ type: 'Polygon', coordinates: pl });
      const d = metersBetween([(x0 + x1) / 2, (y0 + y1) / 2], ground);
      if (d < best) { best = d; hit = pl; }
    }
  }
  // 타일 경계에서 잘린 같은 건물의 조각도 함께 모음
  const box = bboxOf({ type: 'Polygon', coordinates: hit });
  const parts = polys.filter((pl) => pl === hit
    || (bboxesTouch(box, bboxOf({ type: 'Polygon', coordinates: pl }), 0.00002) && touches(hit, pl)));
  return { geometry: { type: 'MultiPolygon', coordinates: parts }, at };
}
// 두 다각형이 실제로 맞닿는지(꼭짓점이 상대 다각형 안에 있거나 아주 가까운지) 확인
function touches(a, b) {
  if (a === b) return true;
  const near = (p, ring) => ring.some((q) => metersBetween(p, q) < 1.5);
  return a[0].some((p) => ringContains(b[0], p) || near(p, b[0])) || b[0].some((p) => ringContains(a[0], p));
}
function clearHighlight() {
  map.getSource('hl')?.setData({ type: 'FeatureCollection', features: [] });
}
function highlight(f, geometry) {
  const h = f.properties.render_height ?? 6;
  const b = f.properties.render_min_height ?? 0;
  map.getSource('hl').setData({
    type: 'FeatureCollection',
    features: [{ type: 'Feature', geometry: inflate(geometry, 0.4), properties: { h: h + 0.4, b } }],
  });
}

// ── 건물 클릭 정보 ──
const info = document.getElementById('info');
const DEFAULT_INFO = info.innerHTML;
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function resetInfo() { clearHighlight(); clearError(); info.innerHTML = DEFAULT_INFO; }

map.on('click', (e) => {
  const hits = map.getLayer('songdo-buildings') ? map.queryRenderedFeatures(e.point, { layers: ['songdo-buildings'] }) : [];
  if (!hits.length) { resetInfo(); return; }
  const f = hits[0];
  const picked = pickBuilding(f, [e.lngLat.lng, e.lngLat.lat]);
  const geom = picked ? picked.geometry : f.geometry;
  highlight(f, geom);
  const h = f.properties.render_height ?? 0;
  const n = findBuildingNames(geom, picked ? picked.at : [e.lngLat.lng, e.lngLat.lat]);
  let html = n.title ? `<b>${escapeHtml(n.title)}</b>` : '<b>이름 정보 없음</b>';
  if (!n.title && n.near) html += `<br><span class="muted">근처: ${escapeHtml(n.near)}</span>`;
  html += `<br>높이 약 ${Math.round(h)} m (약 ${Math.max(1, Math.round(h / 3.2))}층)`;
  if (n.others?.length) {
    const shown = n.others.slice(0, 4).map(escapeHtml).join(', ');
    html += `<br><span class="muted">건물 안: ${shown}${n.others.length > 4 ? ` 외 ${n.others.length - 4}곳` : ''}</span>`;
  }
  clearError();
  info.innerHTML = html;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') resetInfo(); });
map.on('mouseenter', 'songdo-buildings', () => (map.getCanvas().style.cursor = 'pointer'));
map.on('mouseleave', 'songdo-buildings', () => (map.getCanvas().style.cursor = ''));

// ── 4. 자동 회전 ──
const ORBIT_DEG_PER_SEC = 7; // 화면 주사율과 상관없이 같은 속도
let orbiting = false;
let lastT = 0;
const orbitBtn = document.getElementById('orbit');
function frame(t) {
  if (!orbiting) return;
  const dt = Math.min(0.1, Math.max(0, (t - lastT) / 1000)); // 탭이 숨겨졌다 돌아와도 튀지 않게
  lastT = t;
  map.setBearing((map.getBearing() + ORBIT_DEG_PER_SEC * dt) % 360);
  requestAnimationFrame(frame);
}
function startOrbit() { orbiting = true; orbitBtn.classList.add('on'); lastT = performance.now(); requestAnimationFrame(frame); }
function stopOrbit() { orbiting = false; orbitBtn.classList.remove('on'); }
orbitBtn.onclick = () => (orbiting ? stopOrbit() : startOrbit());
// 사용자가 드래그·휠·키보드·터치로 지도를 움직이면 멈춤 (자동 회전 자체는 originalEvent가 없음)
for (const ev of ['movestart', 'rotatestart', 'pitchstart', 'zoomstart']) {
  map.on(ev, (e) => { if (orbiting && e.originalEvent) stopOrbit(); });
}
map.on('mousedown', stopOrbit); map.on('touchstart', stopOrbit);

// ── 3. 야간 모드 ──
// 스타일의 원래 색을 저장해 두고, 끌 때 그대로 되돌립니다.
const dayPaint = [];
const PAINT_PROPS = {
  background: ['background-color'],
  fill: ['fill-color', 'fill-outline-color'],
  line: ['line-color'],
  symbol: ['text-color', 'text-halo-color'],
  'fill-extrusion': ['fill-extrusion-color'],
};
function saveDayPaint() {
  dayPaint.length = 0;
  for (const l of map.getStyle().layers) {
    if (l.id === 'songdo-buildings' || l.id === 'hl') continue;
    for (const prop of PAINT_PROPS[l.type] || []) dayPaint.push({ layer: l, prop, value: map.getPaintProperty(l.id, prop) });
  }
}
function nightColor({ layer: l, prop }) {
  const id = l.id; const sl = l['source-layer'] || '';
  if (l.type === 'background') return '#0b0f1c';
  if (l.type === 'symbol') {
    if (/shield/.test(id)) return undefined; // 도로 번호 방패는 밝은 아이콘 위라 그대로 둠
    return prop === 'text-color' ? '#c9d2ea' : '#0b0f1c';
  }
  if (l.type === 'fill-extrusion') return '#252c44';
  if (l.type === 'fill') {
    if (sl === 'water') return '#0f1a33';
    if (sl === 'park' || sl === 'landcover') return '#122019';
    if (sl === 'building') return '#1c2236';
    if (sl === 'aeroway') return '#1a2030';
    return '#141a29';
  }
  if (l.type === 'line') {
    if (sl === 'waterway') return '#1d3160';
    if (sl === 'park') return '#1b2b22';
    if (sl === 'boundary') return '#4a4f66';
    if (sl === 'transportation') {
      if (id.includes('casing')) return '#0e1220';
      if (/motorway|trunk|primary/.test(id)) return '#6b5a35';
      if (/rail|transit/.test(id)) return '#3a3f55';
      return '#2c3550';
    }
    return '#2a3048';
  }
  return undefined;
}
function setLight() {
  map.setLight(night
    ? { anchor: 'viewport', color: '#b8c4ff', intensity: 0.3, position: [1.5, 210, 40] }
    : { anchor: 'viewport', color: '#ffffff', intensity: 0.4, position: [1.5, 210, 40] });
}
const nightBtn = document.getElementById('night');
nightBtn.onclick = () => {
  night = !night;
  nightBtn.classList.toggle('on', night);
  document.body.classList.toggle('night', night);
  map.setPaintProperty('songdo-buildings', 'fill-extrusion-color', night ? heightColorNight : heightColor);
  for (const d of dayPaint) {
    if (!map.getLayer(d.layer.id)) continue;
    const v = night ? nightColor(d) : d.value;
    if (night && v === undefined) continue;
    map.setPaintProperty(d.layer.id, d.prop, v);
  }
  setLight();
};

document.getElementById('reset').onclick = () => { stopOrbit(); map.flyTo({ ...HOME, duration: 2500 }); };

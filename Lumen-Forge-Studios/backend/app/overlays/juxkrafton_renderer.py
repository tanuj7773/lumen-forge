"""
Pulsecast — "JUxKRAFTON" template (template_id 11)
===================================================

Same three overlays, same data flow, same WebSocket events as before.
Only the DESIGN changed (to match the supplied reference screenshots) plus
one new feature: Zone Shrink highlighting on Live Status.

  1. render_jux_live_status_overlay()        -> /overlay/{id}                (no overlay tag)
  2. render_jux_winning_prediction_overlay() -> /overlay/{id}/win-prediction (?overlay=win_prediction)
  3. render_jux_team_eliminated_overlay()    -> /overlay/{id}/elim-popup     (?overlay=elim_popup)

team_data sub-objects (all optional):
  win_prediction = {visible, mode: auto|manual, manual_team_ids[], kill_weight}
  elim_popup     = {visible, manual_trigger: {team_id, nonce} | null}
  zone_shrink    = {enabled: bool, team_ids: [team names]}      <-- NEW

ZONE SHRINK (Live Status only)
  While zone_shrink.enabled is true, every row whose team name is in
  zone_shrink.team_ids gets the blue gradient highlight. Turning
  `enabled` on also plays the short ZONE pop-up once (if the overlay is live).

LIVE STATUS COLUMNS (data.visible_columns)
  rank | team | kills (Fin.) | total or overall (TOTAL, overall points) | alive (Status)
  The TOTAL column sits between Fin. and Status and is shown when `visible_columns`
  contains 'total' or 'overall' (the control panel's overall-points checkbox).

LAYOUT (1920x1080)
  Live Status    : x 1575-1920, y 255-1080 (header + 16 rows + footer)
  Win Prediction : x 1575-1920, y 255-745  (4 cards, 15px gaps)
  Elim Pop-up    : x 720-1220,  y 243-455  (blue panel + bolt + cream logo + #badge)

FONT
  'Navine Demo Semi Condensed' is declared first (picked up automatically if
  installed on the streaming PC, or if you add an @font-face with a hosted
  file). Until then Rajdhani renders as the closest match.
"""

import json


def _ws_url(session_id: str, base_url: str, overlay: str | None = None) -> str:
    ws = base_url.replace("http://", "ws://").replace("https://", "wss://")
    url = f"{ws}/ws/{session_id}"
    if overlay:
        url += f"?overlay={overlay}"
    return url


def _safe_json(obj) -> str:
    # "</script>" inside a team name would otherwise break out of the <script> tag.
    return json.dumps(obj).replace("</", "<\\/")


def _fill(template: str, **values: str) -> str:
    out = template.replace("__FONT_LINK__", _FONT_LINK).replace("__COLOR_VARS__", _SHARED_COLOR_VARS)
    for key, val in values.items():
        out = out.replace(f"__{key.upper()}__", val)
    return out


_FONT_LINK = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;600;700&display=swap" rel="stylesheet">\n'
    '<style>@font-face{font-family:"Navine Demo Semi Condensed";'
    'src:local("Navine Demo Semi Condensed"),local("NavineDemo-SemiCondensed");}</style>'
)

# One place to tweak the whole package's palette.
_SHARED_COLOR_VARS = """
  --c-blue: #1E2F8B;
  --c-cream: #F1EEE3;
  --c-row: #E4E5E3;
  --c-footer: #2A2A2A;
  --c-gold: #F4B51B;
  --c-accent: #E6A800;
  --c-bar-alive: #D9A24F;
  --c-bar-off: #85858A;
  --font-display: 'Navine Demo Semi Condensed', 'Rajdhani', 'Arial Narrow', Arial, sans-serif;
"""

_LIVE_STATUS_DEFAULT_COLUMNS = ["rank", "team", "alive", "kills"]


# =============================================================================
# 1. LIVE STATUS — main overlay, right edge
# =============================================================================
#
# Notes:
#   * Zone Shrink rows pulse continuously while marked in-zone.
#   * data_update is MERGED into local state instead of replacing it, so a partial payload
#     (e.g. a config-only PATCH broadcast) can never wipe `teams` and blank the table.
#   * zone_shrink is validated (team_ids must be an array) before use.
#   * Message handling is wrapped in try/catch; an expired session no longer reconnects forever.
#   * TOTAL column (overall points) between Fin. and Status, driven by visible_columns
#     containing 'total' or 'overall'.

_LIVE_STATUS_HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>JUxKRAFTON — Live Status</title>
__FONT_LINK__
<style>
:root {__COLOR_VARS__}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-display); }

#panel {
  position: absolute; left: 1575px; top: 255px; width: 345px; height: 825px;
  display: none; flex-direction: column; background: var(--c-row);
}

.header { display: flex; align-items: center; height: 34px; flex-shrink: 0; background: var(--c-blue); color: #fff; font-size: 14px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
.col-rank { width: 40px; text-align: center; flex-shrink: 0; }
.col-team { flex: 1; padding-left: 8px; min-width: 0; }
.col-fin { width: 58px; text-align: center; flex-shrink: 0; }
.col-total { width: 52px; text-align: center; flex-shrink: 0; }
.col-status { width: 82px; text-align: center; flex-shrink: 0; }

#rows { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.row {
  flex: 1; min-height: 0; display: flex; align-items: center; position: relative;
  background: var(--c-row); border-bottom: 2px solid #fff; color: #000;
}
.row .rank { width: 40px; text-align: center; font-size: 18px; font-weight: 500; flex-shrink: 0; }
.row .team { flex: 1; display: flex; align-items: center; gap: 10px; padding-left: 8px; min-width: 0; }
.row .logo { width: 26px; height: 26px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.row .logo img { width: 100%; height: 100%; object-fit: contain; }
.row .name { font-size: 18px; font-weight: 600; letter-spacing: 0.02em; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row .fin { width: 58px; text-align: center; font-size: 18px; font-weight: 500; flex-shrink: 0; }
.row .total { width: 52px; text-align: center; font-size: 18px; font-weight: 500; flex-shrink: 0; }
.row .status { width: 82px; display: flex; align-items: center; justify-content: center; gap: 4px; flex-shrink: 0; }
.bar { width: 5px; height: 24px; }
.bar.on { background: var(--c-bar-alive); }
.bar.off { background: var(--c-bar-off); }

/* TOTAL on: tighten the other columns so the 345px panel still fits */
#panel.has-total .col-rank, #panel.has-total .row .rank { width: 34px; }
#panel.has-total .col-fin, #panel.has-total .row .fin { width: 48px; }
#panel.has-total .col-status, #panel.has-total .row .status { width: 66px; gap: 3px; }
#panel.has-total .row .name { font-size: 16px; }

.row.eliminated .name { opacity: 0.55; }
.row.eliminated .logo { opacity: 0.45; filter: grayscale(100%); }

/* Zone Shrink highlight — blue gradient fading into the row colour */
.row.zone { background: linear-gradient(90deg, #3F55D4 0%, #6F7FE2 38%, #DFE2F6 82%, var(--c-row) 100%); }
.row.zone .rank { color: #0D1550; }

/* Continuous slow blink while the row is marked in-zone.
   Uses an overlay so it never clashes with the show/hide animations. */
.row.zone::after {
  content: ''; position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none;
  animation: zoneBlink 1.5s ease-in-out infinite;
  animation-delay: var(--zd, 0ms);
}
@keyframes zoneBlink {
  0%, 100% { opacity: 0; }
  50% { opacity: 0.4; }
}

.legend { height: 30px; flex-shrink: 0; background: var(--c-footer); display: flex; align-items: center; justify-content: center; gap: 20px; }
.legend-item { display: flex; align-items: center; gap: 7px; }
.legend-swatch { width: 12px; height: 12px; }
.legend-swatch.alive { background: var(--c-bar-alive); }
.legend-swatch.eliminated { background: var(--c-bar-off); }
.legend-label { color: #fff; font-size: 15px; font-weight: 500; letter-spacing: 0.03em; text-transform: uppercase; }

/* Show / hide animations (driven by data.animation) */
.anim-slide { animation: animSlide 0.35s ease both; }
@keyframes animSlide { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: translateX(0); } }
.anim-fade { animation: animFade 0.4s ease both; }
@keyframes animFade { from { opacity: 0; } to { opacity: 1; } }
.anim-pop { animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
@keyframes animPop { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }
.anim-slide-out { animation: animSlideOut 0.3s ease both; }
@keyframes animSlideOut { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(24px); } }
.anim-fade-out { animation: animFadeOut 0.3s ease both; }
@keyframes animFadeOut { from { opacity: 1; } to { opacity: 0; } }
.anim-pop-out { animation: animPopOut 0.25s ease both; }
@keyframes animPopOut { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(0.85); } }

/* ZONE pop-up — upper centre, plays once when Zone Shrink is switched on */
#zone-popup { position: absolute; left: 710px; top: 110px; width: 500px; height: 84px; display: flex; align-items: center; justify-content: center; pointer-events: none; filter: drop-shadow(0 0 16px rgba(30,47,139,0.85)); }
.zbody { position: relative; z-index: 2; width: 270px; height: 84px; display: flex; align-items: center; justify-content: center; opacity: 0; background: linear-gradient(180deg, #2B42B8 0%, #1E2F8B 55%, #16226A 100%); }
.zbody span { color: #fff; font-size: 56px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0; }
.zw { position: relative; z-index: 1; width: 110px; height: 84px; opacity: 0; background: linear-gradient(180deg, #243799, #16226A); }
.zw-l { margin-right: -1px; clip-path: polygon(34px 0, 100% 0, 100% 100%, 0 100%); }
.zw-r { margin-left: -1px; clip-path: polygon(0 0, calc(100% - 34px) 0, 100% 100%, 0 100%); }
#zone-popup.play .zbody { animation: zoneBody 3.4s ease both; }
#zone-popup.play .zbody span { animation: zoneText 3.4s ease both; }
#zone-popup.play .zw-l { animation: zoneWingL 3.4s ease both; }
#zone-popup.play .zw-r { animation: zoneWingR 3.4s ease both; }
@keyframes zoneBody { 0% { opacity: 0; transform: scaleX(0.1); } 12% { opacity: 1; transform: scaleX(1); } 86% { opacity: 1; transform: scaleX(1); } 100% { opacity: 0; transform: scaleX(0.7); } }
@keyframes zoneText { 0%, 10% { opacity: 0; transform: scale(0.7); } 22% { opacity: 1; transform: scale(1); } 86% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }
@keyframes zoneWingL { 0% { opacity: 0; transform: translateX(150px); } 16% { opacity: 1; transform: translateX(0); } 86% { opacity: 1; transform: translateX(0); } 100% { opacity: 0; transform: translateX(120px); } }
@keyframes zoneWingR { 0% { opacity: 0; transform: translateX(-150px); } 16% { opacity: 1; transform: translateX(0); } 86% { opacity: 1; transform: translateX(0); } 100% { opacity: 0; transform: translateX(-120px); } }

#expired-banner { display: none; position: absolute; inset: 0; align-items: center; justify-content: center; background: rgba(5,5,5,0.92); color: #4FD1FF; font-size: 18px; letter-spacing: 2px; z-index: 50; }
</style>
</head>
<body>

<div id="panel">
  <div class="header">
    <div class="col-rank" data-col="rank">#</div>
    <div class="col-team" data-col="team">Team</div>
    <div class="col-fin" data-col="fin">Fin.</div>
    <div class="col-total" data-col="total">Total</div>
    <div class="col-status" data-col="alive">Status</div>
  </div>
  <div id="rows"></div>
  <div class="legend">
    <div class="legend-item"><div class="legend-swatch alive"></div><span class="legend-label">Alive</span></div>
    <div class="legend-item"><div class="legend-swatch eliminated"></div><span class="legend-label">Eliminated</span></div>
  </div>
</div>

<div id="zone-popup"><div class="zw zw-l"></div><div class="zbody"><span>ZONE</span></div><div class="zw zw-r"></div></div>
<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '__WS_URL__';
const ROW_SLOTS = 16;
// What the FIN. column shows: 'elims' (finishes/kills) or 'overall' (points).
const FIN_SOURCE = 'elims';
const DEFAULT_COLUMNS = __DEFAULT_COLUMNS__;
const ZONE_BLINK_PERIOD_MS = 1500;   // must match the 1.5s in .row.zone::after
let data = __INITIAL_DATA__;
let isVisible = false;
let prevZone = false;
let zoneTimer = null;
let expired = false;
const panel = document.getElementById('panel');
const zonePopup = document.getElementById('zone-popup');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function getVisibleColumns() {
  const cols = data.visible_columns;
  return (Array.isArray(cols) && cols.length) ? cols : DEFAULT_COLUMNS;
}

function showFinCol(cols) {
  return FIN_SOURCE === 'elims' ? cols.includes('kills') : (cols.includes('total') || cols.includes('overall'));
}

// TOTAL column (overall points): on when the control panel's overall-points checkbox is ticked
function showTotalCol(cols) {
  return cols.includes('total') || cols.includes('overall');
}

function applyHeaderVisibility(cols) {
  document.querySelectorAll('.header [data-col]').forEach(elm => {
    const key = elm.dataset.col;
    const on = key === 'fin' ? showFinCol(cols)
             : key === 'total' ? showTotalCol(cols)
             : cols.includes(key);
    elm.style.display = on ? '' : 'none';
  });
  panel.classList.toggle('has-total', showTotalCol(cols));
}

// ---- Zone Shrink state (validated: a bad payload can never throw) ----
function zoneState() { const z = data.zone_shrink; return (z && typeof z === 'object') ? z : {}; }
function zoneEnabled() { return !!zoneState().enabled; }
function currentZoneSet() {
  const z = zoneState();
  return new Set(z.enabled && Array.isArray(z.team_ids) ? z.team_ids.map(String) : []);
}

function sortTeams(teams) {
  const pts = t => (t.overall_points != null ? t.overall_points : (t.total_points || 0));
  return teams.slice().sort((a, b) => {
    const aliveA = a.alive > 0, aliveB = b.alive > 0;
    if (aliveA !== aliveB) return aliveA ? -1 : 1;
    if (pts(b) !== pts(a)) return pts(b) - pts(a);
    return (b.elims || 0) - (a.elims || 0);
  });
}

function bars(alive) {
  let h = '';
  for (let i = 0; i < 4; i++) h += `<div class="bar ${i < alive ? 'on' : 'off'}"></div>`;
  return h;
}

// animate: true only for the show animation, so rows that were already on screen
// don't replay their entrance on every live data update.
function renderRows(animate) {
  const cols = getVisibleColumns();
  applyHeaderVisibility(cols);
  const showRank = cols.includes('rank');
  const showTeam = cols.includes('team');
  const showFin = showFinCol(cols);
  const showTotal = showTotalCol(cols);
  const showStatus = cols.includes('alive');

  const zoneSet = currentZoneSet();
  // Keeps every re-render in the same blink phase, so the pulse never
  // restarts or stutters when scores update.
  const phase = -(Date.now() % ZONE_BLINK_PERIOD_MS);

  const teams = sortTeams(Array.isArray(data.teams) ? data.teams : []).slice(0, ROW_SLOTS);
  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  let html = '';
  for (let i = 0; i < ROW_SLOTS; i++) {
    const t = teams[i];
    const rowStyle = `style="${animate ? `animation-delay:${i * 0.04}s;` : ''}--zd:${phase}ms"`;
    // Empty slots stay completely blank, like the reference.
    if (!t) { html += `<div class="row ${animClass}" ${rowStyle}></div>`; continue; }
    const eliminated = (t.alive || 0) === 0;
    const inZone = zoneSet.has(String(t.team));
    const fin = FIN_SOURCE === 'elims'
      ? (t.elims || 0)
      : (t.overall_points != null ? t.overall_points : (t.total_points || 0));
    const total = t.overall_points != null ? t.overall_points : (t.total_points || 0);
    html += `
      <div class="row ${eliminated ? 'eliminated' : ''} ${inZone ? 'zone' : ''} ${animClass}" ${rowStyle}>
        ${showRank ? `<div class="rank">${i + 1}</div>` : ''}
        <div class="team">
          <div class="logo">${t.logo ? `<img src="${esc(t.logo)}" alt="">` : ''}</div>
          <span class="name">${showTeam ? esc(t.team || 'Team ' + (i + 1)) : ''}</span>
        </div>
        ${showFin ? `<div class="fin">${esc(fin)}</div>` : ''}
        ${showTotal ? `<div class="total">${esc(total)}</div>` : ''}
        ${showStatus ? `<div class="status">${bars(t.alive || 0)}</div>` : ''}
      </div>`;
  }
  document.getElementById('rows').innerHTML = html;
}

function playZonePopup() {
  if (zoneTimer) clearTimeout(zoneTimer);
  zonePopup.classList.remove('play');
  void zonePopup.offsetWidth;
  zonePopup.classList.add('play');
  zoneTimer = setTimeout(() => zonePopup.classList.remove('play'), 3600);
}

function playHide() {
  const animType = data.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;
  if (rowEls.length === 0) { panel.style.display = 'none'; return; }
  rowEls.forEach((row, i) => {
    row.classList.add('anim-' + animType + '-out');
    row.style.animationDelay = (((rowEls.length - 1) - i) * 0.03) + 's';
  });
  const perRowDuration = animType === 'pop' ? 250 : 300;
  setTimeout(() => { if (!isVisible) panel.style.display = 'none'; }, (rowEls.length - 1) * 30 + perRowDuration);
}

// Merge, never replace: a partial payload must not wipe teams[] and blank the table.
function mergeData(next) {
  if (!next || typeof next !== 'object') return;
  const keepTeams = data.teams;
  data = Object.assign({}, data, next);
  if (!Array.isArray(next.teams) || next.teams.length === 0) data.teams = keepTeams;
}

function handleMessage(msg, ws) {
  if (msg.event === 'session_expired') {
    expired = true;
    document.getElementById('expired-banner').style.display = 'flex';
    ws.close();
    return;
  }
  if (msg.event === 'session_init') {
    const prevTeams = data.teams;
    data = (msg.data && typeof msg.data === 'object') ? msg.data : {};
    if (!Array.isArray(data.teams) || data.teams.length === 0) data.teams = Array.isArray(prevTeams) ? prevTeams : [];
    renderRows(false);
    prevZone = zoneEnabled();
    isVisible = !!data.visible;
    panel.style.display = isVisible ? 'flex' : 'none';
    return;
  }
  if (msg.event === 'data_update') {
    mergeData(msg.data);
    renderRows(false);
    const nowZone = zoneEnabled();
    if (nowZone && !prevZone && isVisible) playZonePopup();
    prevZone = nowZone;
    return;
  }
  if (msg.event === 'show') {
    mergeData(msg.data);
    panel.style.display = 'flex';
    renderRows(true);
    isVisible = true;
    return;
  }
  if (msg.event === 'hide') {
    mergeData(msg.data);
    playHide();
    return;
  }
}

let pingTimer = null;
function connect() {
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => { if (pingTimer) clearInterval(pingTimer); pingTimer = setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); };
  ws.onmessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.data); } catch (_) { return; }
    try { handleMessage(msg, ws); } catch (err) { console.error('[overlay] message handler failed', err); }
  };
  ws.onclose = () => { if (!expired) setTimeout(connect, 3000); };
  ws.onerror = () => ws.close();
}

renderRows(false);
prevZone = zoneEnabled();
isVisible = !!data.visible;
panel.style.display = isVisible ? 'flex' : 'none';
connect();
</script>
</body>
</html>
"""

def render_jux_live_status_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    return _fill(
        _LIVE_STATUS_HTML,
        ws_url=_ws_url(session_id, api_base_url),  # no overlay tag — main/default path
        initial_data=_safe_json(team_data),
        default_columns=json.dumps(_LIVE_STATUS_DEFAULT_COLUMNS),
    )


# =============================================================================
# 2. WIN PREDICTION — right edge, 4 stacked cards (x 1575-1920, y 255-745)
# =============================================================================

_WIN_PREDICTION_HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>JUxKRAFTON — Win Prediction</title>
__FONT_LINK__
<style>
:root {__COLOR_VARS__}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-display); }

#stack { position: absolute; left: 1575px; top: 255px; width: 345px; display: flex; flex-direction: column; gap: 15px; }

.card { height: 111px; flex-shrink: 0; display: flex; transform: translateX(115%); opacity: 0; transition: transform 0.45s cubic-bezier(0.22,1,0.36,1), opacity 0.35s ease; }
#stack.visible .card { transform: translateX(0); opacity: 1; }
#stack.visible .card:nth-child(2) { transition-delay: 0.06s; }
#stack.visible .card:nth-child(3) { transition-delay: 0.12s; }
#stack.visible .card:nth-child(4) { transition-delay: 0.18s; }

.info { width: 75%; background: var(--c-cream); display: flex; flex-direction: column; color: #000; min-width: 0; }
.line-top { flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding: 0 14px 0 8px; min-height: 0; }
.name { font-size: 34px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.01em; line-height: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.bars { display: flex; gap: 3px; flex-shrink: 0; }
.bar { width: 5px; height: 30px; }
.bar.on { background: var(--c-bar-alive); }
.bar.off { background: var(--c-bar-off); }
.divider { height: 1px; background: #000; margin-left: 8px; flex-shrink: 0; }
.line-bottom { flex: 1; display: flex; align-items: center; justify-content: space-between; padding: 0 14px 0 8px; min-height: 0; }
.wwcd { color: var(--c-accent); font-size: 28px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.02em; }
.pct { font-size: 30px; font-weight: 500; }

.logo-block { width: 25%; background: var(--c-blue); display: flex; align-items: center; justify-content: center; overflow: hidden; }
.logo-block img { max-width: 78%; max-height: 78%; object-fit: contain; display: block; }
.logo-block .placeholder { color: #fff; font-size: 26px; font-weight: 700; opacity: 0.85; }

.card.eliminated .name { opacity: 0.55; }
.card.eliminated .wwcd { color: #9A9A9A; }
.card.eliminated .logo-block img { opacity: 0.5; filter: grayscale(100%); }

#expired-banner { display: none; position: absolute; inset: 0; align-items: center; justify-content: center; background: rgba(5,5,5,0.92); color: #4FD1FF; font-size: 18px; letter-spacing: 2px; z-index: 50; }
</style>
</head>
<body>

<div id="stack"></div>
<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '__WS_URL__';
const SLOTS = 4;
let data = __INITIAL_DATA__;
const stackEl = document.getElementById('stack');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// --- Win % formula. One place to change. ---
function computeWinRate(teams) {
  const wp = data.win_prediction || {};
  const killWeight = wp.kill_weight || 0;
  const totalElims = teams.reduce((s, t) => s + (t.elims || 0), 0) || 1;
  const totalAlive = teams.reduce((s, t) => s + (t.alive || 0), 0);
  const weights = teams.map(t => {
    const aliveShare = t.alive || 0;
    const killShare = (t.elims || 0) / totalElims;
    return (1 - killWeight) * aliveShare + killWeight * killShare * totalAlive;
  });
  const totalWeight = weights.reduce((s, w) => s + w, 0) || 1;
  return weights.map(w => (w / totalWeight) * 100);
}

function featuredTeams() {
  const all = data.teams || [];
  const wp = data.win_prediction || {};
  if (wp.mode === 'manual' && (wp.manual_team_ids || []).length) {
    return wp.manual_team_ids.map(id => all.find(t => t.team === id)).filter(Boolean).slice(0, SLOTS);
  }
  const pts = t => (t.overall_points != null ? t.overall_points : (t.total_points || 0));
  return all.filter(t => (t.alive || 0) > 0).sort((a, b) => pts(b) - pts(a)).slice(0, SLOTS);
}

function bars(alive) {
  let h = '';
  for (let i = 0; i < 4; i++) h += `<div class="bar ${i < alive ? 'on' : 'off'}"></div>`;
  return h;
}

function render() {
  const teams = featuredTeams();
  const pcts = computeWinRate(teams);
  let html = '';
  for (let i = 0; i < SLOTS; i++) {
    const t = teams[i];
    // Empty cards keep the exact structure: cream + blue block, nothing inside.
    if (!t) { html += '<div class="card"><div class="info"></div><div class="logo-block"></div></div>'; continue; }
    const eliminated = (t.alive || 0) === 0;
    const name = t.team || 'Team';
    const logo = t.logo
      ? `<img src="${esc(t.logo)}" alt="">`
      : `<span class="placeholder">${esc(name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase())}</span>`;
    html += `
      <div class="card ${eliminated ? 'eliminated' : ''}">
        <div class="info">
          <div class="line-top"><span class="name">${esc(name)}</span><div class="bars">${bars(t.alive || 0)}</div></div>
          <div class="divider"></div>
          <div class="line-bottom"><span class="wwcd">WWCD</span><span class="pct">${pcts[i].toFixed(0)}%</span></div>
        </div>
        <div class="logo-block">${logo}</div>
      </div>`;
  }
  stackEl.innerHTML = html;
  const wp = data.win_prediction || {};
  // Re-adding the class on the next frame keeps the slide-in transition alive after innerHTML swaps.
  requestAnimationFrame(() => stackEl.classList.toggle('visible', !!wp.visible));
}

let pingTimer = null;
function connect() {
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => { if (pingTimer) clearInterval(pingTimer); pingTimer = setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }
    if (msg.event === 'session_init' || msg.event === 'data_update') {
      data = msg.data || data;
      render();
      return;
    }
    if (msg.event === 'show') {
      data = msg.data || data;
      if (!data.win_prediction) data.win_prediction = {};
      data.win_prediction.visible = true;
      render();
      return;
    }
    if (msg.event === 'hide') {
      if (!data.win_prediction) data.win_prediction = {};
      data.win_prediction.visible = false;
      render();
      return;
    }
  };
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}

render();
connect();
</script>
</body>
</html>
"""


def render_jux_winning_prediction_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    return _fill(
        _WIN_PREDICTION_HTML,
        ws_url=_ws_url(session_id, api_base_url, overlay="win_prediction"),
        initial_data=_safe_json(team_data),
    )


# =============================================================================
# 3. TEAM ELIMINATED — centre (x 720-1220, y 243-455)
#    blue "N FINISHES / TEAM ELIMINATED" panel + gold bolt + cream logo panel + #place badge
# =============================================================================

_TEAM_ELIMINATED_HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>JUxKRAFTON — Team Eliminated</title>
__FONT_LINK__
<style>
:root {__COLOR_VARS__}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-display); }

#notif { position: absolute; left: 720px; top: 243px; width: 500px; height: 212px; }

#n-blue {
  position: absolute; left: 0; top: 56px; width: 340px; height: 156px; background: var(--c-blue);
  display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 8px; padding-left: 34px; overflow: hidden;
  transform: translateX(-140px); opacity: 0; transition: transform 0.45s cubic-bezier(0.22,1,0.36,1), opacity 0.3s ease;
}
#n-head { color: var(--c-gold); font-size: 52px; font-weight: 600; letter-spacing: 0.01em; text-transform: uppercase; line-height: 1; white-space: nowrap; display: inline-block; opacity: 0; transform: translateX(-20px); transition: opacity 0.3s ease 0.25s, transform 0.35s ease 0.25s; }
#n-box { background: #fff; color: #000; padding: 0 8px; height: 43px; display: inline-flex; align-items: center; opacity: 0; transition: opacity 0.3s ease 0.38s; }
#n-box span { font-size: 28px; font-weight: 500; text-transform: uppercase; white-space: nowrap; display: inline-block; }

/* Seam: the blue/cream boundary follows the bolt's exact centre line (measured row by row), hidden under the bolt.
   #n-fill draws the cream left of x=314 where the line goes there; #n-cream is trimmed to the same line where it goes right of 314.
   If you change the bolt's size/tilt/position, this seam needs re-measuring. */
#n-fill {
  position: absolute; left: 290px; top: 56px; width: 60px; height: 156px; background: var(--c-cream);
  clip-path: polygon(32.0px 0px, 31.7px 2px, 31.2px 4px, 30.7px 6px, 30.2px 8px, 29.8px 10px, 29.3px 12px, 29.0px 14px, 28.5px 16px, 28.2px 18px, 27.7px 20px, 27.3px 22px, 26.8px 24px, 26.7px 26px, 26.3px 28px, 26.0px 30px, 25.8px 32px, 25.8px 34px, 26.2px 36px, 26.3px 38px, 26.7px 40px, 26.8px 42px, 27.3px 44px, 27.7px 46px, 28.2px 48px, 28.5px 50px, 29.2px 52px, 30.2px 54px, 31.5px 56px, 33.0px 58px, 34.7px 60px, 36.2px 62px, 37.5px 64px, 38.7px 66px, 40.0px 68px, 41.5px 70px, 42.7px 72px, 43.7px 74px, 44.5px 76px, 45.3px 78px, 45.7px 80px, 45.8px 82px, 46.0px 84px, 46.2px 86px, 46.2px 88px, 45.7px 90px, 45.2px 92px, 44.3px 94px, 43.5px 96px, 42.7px 98px, 41.8px 100px, 41.2px 102px, 40.2px 104px, 39.3px 106px, 38.3px 108px, 37.7px 110px, 36.8px 112px, 36.2px 114px, 35.3px 116px, 34.5px 118px, 33.5px 120px, 32.5px 122px, 31.7px 124px, 30.8px 126px, 30.2px 128px, 29.5px 130px, 28.7px 132px, 27.8px 134px, 26.8px 136px, 26.0px 138px, 25.2px 140px, 24.3px 142px, 23.5px 144px, 22.7px 146px, 21.8px 148px, 21.2px 150px, 20.5px 152px, 20.2px 154px, 20.0px 156px, 60px 156px, 60px 0);
  transform: translateX(90px); opacity: 0; transition: transform 0.45s cubic-bezier(0.22,1,0.36,1) 0.05s, opacity 0.3s ease 0.05s;
}

#n-cream {
  position: absolute; left: 314px; top: 56px; width: 161px; height: 156px; background: var(--c-cream);
  display: flex; align-items: center; justify-content: center; overflow: hidden;
  clip-path: polygon(8.0px 0px, 7.7px 2px, 7.2px 4px, 6.7px 6px, 6.2px 8px, 5.8px 10px, 5.3px 12px, 5.0px 14px, 4.5px 16px, 4.2px 18px, 3.7px 20px, 3.3px 22px, 2.8px 24px, 2.7px 26px, 2.3px 28px, 2.0px 30px, 1.8px 32px, 1.8px 34px, 2.2px 36px, 2.3px 38px, 2.7px 40px, 2.8px 42px, 3.3px 44px, 3.7px 46px, 4.2px 48px, 4.5px 50px, 5.2px 52px, 6.2px 54px, 7.5px 56px, 9.0px 58px, 10.7px 60px, 12.2px 62px, 13.5px 64px, 14.7px 66px, 16.0px 68px, 17.5px 70px, 18.7px 72px, 19.7px 74px, 20.5px 76px, 21.3px 78px, 21.7px 80px, 21.8px 82px, 22.0px 84px, 22.2px 86px, 22.2px 88px, 21.7px 90px, 21.2px 92px, 20.3px 94px, 19.5px 96px, 18.7px 98px, 17.8px 100px, 17.2px 102px, 16.2px 104px, 15.3px 106px, 14.3px 108px, 13.7px 110px, 12.8px 112px, 12.2px 114px, 11.3px 116px, 10.5px 118px, 9.5px 120px, 8.5px 122px, 7.7px 124px, 6.8px 126px, 6.2px 128px, 5.5px 130px, 4.7px 132px, 3.8px 134px, 2.8px 136px, 2.0px 138px, 1.2px 140px, 0.3px 142px, 0.0px 144px, 0.0px 146px, 0.0px 148px, 0.0px 150px, 0.0px 152px, 0.0px 154px, 0.0px 156px, 161px 156px, 161px 0);
  transform: translateX(90px); opacity: 0; transition: transform 0.45s cubic-bezier(0.22,1,0.36,1) 0.05s, opacity 0.3s ease 0.05s;
}
#n-cream img { max-width: 64%; max-height: 64%; object-fit: contain; }
#n-cream .placeholder { color: var(--c-gold); font-size: 60px; font-weight: 700; }

/* Bolt: the PNG is a square canvas with the bolt in the middle, so the box is oversized and centred on the panel seam.
   --bolt-size scales it; left/top below keep it on the panel seam (x=316) and the notif's height (box centre y=116, because the bolt sits slightly above the canvas centre). */
#n-bolt { --bolt-size: 600px; --bolt-tilt: -2deg; position: absolute; width: var(--bolt-size); height: var(--bolt-size); left: calc(320px - var(--bolt-size) / 2); top: calc(123px - var(--bolt-size) / 2); z-index: 3; object-fit: contain; pointer-events: none; transform: rotate(var(--bolt-tilt)) scaleY(0); transform-origin: 50% 30%; transition: transform 0.28s cubic-bezier(0.22,1,0.36,1) 0.15s; }

#n-badge {
  position: absolute; left: 435px; top: 39px; width: 51px; height: 36px; z-index: 4; background: var(--c-gold); color: #000;
  display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 600;
  transform: scale(0); transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1) 0.35s;
}

#notif.visible #n-blue { transform: none; opacity: 1; }
#notif.visible #n-cream { transform: none; opacity: 1; }
#notif.visible #n-fill { transform: none; opacity: 1; }
#notif.visible #n-bolt { transform: rotate(var(--bolt-tilt)) scaleY(1); }
#notif.visible #n-badge { transform: scale(1); }
#notif.visible #n-head { opacity: 1; transform: none; }
#notif.visible #n-box { opacity: 1; }

#expired-banner { display: none; position: absolute; inset: 0; align-items: center; justify-content: center; background: rgba(5,5,5,0.92); color: #4FD1FF; font-size: 18px; letter-spacing: 2px; z-index: 50; }
</style>
</head>
<body>

<div id="notif">
  <div id="n-blue">
    <div id="n-head">0 FINISHES</div>
    <div id="n-box"><span>Team Eliminated</span></div>
  </div>
  <div id="n-fill"></div>
  <div id="n-cream"></div>
  <img id="n-bolt" src="https://cdn.phototourl.com/member/2026-10-07-1eaef447-dc47-4b94-9673-e1bd0f9f0387.png" alt="">
  <div id="n-badge">#12</div>
</div>

<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '__WS_URL__';
let data = __INITIAL_DATA__;
const notifEl = document.getElementById('notif');
const HOLD_MS = 4500;

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Track each team's last-known alive count so we only fire on the 1->0 transition.
let prevAlive = {};
let seenAuto = new Set();
let hideTimer = null;
let lastManualNonce = null;

function isOn() { return !!((data.elim_popup || {}).visible); }

// Shrink text until it fits, so long names / big numbers never overflow the panel.
function fitText(el, maxPx, availPx) {
  let size = maxPx;
  el.style.fontSize = size + 'px';
  while (el.scrollWidth > availPx && size > 18) { size -= 2; el.style.fontSize = size + 'px'; }
}

// Finishing position. Uses the backend's elimination_order when present (same rule
// as the scoring engine: total - order + 1); falls back to "teams still alive + 1".
function placeFor(team) {
  if (team.elimination_order != null) return (data.teams || []).length - team.elimination_order + 1;
  const stillAlive = (data.teams || []).filter(t => t.team !== team.team && (t.alive || 0) > 0).length;
  return stillAlive + 1;
}

function playPopup(team) {
  if (!isOn()) return; // section closed — ignore triggers entirely
  if (hideTimer) clearTimeout(hideTimer);
  const kills = team.elims || 0;
  document.getElementById('n-cream').innerHTML = team.logo
    ? `<img src="${esc(team.logo)}" alt="">`
    : `<span class="placeholder">${esc((team.team || 'T').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase())}</span>`;
  const head = document.getElementById('n-head');
  head.textContent = kills + (kills === 1 ? ' FINISH' : ' FINISHES');
  document.getElementById('n-badge').textContent = '#' + placeFor(team);
  notifEl.classList.remove('visible');
  fitText(head, 52, 270);
  fitText(document.querySelector('#n-box span'), 28, 236);
  void notifEl.offsetWidth; // force reflow so re-trigger restarts the animation
  notifEl.classList.add('visible');
  hideTimer = setTimeout(() => { notifEl.classList.remove('visible'); }, HOLD_MS);
}

function checkAutoTriggers() {
  (data.teams || []).forEach(t => {
    const key = t.team || '';
    const wasAlive = prevAlive[key];
    const nowAlive = t.alive || 0;
    if (wasAlive !== undefined && wasAlive > 0 && nowAlive === 0 && !seenAuto.has(key)) {
      seenAuto.add(key);
      playPopup(t);
    }
    if (nowAlive > 0) seenAuto.delete(key);
    prevAlive[key] = nowAlive;
  });
}

function checkManualTrigger() {
  const trig = (data.elim_popup || {}).manual_trigger;
  if (trig && trig.nonce !== lastManualNonce) {
    lastManualNonce = trig.nonce;
    const team = (data.teams || []).find(t => t.team === trig.team_id);
    if (team) playPopup(team);
  }
}

let pingTimer = null;
function connect() {
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => { if (pingTimer) clearInterval(pingTimer); pingTimer = setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }
    if (msg.event === 'session_init') {
      data = msg.data || data;
      (data.teams || []).forEach(t => { prevAlive[t.team || ''] = t.alive || 0; });
      if (data.elim_popup && data.elim_popup.manual_trigger) lastManualNonce = data.elim_popup.manual_trigger.nonce;
      return;
    }
    if (msg.event === 'data_update') {
      data = msg.data || data;
      checkAutoTriggers();
      checkManualTrigger();
      return;
    }
    if (msg.event === 'show') {
      data = msg.data || data;
      if (!data.elim_popup) data.elim_popup = {};
      data.elim_popup.visible = true;
      return;
    }
    if (msg.event === 'hide') {
      if (!data.elim_popup) data.elim_popup = {};
      data.elim_popup.visible = false;
      notifEl.classList.remove('visible');
      return;
    }
  };
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}

connect();
</script>
</body>
</html>
"""


def render_jux_team_eliminated_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    return _fill(
        _TEAM_ELIMINATED_HTML,
        ws_url=_ws_url(session_id, api_base_url, overlay="elim_popup"),
        initial_data=_safe_json(team_data),
    )
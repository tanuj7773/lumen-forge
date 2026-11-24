"""
Overlay HTML templates served by FastAPI.
Each function returns a complete standalone HTML page
that opens a WebSocket connection and renders in OBS Browser Source.
"""

from datetime import datetime, timezone
import json

def _ws_url(session_id: str, base_url: str) -> str:
    ws = base_url.replace("http://", "ws://").replace("https://", "wss://")
    return f"{ws}/ws/{session_id}"


def render_expired_overlay() -> str:
    return """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Session Expired</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  background: transparent;
  display: flex; align-items: center; justify-content: center;
  height: 100vh; width: 100vw;
  font-family: 'Segoe UI', sans-serif;
}
.expired {
  background: rgba(10, 14, 26, 0.88);
  border: 1px solid rgba(79, 209, 255, 0.25);
  border-radius: 12px;
  padding: 1.5rem 2.5rem;
  text-align: center;
  color: #94A3B8;
  font-size: 0.9rem;
}
.expired span {
  display: block;
  font-size: 1.2rem;
  font-weight: 700;
  color: #4FD1FF;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 0.4rem;
}
.expired a { color: #4FD1FF; text-decoration: underline; }
</style>
</head>
<body>
<div class="expired">
  <span>⚡ Session Expired</span>
  Renew your session at <a href="https://pulsecast.in">pulsecast.in</a>
</div>
</body>
</html>"""


def render_leaderboard_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = str(team_data).replace("'", '"').replace("True", "true").replace("False", "false").replace("None", "null")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Live Leaderboard</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&family=Orbitron:wght@700;800&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{
  background: transparent;
  padding: 16px;
  font-family: 'Rajdhani', sans-serif;
  min-height: 100vh;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
}}
.overlay {{
  width: 340px;
  background: rgba(8, 12, 24, 0.82);
  border: 1px solid rgba(79, 209, 255, 0.2);
  border-radius: 12px;
  overflow: hidden;
  backdrop-filter: blur(12px);
}}
.header {{
  background: linear-gradient(90deg, rgba(79,209,255,0.15) 0%, transparent 100%);
  padding: 10px 14px;
  display: flex; align-items: center; justify-content: space-between;
  border-bottom: 1px solid rgba(79,209,255,0.12);
}}
.header-title {{
  font-family: 'Orbitron', monospace;
  font-size: 0.72rem;
  font-weight: 700;
  color: #4FD1FF;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}}
.live-dot {{
  width: 7px; height: 7px;
  background: #4FD1FF;
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
  box-shadow: 0 0 8px #4FD1FF;
}}
@keyframes pulse {{ 0%,100% {{ opacity: 1; }} 50% {{ opacity: 0.3; }} }}
.team-row {{
  display: flex;
  align-items: center;
  padding: 8px 14px;
  gap: 10px;
  border-bottom: 1px solid rgba(255,255,255,0.04);
  transition: all 0.3s ease;
  position: relative;
}}
.team-row.eliminated {{
  opacity: 0.38;
  background: rgba(0,0,0,0.2);
}}
.rank {{
  font-family: 'Orbitron', monospace;
  font-size: 0.65rem;
  font-weight: 800;
  color: #4FD1FF;
  width: 22px;
  flex-shrink: 0;
}}
.team-row.eliminated .rank {{ color: #374151; }}
.rank-1 {{ color: #FFD700; }}
.rank-2 {{ color: #C0C0C0; }}
.rank-3 {{ color: #CD7F32; }}
.name {{
  flex: 1;
  font-size: 0.95rem;
  font-weight: 700;
  color: #F1F5F9;
  letter-spacing: 0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}}
.team-row.eliminated .name {{
  text-decoration: line-through;
  color: #4B5563;
}}
.stats {{
  display: flex;
  gap: 10px;
  font-size: 0.78rem;
  font-weight: 600;
}}
.kills {{ color: #FB923C; }}
.alive {{ color: #34D399; }}
.alive.zero {{ color: #EF4444; }}
.out-badge {{
  font-size: 0.6rem;
  background: #1F2937;
  color: #6B7280;
  border-radius: 4px;
  padding: 1px 6px;
  letter-spacing: 0.05em;
}}
.footer {{
  padding: 7px 14px;
  display: flex; align-items: center; justify-content: flex-end;
  gap: 5px;
}}
.footer-text {{
  font-size: 0.6rem;
  color: rgba(79,209,255,0.4);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-family: 'Orbitron', monospace;
}}
.entry-animation {{
  animation: slideIn 0.3s ease both;
}}
@keyframes slideIn {{ from {{ opacity: 0; transform: translateX(10px); }} to {{ opacity: 1; transform: translateX(0); }} }}
</style>
</head>
<body>
<div class="overlay" id="overlay">
  <div class="header">
    <span class="header-title" id="match-title">Live Leaderboard</span>
    <span class="live-dot"></span>
  </div>
  <div id="teams"></div>
  <div class="footer">
    <span class="footer-text">PULSECAST</span>
  </div>
</div>

<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};
let ws;

function renderTeams(data) {{
  const container = document.getElementById('teams');
  const teams = (data.teams || []).slice().sort((a, b) => {{
    if (a.eliminated && !b.eliminated) return 1;
    if (!a.eliminated && b.eliminated) return -1;
    const killDiff = (b.kills || 0) - (a.kills || 0);
    if (killDiff !== 0) return killDiff;
    return (b.alive || 0) - (a.alive || 0);
  }});

  if (data.match_title) {{
    document.getElementById('match-title').textContent = data.match_title;
  }}

  container.innerHTML = teams.map((team, i) => {{
    const rank = i + 1;
    const rankClass = rank <= 3 ? `rank-${{rank}}` : '';
    return `
      <div class="team-row ${{team.eliminated ? 'eliminated' : ''}} entry-animation" style="animation-delay: ${{i * 0.05}}s">
        <span class="rank ${{rankClass}}">#${{rank}}</span>
        <span class="name">${{team.name || 'Team ' + (i+1)}}</span>
        <div class="stats">
          <span class="kills">${{team.kills || 0}}💀</span>
          <span class="alive ${{(team.alive || 0) === 0 ? 'zero' : ''}}">${{team.alive || 0}} alive</span>
        </div>
        ${{team.eliminated ? '<span class="out-badge">OUT</span>' : ''}}
      </div>
    `;
  }}).join('');
}}

function connect() {{
  ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ console.log('WS connected'); setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      document.getElementById('overlay').innerHTML = '<div style="padding:1rem;text-align:center;color:#4FD1FF;font-size:0.8rem">Session Expired</div>';
      ws.close();
      return;
    }}
    const data = msg.event === 'session_init' ? msg.data : msg;
    if (data && data.teams) {{ teamData = data; renderTeams(teamData); }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderTeams(teamData);
connect();
</script>
</body>
</html>"""


def render_win_prediction_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = str(team_data).replace("'", '"').replace("True", "true").replace("False", "false").replace("None", "null")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Win Prediction</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&family=Orbitron:wght@700&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{
  background: transparent;
  padding: 16px;
  font-family: 'Rajdhani', sans-serif;
  display: flex; align-items: flex-end; justify-content: flex-start;
  height: 100vh;
}}
.overlay {{
  width: 360px;
  background: rgba(8,12,24,0.85);
  border: 1px solid rgba(79,209,255,0.18);
  border-radius: 12px;
  overflow: hidden;
  backdrop-filter: blur(12px);
}}
.header {{
  padding: 9px 14px;
  background: rgba(79,209,255,0.08);
  border-bottom: 1px solid rgba(79,209,255,0.1);
  font-family: 'Orbitron', monospace;
  font-size: 0.65rem;
  color: #4FD1FF;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  display: flex; justify-content: space-between; align-items: center;
}}
.team-bar {{ padding: 9px 14px; border-bottom: 1px solid rgba(255,255,255,0.04); }}
.team-info {{ display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 0.85rem; font-weight: 700; }}
.team-name {{ color: #F1F5F9; }}
.team-pct {{ color: #4FD1FF; font-family: 'Orbitron', monospace; font-size: 0.75rem; }}
.bar-track {{ height: 6px; background: rgba(255,255,255,0.06); border-radius: 3px; overflow: hidden; }}
.bar-fill {{ height: 100%; border-radius: 3px; transition: width 0.6s cubic-bezier(0.4,0,0.2,1); }}
.eliminated-label {{ font-size: 0.7rem; color: #6B7280; text-align: center; padding: 6px; }}
</style>
</head>
<body>
<div class="overlay">
  <div class="header">
    <span>Win Prediction</span>
    <span id="live-dot" style="width:6px;height:6px;background:#4FD1FF;border-radius:50%;display:inline-block;animation:pulse 2s infinite"></span>
  </div>
  <div id="bars"></div>
</div>
<style>@keyframes pulse{{0%,100%{{opacity:1}}50%{{opacity:.3}}}}</style>
<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};

const COLORS = ['#4FD1FF','#FB923C','#A78BFA','#34D399','#F472B6','#FBBF24'];

function calcPrediction(teams) {{
  const alive = teams.filter(t => !t.eliminated);
  if (!alive.length) return teams.map(() => 0);
  const scores = teams.map(t => t.eliminated ? 0 : ((t.kills || 0) * 2 + (t.alive || 0)));
  const total = scores.reduce((a, b) => a + b, 0);
  return scores.map(s => total > 0 ? Math.round((s / total) * 100) : 0);
}}

function renderBars(data) {{
  const teams = data.teams || [];
  const pcts = calcPrediction(teams);
  document.getElementById('bars').innerHTML = teams
    .map((t, i) => t.eliminated ? `<div class="eliminated-label">${{t.name}} — Eliminated</div>` :
      `<div class="team-bar">
        <div class="team-info"><span class="team-name">${{t.name}}</span><span class="team-pct">${{pcts[i]}}%</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${{pcts[i]}}%;background:${{COLORS[i % COLORS.length]}}"></div></div>
      </div>`
    ).join('');
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onmessage = e => {{
    const msg = JSON.parse(e.data);
    const d = msg.event === 'session_init' ? msg.data : msg;
    if (d && d.teams) {{ teamData = d; renderBars(d); }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
}}

renderBars(teamData);
connect();
</script>
</body>
</html>"""

def render_ff_classic_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    """
    Recreates the original Free Fire leaderboard design exactly:
    - team logo + name on the left (blue gradient row)
    - elims count + 4-bar alive status on the right (dark row)
    - eliminated teams grayscaled
    - auto-sorted: alive teams first (by elims desc), then eliminated teams

    team_data shape expected:
    {
        "teams": [
            {"team": "PHOENIX ESP", "logo": "https://.../A.png", "alive": 2, "elims": 2},
            ...
        ]
    }
    """
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — FF Classic Leaderboard</title>
<style>
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{
  background: transparent;
  font-family: "Gamy Thin", Arial, Helvetica, sans-serif;
}}
.leaderboard {{ width: 360px; }}

.header {{
  display: flex; height: 32px;
  border-bottom: 2px solid #6ee2ff;
}}
.row {{
  display: flex; height: 40px;
  border-bottom: 2px solid #6ee2ff;
}}

.left {{
  flex: 1; display: flex; align-items: center; gap: 10px;
  padding-left: 8px;
}}
.team-logo {{
  width: 23px; height: 23px; object-fit: contain;
  margin-left: -22px;
}}

.right {{
  width: 170px; display: flex; align-items: center;
  justify-content: center; gap: 20px;
}}

.header .left, .header .right {{
  border-top: 2px solid #ffffff;
  background: linear-gradient(to top, #ffffff, #999999);
  padding-top: 2px;
}}
.header .team {{ margin-left: 9px; }}
.header .right span:last-child {{ margin-left: 10px; }}
.header span {{ color: #000; font-size: 16px; font-weight: 600; }}

.row .left {{ background: linear-gradient(to right, #0e4a6b, #1184c2); }}
.row .right {{ background: linear-gradient(to right, #0a0f14, #0d1822); }}

.rank {{ width: 48px; color: #fff; font-size: 16px; }}
.team {{ color: #fff; font-size: 16px; letter-spacing: 0.4px; }}
.pts {{ width: 34px; text-align: center; color: #fff; font-size: 16px; margin-left: -10px; }}

.status {{ display: flex; margin-left: 10px; gap: 4px; }}
.bar {{ width: 8px; height: 22px; }}
.bar.on {{ background: linear-gradient(to bottom, #66d6ff, #2ea8ff); }}
.bar.off {{ background: #003e74; }}

.legend-row {{
  background: linear-gradient(to right, #0a0f14, #0d1822);
  justify-content: center;
}}
.legend-row .left, .legend-row .right {{ display: none; }}
.legend-content {{ display: flex; gap: 22px; align-items: center; }}
.legend-item {{ display: flex; align-items: center; gap: 6px; color: #ffffff; font-size: 12px; font-weight: 600; }}
.legend-box {{ width: 11px; height: 11px; }}
.legend-box.alive {{ background: linear-gradient(to bottom, #66d6ff, #2ea8ff); }}
.legend-box.eliminated {{ background: #003e74; }}

.row.eliminated {{ filter: grayscale(100%); opacity: 1; }}
</style>
</head>
<body>

<div class="leaderboard">
  <div class="header">
    <div class="left">
      <span class="rank">RANK</span>
      <span class="team">TEAMS</span>
    </div>
    <div class="right">
      <span class="pts">ELIMS</span>
      <span>STATUS</span>
    </div>
  </div>

  <div id="rows"></div>

  <div class="row legend-row">
    <div class="legend-content">
      <div class="legend-item">
        <div class="legend-box alive"></div>
        <span>ALIVE</span>
      </div>
      <div class="legend-item">
        <div class="legend-box eliminated"></div>
        <span>ELIMINATED</span>
      </div>
    </div>
  </div>
</div>

<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};

function renderRows(data) {{
  const rows = document.getElementById('rows');
  const teams = (data.teams || []).slice().sort((a, b) => {{
    const aliveA = Number(a.alive), aliveB = Number(b.alive);
    const elimsA = Number(a.elims), elimsB = Number(b.elims);
    if (aliveA > 0 && aliveB === 0) return -1;
    if (aliveA === 0 && aliveB > 0) return 1;
    if (aliveA > 0 && aliveB > 0) return elimsB - elimsA;
    return 0;
  }});

  rows.innerHTML = teams.map((t, i) => {{
    let bars = '';
    const aliveCount = Number(t.alive) || 0;
    for (let b = 0; b < 4; b++) {{
      bars += `<div class="bar ${{aliveCount === 0 ? 'off' : (b < aliveCount ? 'on' : 'off')}}"></div>`;
    }}
    const eliminatedClass = aliveCount === 0 ? 'eliminated' : '';
    return `
      <div class="row ${{eliminatedClass}}">
        <div class="left">
          <span class="rank">#${{i + 1}}</span>
          ${{t.logo ? `<img class="team-logo" src="${{t.logo}}" alt="" onerror="this.style.display='none'">` : ''}}
          <span class="team">${{t.team || 'Team ' + (i + 1)}}</span>
        </div>
        <div class="right">
          <span class="pts">${{t.elims || 0}}</span>
          <div class="status">${{bars}}</div>
        </div>
      </div>
    `;
  }}).join('');
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      document.querySelector('.leaderboard').innerHTML =
        '<div style="padding:1rem;text-align:center;color:#6ee2ff;font-size:0.85rem;background:#0a0f14">Session Expired</div>';
      ws.close();
      return;
    }}
    const data = msg.event === 'session_init' ? msg.data : msg;
    if (data && data.teams) {{ teamData = data; renderRows(teamData); }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderRows(teamData);
connect();
</script>
</body>
</html>"""

def render_ff_v2_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    """
    Second leaderboard variant — with dynamic, toggleable columns
    (Rank / Team / Alive / Kills / Total) and score-driven sorting.

    team_data shape expected:
    {
        "animation": "slide" | "fade" | "pop",
        "visible": true | false,
        "visible_columns": ["rank","team","alive","kills","total"],
        "point_rules": {"placement": {"1": 12, ...}, "per_kill": 1},
        "teams": [
            {
              "team": "...", "logo": "...", "alive": N, "elims": N,
              "kill_points": N, "placement_points": N, "total_points": N,
              "manual_points": N | null, "elimination_order": N | null
            },
            ...
        ]
    }

    Sort behavior:
      - "total" column visible  -> sort by total_points desc
      - else "kills" visible    -> sort by elims desc
      - else                    -> classic fallback (alive-first, then elims desc)

    Event model:
      - "data_update": silent re-render, no animation, regardless of
        visibility — used for stat edits AND column/points-table changes.
      - "show"/"hide": per-row staggered in/out animation on the whole
        leaderboard container's visibility.
    """
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — FF Leaderboard V2</title>
<style>
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{
  background: transparent;
  font-family: 'Rajdhani', Arial, Helvetica, sans-serif;
}}
.leaderboard {{
  width: 360px;
  display: none; /* hidden until an explicit "show" event */
}}

.header {{
  display: flex;
  height: 36px;
  background: #0a0f1a;
  border-bottom: 2px solid #6ee2ff;
}}
.header .left, .header .right {{
  display: flex;
  align-items: center;
}}
.header .left {{ flex: 1; padding-left: 14px; gap: 40px; }}
.header .right {{ flex: 1; justify-content: space-evenly; }}
.header span {{
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}}

.row {{
  display: flex;
  height: 42px;
  border-bottom: 1px solid rgba(110,226,255,0.35);
}}
.left {{
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-left: 10px;
  background: linear-gradient(to right, #1184c2, #0e4a6b 85%);
}}
.right {{
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  background: #0a0f1a;
}}

.team-logo {{
  width: 22px;
  height: 22px;
  border-radius: 4px;
  object-fit: cover;
  background: rgba(255,255,255,0.15);
  flex-shrink: 0;
}}

.rank {{ width: 32px; color: #fff; font-size: 14px; font-weight: 700; flex-shrink: 0; }}
.team {{ color: #fff; font-size: 14px; font-weight: 700; letter-spacing: 0.3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
.pts {{ color: #fff; font-size: 14px; font-weight: 700; text-align: center; min-width: 28px; }}
.pts.total-pts {{ color: #6ee2ff; }}

.status {{ display: flex; gap: 3px; }}
.bar {{ width: 7px; height: 20px; border-radius: 1px; }}
.bar.on {{ background: #4fc3f7; }}
.bar.off {{ background: #0d2a3d; }}

/* eliminated: flat dark gray, NOT a grayscale filter */
.row.eliminated .left {{ background: #4a4a4a; }}
.row.eliminated .right {{ background: #1a1a1a; }}
.row.eliminated .bar.on,
.row.eliminated .bar.off {{ background: #5a5a5a; }}
.row.eliminated .team-logo {{ background: rgba(255,255,255,0.25); }}
.row.eliminated .pts.total-pts {{ color: #9ca3af; }}

/* ── Entry animations ── */
.anim-slide {{ animation: animSlide 0.35s ease both; }}
@keyframes animSlide {{ from {{ opacity: 0; transform: translateX(24px); }} to {{ opacity: 1; transform: translateX(0); }} }}

.anim-fade {{ animation: animFade 0.4s ease both; }}
@keyframes animFade {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}

.anim-pop {{ animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }}
@keyframes animPop {{ from {{ opacity: 0; transform: scale(0.85); }} to {{ opacity: 1; transform: scale(1); }} }}

/* ── Exit animations ── */
.anim-slide-out {{ animation: animSlideOut 0.3s ease both; }}
@keyframes animSlideOut {{ from {{ opacity: 1; transform: translateX(0); }} to {{ opacity: 0; transform: translateX(24px); }} }}

.anim-fade-out {{ animation: animFadeOut 0.3s ease both; }}
@keyframes animFadeOut {{ from {{ opacity: 1; }} to {{ opacity: 0; }} }}

.anim-pop-out {{ animation: animPopOut 0.25s ease both; }}
@keyframes animPopOut {{ from {{ opacity: 1; transform: scale(1); }} to {{ opacity: 0; transform: scale(0.85); }} }}
</style>
</head>
<body>

<div class="leaderboard" id="leaderboard">
  <div class="header">
    <div class="left">
      <span data-col="rank">RANK</span>
      <span data-col="team">TEAMS</span>
    </div>
    <div class="right">
      <span data-col="alive">ALIVE</span>
      <span data-col="kills">KILLS</span>
      <span data-col="total">TOTAL</span>
      <span data-col="overall">OVERALL</span>
    </div>
  </div>
  <div id="rows"></div>
</div>

<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};
let isVisible = false;
const el = document.getElementById('leaderboard');
const DEFAULT_COLUMNS = ['rank', 'team', 'alive', 'kills', 'total', 'overall'];

function getVisibleColumns(data) {{
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}}

function applyHeaderVisibility(visibleColumns) {{
  document.querySelectorAll('.header [data-col]').forEach(elm => {{
    elm.style.display = visibleColumns.includes(elm.dataset.col) ? '' : 'none';
  }});
}}

function sortTeams(teams, visibleColumns) {{
  const list = teams.slice();
  if (visibleColumns.includes('overall')) {{
    list.sort((a, b) => (Number(b.overall_points) || 0) - (Number(a.overall_points) || 0));
  }} else if (visibleColumns.includes('total')) {{
    list.sort((a, b) => (Number(b.total_points) || 0) - (Number(a.total_points) || 0));
  }} else if (visibleColumns.includes('kills')) {{
    list.sort((a, b) => (Number(b.elims) || 0) - (Number(a.elims) || 0));
  }} else {{
    list.sort((a, b) => {{
      const aliveA = Number(a.alive), aliveB = Number(b.alive);
      const elimsA = Number(a.elims), elimsB = Number(b.elims);
      if (aliveA > 0 && aliveB === 0) return -1;
      if (aliveA === 0 && aliveB > 0) return 1;
      if (aliveA > 0 && aliveB > 0) return elimsB - elimsA;
      return 0;
    }});
  }}
  return list;
}}

// Renders team rows. `animate` true => each row gets the anim-* class
// plus a staggered animation-delay (i * 0.05s). `animate` false =>
// rows appear with no animation.
function renderRows(data, animate) {{
  const rows = document.getElementById('rows');
  const visibleColumns = getVisibleColumns(data);
  applyHeaderVisibility(visibleColumns);

  const showRank = visibleColumns.includes('rank');
  const showTeam = visibleColumns.includes('team');
  const showAlive = visibleColumns.includes('alive');
  const showKills = visibleColumns.includes('kills');
  const showTotal = visibleColumns.includes('total');
  const showOverall = visibleColumns.includes('overall');

  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  const teams = sortTeams(data.teams || [], visibleColumns);

  rows.innerHTML = teams.map((t, i) => {{
    let bars = '';
    const aliveCount = Number(t.alive) || 0;
    for (let b = 0; b < 4; b++) {{
      bars += `<div class="bar ${{aliveCount === 0 ? 'off' : (b < aliveCount ? 'on' : 'off')}}"></div>`;
    }}
    const eliminatedClass = aliveCount === 0 ? 'eliminated' : '';
    const delayStyle = animate ? `style="animation-delay: ${{i * 0.05}}s"` : '';

    const leftCells = `
      ${{showRank ? `<span class="rank">#${{i + 1}}</span>` : ''}}
      ${{t.logo ? `<img class="team-logo" src="${{t.logo}}" alt="" onerror="this.style.display='none'">` : ''}}
      ${{showTeam ? `<span class="team">${{t.team || 'Team ' + (i + 1)}}</span>` : ''}}
    `;

    const killVal = (t.kill_points !== undefined && t.kill_points !== null) ? t.kill_points : (t.elims || 0);
    const totalVal = (t.total_points !== undefined && t.total_points !== null) ? t.total_points : 0;
    const overallVal = (t.overall_points !== undefined && t.overall_points !== null)
      ? t.overall_points
      : ((t.cumulative_points || 0) + (t.total_points || 0));

    const rightCells = `
      ${{showAlive ? `<div class="status">${{bars}}</div>` : ''}}
      ${{showKills ? `<span class="pts">${{killVal}}</span>` : ''}}
      ${{showTotal ? `<span class="pts total-pts">${{totalVal}}</span>` : ''}}
      ${{showOverall ? `<span class="pts total-pts">${{overallVal}}</span>` : ''}}
    `;

    return `
      <div class="row ${{eliminatedClass}} ${{animClass}}" ${{delayStyle}}>
        <div class="left">${{leftCells}}</div>
        <div class="right">${{rightCells}}</div>
      </div>
    `;
  }}).join('');
}}

// Animates rows OUT one by one (staggered), then hides the container.
function playHide(data) {{
  const animType = (data && data.animation) || teamData.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;

  if (rowEls.length === 0) {{
    el.style.display = 'none';
    return;
  }}

  rowEls.forEach((row, i) => {{
    row.classList.add('anim-' + animType + '-out');
    const reverseIndex = (rowEls.length - 1) - i;
    row.style.animationDelay = (reverseIndex * 0.05) + 's';
  }});

  const perRowDuration = animType === 'pop' ? 250 : 300;
  const totalDuration = (rowEls.length - 1) * 50 + perRowDuration;

  setTimeout(() => {{
    if (!isVisible) el.style.display = 'none';
  }}, totalDuration);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);

    if (msg.event === 'session_expired') {{
      document.querySelector('.leaderboard').innerHTML =
        '<div style="padding:1rem;text-align:center;color:#6ee2ff;font-size:0.85rem;background:#0a0f1a">Session Expired</div>';
      document.querySelector('.leaderboard').style.display = 'block';
      ws.close();
      return;
    }}

    if (msg.event === 'session_init') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      isVisible = !!teamData.visible;
      el.style.display = isVisible ? 'block' : 'none';
      return;
    }}

    if (msg.event === 'data_update') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      return;
    }}

    if (msg.event === 'show') {{
      teamData = msg.data || {{}};
      el.style.display = 'block';
      renderRows(teamData, true);
      isVisible = true;
      return;
    }}

    if (msg.event === 'hide') {{
      teamData = msg.data || teamData;
      playHide(teamData);
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderRows(teamData, false);
isVisible = !!teamData.visible;
el.style.display = isVisible ? 'block' : 'none';
connect();
</script>
</body>
</html>"""

def render_bgmi_pointtable_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — BGMI Point Table</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{
  background: transparent;
  font-family: 'Oswald', Arial, sans-serif;
}}

.board {{ width: 420px; display: none; }}

.header {{
  display: flex; height: 32px;
  background: linear-gradient(to bottom, #ecd48f,#bf9626);
  border-bottom: 2px solid #8a8a8a;
}}
.header .left {{
  flex: 1; display: flex; align-items: center;
  padding-left: 16px; gap: 38px;
}}
.header .right {{
  width: 210px; display: flex; align-items: center;
  justify-content: space-evenly;
}}
.header span {{
  color: #1a1a1a; font-size: 13px; font-weight: 700;
  letter-spacing: 0.05em; text-transform: uppercase;
}}

.row {{
  position: relative;
  display: flex; height: 38px;
  border-bottom: 1px solid #cfcfcf;
}}
.row.shade-a {{ background: #ffffff; }}
.row.shade-b {{ background: #ececec; }}

.left {{
  flex: 1; display: flex; align-items: center; gap: 9px;
  padding-left: 16px;
}}
.right {{
  width: 210px; display: flex; align-items: center;
  justify-content: space-evenly;
}}

.rank {{ width: 20px; color: #1a1a1a; font-size: 15px; font-weight: 700; }}
.flag {{ width: 17px; height: 12px; object-fit: cover; border-radius: 2px; flex-shrink: 0; }}
.team-logo {{ width: 18px; height: 18px; object-fit: contain; flex-shrink: 0; }}
.team {{
  color: #1a1a1a; font-size: 14px; font-weight: 700; letter-spacing: 0.3px;
  text-transform: uppercase;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}}

.status {{ display: flex; gap: 2px; }}
.bar {{ width: 6px; height: 19px; background: #d8d8d8; }}
.bar.alive {{ background: linear-gradient(to bottom, #ecd48f, #c9a038); }}

.fin, .kills, .total, .overall {{ font-size: 14px; font-weight: 700; color: #1a1a1a; text-align: center; min-width: 24px; }}
.total {{ font-size: 15px; }}
.overall {{ color: #8a6a12; }}

.row.eliminated {{ background: #4a4a4a !important; }}
.row.eliminated .team, .row.eliminated .rank, .row.eliminated .fin,
.row.eliminated .kills, .row.eliminated .total, .row.eliminated .overall {{ color: #cfcfcf; }}
.row.eliminated .bar {{ background: #6a6a6a; }}
.row.eliminated .flag {{ filter: grayscale(100%); opacity: 0.6; }}

.row .elim-tag {{
  position: absolute; inset: 0; z-index: 6;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(to right, #7a1f1f, #4a1010, #7a1f1f);
  color: #f2d78b;
  font-size: 13px; font-weight: 800; letter-spacing: 0.18em;
  text-transform: uppercase;
  transform-origin: center;
  pointer-events: none;
  animation: elimTagPlay 2.2s ease-in-out both;
}}

@keyframes elimTagPlay {{
  0%   {{ opacity: 0; transform: scaleY(0); }}
  12%  {{ opacity: 1; transform: scaleY(1); }}
  78%  {{ opacity: 1; transform: scaleY(1); }}
  100% {{ opacity: 0; transform: scaleY(1); }}
}}

.anim-slide {{ animation: animSlide 0.35s ease both; }}
@keyframes animSlide {{ from {{ opacity: 0; transform: translateX(24px); }} to {{ opacity: 1; transform: translateX(0); }} }}
.anim-fade {{ animation: animFade 0.4s ease both; }}
@keyframes animFade {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
.anim-pop {{ animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }}
@keyframes animPop {{ from {{ opacity: 0; transform: scale(0.85); }} to {{ opacity: 1; transform: scale(1); }} }}
.anim-slide-out {{ animation: animSlideOut 0.3s ease both; }}
@keyframes animSlideOut {{ from {{ opacity: 1; transform: translateX(0); }} to {{ opacity: 0; transform: translateX(24px); }} }}
.anim-fade-out {{ animation: animFadeOut 0.3s ease both; }}
@keyframes animFadeOut {{ from {{ opacity: 1; }} to {{ opacity: 0; }} }}
.anim-pop-out {{ animation: animPopOut 0.25s ease both; }}
@keyframes animPopOut {{ from {{ opacity: 1; transform: scale(1); }} to {{ opacity: 0; transform: scale(0.85); }} }}

.legend {{
  display: flex; align-items: center; justify-content: center; gap: 22px;
  height: 26px;
  background: #1a1a1a;
}}
.legend-item {{ display: flex; align-items: center; gap: 6px; }}
.legend-swatch {{ width: 12px; height: 12px; }}
.legend-swatch.alive {{ background: linear-gradient(to bottom, #ecd48f, #c9a038); }}
.legend-swatch.knocked {{ background: #c0392b; }}
.legend-swatch.eliminated {{ background: #3a3a3a; border: 1px solid #6a6a6a; }}
.legend span {{
  color: #ffffff; font-size: 11px; font-weight: 700;
  letter-spacing: 0.06em; text-transform: uppercase;
}}
</style>
</head>
<body>

<div class="board" id="board">
  <div class="header">
    <div class="left">
      <span data-col="rank">#</span>
      <span data-col="team">Team Name</span>
    </div>
    <div class="right">
      <span data-col="alive">Status</span>
      <span data-col="kills">Kills</span>
      <span data-col="fin">Fin.</span>
      <span data-col="total">Total</span>
      <span data-col="overall">Overall</span>
    </div>
  </div>
  <div id="rows"></div>
  <div class="legend">
    <div class="legend-item"><div class="legend-swatch alive"></div><span>Alive</span></div>
    <div class="legend-item"><div class="legend-swatch knocked"></div><span>Knocked</span></div>
    <div class="legend-item"><div class="legend-swatch eliminated"></div><span>Eliminated</span></div>
  </div>
</div>

<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};
let isVisible = false;
let seenEliminated = new Set();
const boardEl = document.getElementById('board');
const DEFAULT_COLUMNS = ['rank', 'team', 'alive', 'kills', 'fin', 'total', 'overall'];

function teamKey(t, i) {{ return t.team || ('idx_' + i); }}

function getVisibleColumns(data) {{
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}}

function applyHeaderVisibility(visibleColumns) {{
  document.querySelectorAll('.header [data-col]').forEach(elm => {{
    elm.style.display = visibleColumns.includes(elm.dataset.col) ? '' : 'none';
  }});
}}

// Same priority order as FF V2: overall > total > kills > classic fallback
function sortTeams(teams, visibleColumns) {{
  const list = teams.slice();
  if (visibleColumns.includes('overall')) {{
    list.sort((a, b) => (Number(b.overall_points) || 0) - (Number(a.overall_points) || 0));
  }} else if (visibleColumns.includes('total')) {{
    list.sort((a, b) => (Number(b.total_points) || 0) - (Number(a.total_points) || 0));
  }} else if (visibleColumns.includes('kills')) {{
    list.sort((a, b) => (Number(b.elims) || 0) - (Number(a.elims) || 0));
  }} else {{
    list.sort((a, b) => {{
      const aliveA = Number(a.alive), aliveB = Number(b.alive);
      const elimsA = Number(a.elims), elimsB = Number(b.elims);
      if (aliveA > 0 && aliveB === 0) return -1;
      if (aliveA === 0 && aliveB > 0) return 1;
      if (aliveA > 0 && aliveB > 0) return elimsB - elimsA;
      return 0;
    }});
  }}
  return list;
}}

function renderRows(data, animate) {{
  const rows = document.getElementById('rows');
  const visibleColumns = getVisibleColumns(data);
  applyHeaderVisibility(visibleColumns);

  const showRank = visibleColumns.includes('rank');
  const showAlive = visibleColumns.includes('alive');
  const showKills = visibleColumns.includes('kills');
  const showFin = visibleColumns.includes('fin');
  const showTotal = visibleColumns.includes('total');
  const showOverall = visibleColumns.includes('overall');

  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  const teams = sortTeams(data.teams || [], visibleColumns);

  rows.innerHTML = teams.map((t, i) => {{
    const aliveCount = Number(t.alive) || 0;
    const eliminated = aliveCount === 0;
    const key = teamKey(t, i);
    const shade = i % 2 === 0 ? 'shade-a' : 'shade-b';

    const justEliminated = eliminated && t.elimination_order != null && !seenEliminated.has(key);
    if (justEliminated) seenEliminated.add(key);
    if (!eliminated) seenEliminated.delete(key);

    let bars = '';
    for (let b = 0; b < 4; b++) {{
      const on = b < aliveCount;
      bars += `<div class="bar ${{on ? 'alive' : ''}}"></div>`;
    }}

    const rowClasses = ['row', eliminated ? 'eliminated' : shade, animClass].filter(Boolean).join(' ');
    const delayStyle = animate ? `style="animation-delay: ${{i * 0.05}}s"` : '';

    const killVal = (t.kill_points !== undefined && t.kill_points !== null) ? t.kill_points : (t.elims || 0);
    const overallVal = (t.overall_points !== undefined && t.overall_points !== null)
      ? t.overall_points
      : ((t.cumulative_points || 0) + (t.total_points || 0));

    return `
      <div class="${{rowClasses}}" ${{delayStyle}} data-key="${{key}}">
        ${{justEliminated ? '<div class="elim-tag">Team Eliminated</div>' : ''}}
        <div class="left">
          ${{showRank ? `<span class="rank">${{i + 1}}</span>` : ''}}
          ${{t.flag ? `<img class="flag" src="${{t.flag}}" alt="">` : ''}}
          ${{t.logo ? `<img class="team-logo" src="${{t.logo}}" alt="" onerror="this.style.display='none'">` : ''}}
          <span class="team">${{t.team || 'Team ' + (i + 1)}}</span>
        </div>
        <div class="right">
          ${{showAlive ? `<div class="status">${{bars}}</div>` : ''}}
          ${{showKills ? `<span class="kills">${{killVal}}</span>` : ''}}
          ${{showFin ? `<span class="fin">${{t.placement_points ?? 0}}</span>` : ''}}
          ${{showTotal ? `<span class="total">${{t.total_points ?? 0}}</span>` : ''}}
          ${{showOverall ? `<span class="overall">${{overallVal}}</span>` : ''}}
        </div>
      </div>
    `;
  }}).join('');
}}

function playHide(data) {{
  const animType = (data && data.animation) || teamData.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;
  if (rowEls.length === 0) {{ boardEl.style.display = 'none'; return; }}
  rowEls.forEach((row, i) => {{
    row.classList.add('anim-' + animType + '-out');
    const reverseIndex = (rowEls.length - 1) - i;
    row.style.animationDelay = (reverseIndex * 0.05) + 's';
  }});
  const perRowDuration = animType === 'pop' ? 250 : 300;
  const totalDuration = (rowEls.length - 1) * 50 + perRowDuration;
  setTimeout(() => {{ if (!isVisible) boardEl.style.display = 'none'; }}, totalDuration);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      boardEl.innerHTML = '<div style="padding:1rem;text-align:center;color:#4a4a4a;font-size:0.85rem;background:#f4f4f4">Session Expired</div>';
      boardEl.style.display = 'block';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      isVisible = !!teamData.visible;
      boardEl.style.display = isVisible ? 'block' : 'none';
      return;
    }}
    if (msg.event === 'data_update') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      return;
    }}
    if (msg.event === 'show') {{
      teamData = msg.data || {{}};
      boardEl.style.display = 'block';
      renderRows(teamData, true);
      isVisible = true;
      return;
    }}
    if (msg.event === 'hide') {{
      teamData = msg.data || teamData;
      playHide(teamData);
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderRows(teamData, false);
isVisible = !!teamData.visible;
boardEl.style.display = isVisible ? 'block' : 'none';
connect();
</script>
</body>
</html>"""

def render_ribbon_pointtable_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Ribbon Rank Leaderboard</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Roboto+Condensed:wght@400;500;700&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{ background: transparent; font-family: 'Roboto Condensed', Arial, sans-serif; }}

.board {{ width: 460px; display: none; }}

.header-wrap {{ position: relative; }}
.header-notch {{
  position: absolute; top: -14px; left: 0; width: 40px; height: 14px;
  background: #d8cfba;
  clip-path: polygon(0 100%, 100% 100%, 60% 0, 0 0);
  z-index: 1;
}}
.header {{
  position: relative; z-index: 2;
  display: flex; height: 34px;
  background: #f0e9db;
  border-bottom: 3px solid #c0392b;
  padding-left: 70px;
}}
.header .cell {{
  display: flex; align-items: center; justify-content: center;
  color: #1a1a1a; font-family: 'Roboto Condensed', sans-serif;
  font-size: 13px; font-weight: 500;
  letter-spacing: 0.04em; text-transform: uppercase;
}}
.header .team-col {{ flex: 1; justify-content: flex-start; padding-left: 8px; }}
.header .alive-col {{ width: 100px; }}
.header .pts-col, .header .kills-col {{ width: 76px; }}

.row {{
  position: relative;
  display: flex;
  height: 52px;
  margin-bottom: 5px;
}}

/* Shadow duplicate — offset copy behind, creates stacked-card depth */
.row::before {{
  content: '';
  position: absolute;
  top: 4px; left: 4px;
  width: 70px; height: 100%;
  background: #6a1414;
  clip-path: polygon(0 0, 100% 0, 100% 62%, 78% 100%, 0 100%);
  z-index: 0;
}}
.row:nth-child(1)::before {{ background: #8a6a12; }}

.rank-badge {{
  position: relative;
  width: 62px; flex-shrink: 0;
  background: #7a1f1f;
  clip-path: polygon(0 0, 100% 0, 100% 62%, 78% 100%, 0 100%);
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-family: 'Bebas Neue', sans-serif;
  font-size: 28px; letter-spacing: 0.02em;
  z-index: 2;
}}
.rank-badge::before {{
  content: '';
  position: absolute; top: 0; left: 0;
  width: 8px; height: 100%;
  background: transparent;
  z-index: 3;
}}
.row:nth-child(1) .rank-badge {{
  background: #0f1216;
  color: #d4a437;
}}
.row:nth-child(1) .rank-badge::before {{
  background: #d4a437;
}}

.body-wrap {{
  position: relative;
  flex: 1; display: flex;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 6% 100%, 0 82%);
  margin-left: -8px;
  z-index: 2;
  /* soft card shadow under the cream/dark section */
  box-shadow: 0 3px 5px rgba(0,0,0,0.22);
}}

.team-cell {{
  flex: 1; display: flex; align-items: center; gap: 10px;
  padding-left: 24px;
  background: #ede4d3;
}}
.team-logo {{ width: 28px; height: 28px; object-fit: contain; flex-shrink: 0; }}
.team-name {{
  color: #1a1a1a; font-family: 'Roboto Condensed', sans-serif;
  font-size: 17px; font-weight: 700;
  text-transform: uppercase; letter-spacing: 0.3px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}}

.alive-cell {{
  width: 100px; display: flex; align-items: center; justify-content: center; gap: 5px;
  background: #ede4d3;
}}
/* Bar width reduced (was 12px, ~17% narrower now — tell me the exact
   px if you had a specific number in mind, e.g. from a design file) */
.alive-bar {{ width: 10px; height: 26px; border-radius: 0; }}
.alive-bar.on {{ background: #3ecc4a; }}
.alive-bar.off {{ background: #d1332c; }}

.pts-cell, .kills-cell {{
  width: 76px; display: flex; align-items: center; justify-content: center;
  background: #16181c;
  color: #ffffff; font-family: 'Bebas Neue', sans-serif;
  font-size: 24px; letter-spacing: 0.02em;
  border-left: 1px solid rgba(110,226,255,0.45);
}}

.row.eliminated .rank-badge {{ background: #4a4a4a; color: #cfcfcf; }}
.row.eliminated .rank-badge::before {{ background: #6a6a6a; }}
.row.eliminated::before {{ background: #333333; }}
.row.eliminated .team-cell, .row.eliminated .alive-cell {{ background: #cfc7b8; }}
.row.eliminated .team-name {{ color: #6b6558; }}
.row.eliminated .team-logo {{ opacity: 0.4; filter: grayscale(100%); }}
.row.eliminated .pts-cell, .row.eliminated .kills-cell {{ background: #2a2a2a; color: #8a8a8a; border-left-color: rgba(110,226,255,0.15); }}

.row .elim-tag {{
  position: absolute; inset: 0; left: 62px; z-index: 6;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(to right, #7a1f1f, #4a1010, #7a1f1f);
  color: #f2d78b; font-family: 'Roboto Condensed', sans-serif;
  font-size: 13px; font-weight: 700;
  letter-spacing: 0.18em; text-transform: uppercase;
  transform-origin: center; pointer-events: none;
  animation: elimTagPlay 2.2s ease-in-out both;
}}
@keyframes elimTagPlay {{
  0% {{ opacity: 0; transform: scaleY(0); }}
  12% {{ opacity: 1; transform: scaleY(1); }}
  78% {{ opacity: 1; transform: scaleY(1); }}
  100% {{ opacity: 0; transform: scaleY(1); }}
}}

.anim-slide {{ animation: animSlide 0.35s ease both; }}
@keyframes animSlide {{ from {{ opacity: 0; transform: translateX(24px); }} to {{ opacity: 1; transform: translateX(0); }} }}
.anim-fade {{ animation: animFade 0.4s ease both; }}
@keyframes animFade {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
.anim-pop {{ animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }}
@keyframes animPop {{ from {{ opacity: 0; transform: scale(0.85); }} to {{ opacity: 1; transform: scale(1); }} }}
.anim-slide-out {{ animation: animSlideOut 0.3s ease both; }}
@keyframes animSlideOut {{ from {{ opacity: 1; transform: translateX(0); }} to {{ opacity: 0; transform: translateX(24px); }} }}
.anim-fade-out {{ animation: animFadeOut 0.3s ease both; }}
@keyframes animFadeOut {{ from {{ opacity: 1; }} to {{ opacity: 0; }} }}
.anim-pop-out {{ animation: animPopOut 0.25s ease both; }}
@keyframes animPopOut {{ from {{ opacity: 1; transform: scale(1); }} to {{ opacity: 0; transform: scale(0.85); }} }}
</style>
</head>
<body>

<div class="board" id="board">
  <div class="header-wrap">
    <div class="header-notch"></div>
    <div class="header">
      <div class="cell team-col" data-col="team">Team</div>
      <div class="cell alive-col" data-col="alive">Alive</div>
      <div class="cell pts-col" data-col="overall">Pts</div>
      <div class="cell kills-col" data-col="kills">Kills</div>
    </div>
  </div>
  <div id="rows"></div>
</div>

<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};
let isVisible = false;
let seenEliminated = new Set();
const boardEl = document.getElementById('board');
const DEFAULT_COLUMNS = ['rank', 'team', 'alive', 'kills', 'total', 'overall'];

function teamKey(t, i) {{ return t.team || ('idx_' + i); }}

function getVisibleColumns(data) {{
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}}

function applyHeaderVisibility(visibleColumns) {{
  document.querySelectorAll('.header [data-col]').forEach(elm => {{
    elm.style.display = visibleColumns.includes(elm.dataset.col) ? '' : 'none';
  }});
}}

function sortTeams(teams, visibleColumns) {{
  const list = teams.slice();
  if (visibleColumns.includes('overall')) {{
    list.sort((a, b) => (Number(b.overall_points) || 0) - (Number(a.overall_points) || 0));
  }} else if (visibleColumns.includes('total')) {{
    list.sort((a, b) => (Number(b.total_points) || 0) - (Number(a.total_points) || 0));
  }} else if (visibleColumns.includes('kills')) {{
    list.sort((a, b) => (Number(b.elims) || 0) - (Number(a.elims) || 0));
  }} else {{
    list.sort((a, b) => {{
      const aliveA = Number(a.alive), aliveB = Number(b.alive);
      const elimsA = Number(a.elims), elimsB = Number(b.elims);
      if (aliveA > 0 && aliveB === 0) return -1;
      if (aliveA === 0 && aliveB > 0) return 1;
      if (aliveA > 0 && aliveB > 0) return elimsB - elimsA;
      return 0;
    }});
  }}
  return list;
}}

function renderRows(data, animate) {{
  const rows = document.getElementById('rows');
  const visibleColumns = getVisibleColumns(data);
  applyHeaderVisibility(visibleColumns);

  const showAlive = visibleColumns.includes('alive');
  const showKills = visibleColumns.includes('kills');
  const showPts = visibleColumns.includes('overall');

  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  const teams = sortTeams(data.teams || [], visibleColumns);

  rows.innerHTML = teams.map((t, i) => {{
    const aliveCount = Number(t.alive) || 0;
    const eliminated = aliveCount === 0;
    const key = teamKey(t, i);

    const justEliminated = eliminated && t.elimination_order != null && !seenEliminated.has(key);
    if (justEliminated) seenEliminated.add(key);
    if (!eliminated) seenEliminated.delete(key);

    let bars = '';
    for (let b = 0; b < 4; b++) {{
      bars += `<div class="alive-bar ${{b < aliveCount ? 'on' : 'off'}}"></div>`;
    }}

    const rowClasses = ['row', eliminated ? 'eliminated' : '', animClass].filter(Boolean).join(' ');
    const delayStyle = animate ? `style="animation-delay: ${{i * 0.05}}s"` : '';

    const killVal = (t.kill_points !== undefined && t.kill_points !== null) ? t.kill_points : (t.elims || 0);
    const overallVal = (t.overall_points !== undefined && t.overall_points !== null)
      ? t.overall_points
      : ((t.cumulative_points || 0) + (t.total_points || 0));

    return `
      <div class="${{rowClasses}}" ${{delayStyle}} data-key="${{key}}">
        ${{justEliminated ? '<div class="elim-tag">Team Eliminated</div>' : ''}}
        <div class="rank-badge">${{String(i + 1).padStart(2, '0')}}</div>
        <div class="body-wrap">
          <div class="team-cell">
            ${{t.logo ? `<img class="team-logo" src="${{t.logo}}" alt="" onerror="this.style.display='none'">` : ''}}
            <span class="team-name">${{t.team || 'Team ' + (i + 1)}}</span>
          </div>
          ${{showAlive ? `<div class="alive-cell">${{bars}}</div>` : ''}}
          ${{showPts ? `<div class="pts-cell">${{overallVal}}</div>` : ''}}
          ${{showKills ? `<div class="kills-cell">${{killVal}}</div>` : ''}}
        </div>
      </div>
    `;
  }}).join('');
}}

function playHide(data) {{
  const animType = (data && data.animation) || teamData.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;
  if (rowEls.length === 0) {{ boardEl.style.display = 'none'; return; }}
  rowEls.forEach((row, i) => {{
    row.classList.add('anim-' + animType + '-out');
    const reverseIndex = (rowEls.length - 1) - i;
    row.style.animationDelay = (reverseIndex * 0.05) + 's';
  }});
  const perRowDuration = animType === 'pop' ? 250 : 300;
  const totalDuration = (rowEls.length - 1) * 50 + perRowDuration;
  setTimeout(() => {{ if (!isVisible) boardEl.style.display = 'none'; }}, totalDuration);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      boardEl.innerHTML = '<div style="padding:1rem;text-align:center;color:#4a4a4a;font-size:0.85rem;background:#f4f4f4">Session Expired</div>';
      boardEl.style.display = 'block';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      isVisible = !!teamData.visible;
      boardEl.style.display = isVisible ? 'block' : 'none';
      return;
    }}
    if (msg.event === 'data_update') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      return;
    }}
    if (msg.event === 'show') {{
      teamData = msg.data || {{}};
      boardEl.style.display = 'block';
      renderRows(teamData, true);
      isVisible = true;
      return;
    }}
    if (msg.event === 'hide') {{
      teamData = msg.data || teamData;
      playHide(teamData);
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderRows(teamData, false);
isVisible = !!teamData.visible;
boardEl.style.display = isVisible ? 'block' : 'none';
connect();
</script>
</body>
</html>"""

def render_royalpurge_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Ribbon Rank Leaderboard</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{ background: transparent; font-family: 'Chakra Petch', Arial, sans-serif; }}

.board {{
  width: 540px;
  display: none;
  background: #392c58;
}}

.header {{
  display: flex;
  align-items: center;
  height: 58px;
}}
.header .cell {{
  position: relative;
  display: flex; align-items: center; justify-content: center;
  height: 100%;
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 400;
  font-size: 16px;
  letter-spacing: 0.06em; text-transform: uppercase;
}}
.header .cell:not(:first-child)::before {{
  content: '';
  position: absolute; left: 0; top: 16px; bottom: 16px; width: 1px;
  background: #a996d9;
}}
.header .rank-col {{ width: 70px; }}
.header .team-col {{ flex: 1; justify-content: center; }}
.header .alive-col {{ width: 110px; }}
.header .kills-col {{ width: 70px; }}
.header .pts-col {{ width: 72px; }}

.row {{
  position: relative;
  display: flex;
  align-items: center;
  height: 72px;
  border-top: 4px solid #a996d9;
}}

.rank-cell {{
  width: 70px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 600; font-size: 26px;
}}

.team-cell {{
  position: relative;
  height: 100%;
  flex: 1; display: flex; align-items: center; gap: 20px;
  min-width: 220px;
  padding-left: 20px;
}}
.team-cell::before {{
  content: '';
  position: absolute; left: 0; top: 20px; bottom: 20px; width: 1px;
  background: #a996d9;
}}
.team-logo-slot {{ width: 34px; height: 34px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }}
.team-logo {{ width: 100%; height: 100%; object-fit: contain; }}
.team-name {{
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-size: 21px; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.3px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}}

.alive-cell {{
  position: relative;
  height: 100%;
  width: 110px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; gap: 4px;
}}
.alive-cell::before {{
  content: '';
  position: absolute; left: 0; top: 20px; bottom: 20px; width: 1px;
  background: #a996d9;
}}
.alive-bar {{ width: 12px; height: 32px; }}
.alive-bar.on {{ background: #e8bef8; }}
.alive-bar.off {{ background: #221a32; }}

.kills-cell, .pts-cell {{
  position: relative;
  height: 100%;
  width: 70px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 600; font-size: 25px;
}}
.kills-cell::before, .pts-cell::before {{
  content: '';
  position: absolute; left: 0; top: 20px; bottom: 20px; width: 1px;
  background: #a996d9;
}}
.pts-cell {{ width: 72px; }}

.row.eliminated {{ background: #221a32; }}
.row.eliminated .rank-cell {{ color: #8a80a3; }}
.row.eliminated .team-name {{ color: #8a80a3; }}
.row.eliminated .team-logo {{ opacity: 0.4; filter: grayscale(100%); }}
.row.eliminated .kills-cell, .row.eliminated .pts-cell {{ color: #8a80a3; }}
.row.eliminated .alive-bar.off {{ background: #16101f; }}

.row .elim-tag {{
  position: absolute; inset: 0; z-index: 6;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(to right, #392c58, #221a32, #392c58);
  color: #e8bef8; font-family: 'Chakra Petch', sans-serif;
  font-size: 13px; font-weight: 600;
  letter-spacing: 0.18em; text-transform: uppercase;
  transform-origin: center; pointer-events: none;
  animation: elimTagPlay 2.2s ease-in-out both;
}}
@keyframes elimTagPlay {{
  0% {{ opacity: 0; transform: scaleY(0); }}
  12% {{ opacity: 1; transform: scaleY(1); }}
  78% {{ opacity: 1; transform: scaleY(1); }}
  100% {{ opacity: 0; transform: scaleY(1); }}
}}

.legend {{
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 32px;
  height: 56px;
  border-top: 4px solid #a996d9;
}}
.legend-item {{
  display: flex; align-items: center; gap: 12px;
}}
.legend-swatch {{ width: 13px; height: 30px; }}
.legend-swatch.alive {{ background: #e8bef8; }}
.legend-swatch.eliminated {{ background: #221a32; }}
.legend-label {{
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 400; font-size: 16px;
  letter-spacing: 0.06em; text-transform: uppercase;
}}

.anim-slide {{ animation: animSlide 0.35s ease both; }}
@keyframes animSlide {{ from {{ opacity: 0; transform: translateX(24px); }} to {{ opacity: 1; transform: translateX(0); }} }}
.anim-fade {{ animation: animFade 0.4s ease both; }}
@keyframes animFade {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
.anim-pop {{ animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }}
@keyframes animPop {{ from {{ opacity: 0; transform: scale(0.85); }} to {{ opacity: 1; transform: scale(1); }} }}
.anim-slide-out {{ animation: animSlideOut 0.3s ease both; }}
@keyframes animSlideOut {{ from {{ opacity: 1; transform: translateX(0); }} to {{ opacity: 0; transform: translateX(24px); }} }}
.anim-fade-out {{ animation: animFadeOut 0.3s ease both; }}
@keyframes animFadeOut {{ from {{ opacity: 1; }} to {{ opacity: 0; }} }}
.anim-pop-out {{ animation: animPopOut 0.25s ease both; }}
@keyframes animPopOut {{ from {{ opacity: 1; transform: scale(1); }} to {{ opacity: 0; transform: scale(0.85); }} }}
</style>
</head>
<body>

<div class="board" id="board">
  <div class="header">
    <div class="cell rank-col" data-col="rank">#</div>
    <div class="cell team-col" data-col="team">Teams</div>
    <div class="cell alive-col" data-col="alive">Alive</div>
    <div class="cell kills-col" data-col="kills">Kills</div>
    <div class="cell pts-col" data-col="overall">Total</div>
  </div>
  <div id="rows"></div>
  <div class="legend">
    <div class="legend-item">
      <div class="legend-swatch alive"></div>
      <span class="legend-label">Alive</span>
    </div>
    <div class="legend-item">
      <div class="legend-swatch eliminated"></div>
      <span class="legend-label">Eliminated</span>
    </div>
  </div>
</div>

<script>
const WS_URL = '{ws_url}';
let teamData = {initial_data};
let isVisible = false;
let seenEliminated = new Set();
const boardEl = document.getElementById('board');
const DEFAULT_COLUMNS = ['rank', 'team', 'alive', 'kills', 'total', 'overall'];

function teamKey(t, i) {{ return t.team || ('idx_' + i); }}

function getVisibleColumns(data) {{
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}}

function applyHeaderVisibility(visibleColumns) {{
  document.querySelectorAll('.header [data-col]').forEach(elm => {{
    if (elm.dataset.col === 'rank') return;
    elm.style.display = visibleColumns.includes(elm.dataset.col) ? '' : 'none';
  }});
}}

function sortTeams(teams, visibleColumns) {{
  const list = teams.slice();
  if (visibleColumns.includes('overall')) {{
    list.sort((a, b) => (Number(b.overall_points) || 0) - (Number(a.overall_points) || 0));
  }} else if (visibleColumns.includes('total')) {{
    list.sort((a, b) => (Number(b.total_points) || 0) - (Number(a.total_points) || 0));
  }} else if (visibleColumns.includes('kills')) {{
    list.sort((a, b) => (Number(b.elims) || 0) - (Number(a.elims) || 0));
  }} else {{
    list.sort((a, b) => {{
      const aliveA = Number(a.alive), aliveB = Number(b.alive);
      const elimsA = Number(a.elims), elimsB = Number(b.elims);
      if (aliveA > 0 && aliveB === 0) return -1;
      if (aliveA === 0 && aliveB > 0) return 1;
      if (aliveA > 0 && aliveB > 0) return elimsB - elimsA;
      return 0;
    }});
  }}
  return list;
}}

function renderRows(data, animate) {{
  const rows = document.getElementById('rows');
  const visibleColumns = getVisibleColumns(data);
  applyHeaderVisibility(visibleColumns);

  const showAlive = visibleColumns.includes('alive');
  const showKills = visibleColumns.includes('kills');
  const showPts = visibleColumns.includes('overall');

  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  const teams = sortTeams(data.teams || [], visibleColumns);

  rows.innerHTML = teams.map((t, i) => {{
    const aliveCount = Number(t.alive) || 0;
    const eliminated = aliveCount === 0;
    const key = teamKey(t, i);

    const justEliminated = eliminated && t.elimination_order != null && !seenEliminated.has(key);
    if (justEliminated) seenEliminated.add(key);
    if (!eliminated) seenEliminated.delete(key);

    let bars = '';
    for (let b = 0; b < 4; b++) {{
      bars += `<div class="alive-bar ${{b < aliveCount ? 'on' : 'off'}}"></div>`;
    }}

    const rowClasses = ['row', eliminated ? 'eliminated' : '', animClass].filter(Boolean).join(' ');
    const delayStyle = animate ? `style="animation-delay: ${{i * 0.05}}s"` : '';

    const killVal = (t.kill_points !== undefined && t.kill_points !== null) ? t.kill_points : (t.elims || 0);
    const overallVal = (t.overall_points !== undefined && t.overall_points !== null)
      ? t.overall_points
      : ((t.cumulative_points || 0) + (t.total_points || 0));

    return `
      <div class="${{rowClasses}}" ${{delayStyle}} data-key="${{key}}">
        ${{justEliminated ? '<div class="elim-tag">Team Eliminated</div>' : ''}}
        <div class="rank-cell">${{i + 1}}</div>
        <div class="team-cell">
          <div class="team-logo-slot">${{t.logo ? `<img class="team-logo" src="${{t.logo}}" alt="" onerror="this.style.display='none'">` : ''}}</div>
          <span class="team-name">${{t.team || 'Team ' + (i + 1)}}</span>
        </div>
        ${{showAlive ? `<div class="alive-cell">${{bars}}</div>` : ''}}
        ${{showKills ? `<div class="kills-cell">${{killVal}}</div>` : ''}}
        ${{showPts ? `<div class="pts-cell">${{overallVal}}</div>` : ''}}
      </div>
    `;
  }}).join('');
}}

function playHide(data) {{
  const animType = (data && data.animation) || teamData.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;
  if (rowEls.length === 0) {{ boardEl.style.display = 'none'; return; }}
  rowEls.forEach((row, i) => {{
    row.classList.add('anim-' + animType + '-out');
    const reverseIndex = (rowEls.length - 1) - i;
    row.style.animationDelay = (reverseIndex * 0.05) + 's';
  }});
  const perRowDuration = animType === 'pop' ? 250 : 300;
  const totalDuration = (rowEls.length - 1) * 50 + perRowDuration;
  setTimeout(() => {{ if (!isVisible) boardEl.style.display = 'none'; }}, totalDuration);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      boardEl.innerHTML = '<div style="padding:1rem;text-align:center;color:#4a4a4a;font-size:0.85rem;background:#f4f4f4">Session Expired</div>';
      boardEl.style.display = 'block';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      isVisible = !!teamData.visible;
      boardEl.style.display = isVisible ? 'block' : 'none';
      return;
    }}
    if (msg.event === 'data_update') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      return;
    }}
    if (msg.event === 'show') {{
      teamData = msg.data || {{}};
      boardEl.style.display = 'block';
      renderRows(teamData, true);
      isVisible = true;
      return;
    }}
    if (msg.event === 'hide') {{
      teamData = msg.data || teamData;
      playHide(teamData);
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderRows(teamData, false);
isVisible = !!teamData.visible;
boardEl.style.display = isVisible ? 'block' : 'none';
connect();
</script>
</body>
</html>"""

def render_solo_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)
 
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Solo Ribbon Rank</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{ background: transparent; font-family: 'Chakra Petch', Arial, sans-serif; }}
 
.board {{
  width: 540px;
  display: none;
  background: #392c58;
}}
 
.header {{
  display: flex;
  align-items: center;
  height: 58px;
}}
.header .cell {{
  position: relative;
  display: flex; align-items: center; justify-content: center;
  height: 100%;
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 400;
  font-size: 16px;
  letter-spacing: 0.06em; text-transform: uppercase;
}}
.header .cell:not(:first-child)::before {{
  content: '';
  position: absolute; left: 0; top: 16px; bottom: 16px; width: 1px;
  background: #a996d9;
}}
.header .rank-col {{ width: 70px; }}
.header .team-col {{ flex: 1; justify-content: center; }}
.header .alive-col {{ width: 90px; }}
.header .kills-col {{ width: 70px; }}
.header .pts-col {{ width: 72px; }}
 
.row {{
  position: relative;
  display: flex;
  align-items: center;
  height: 72px;
  border-top: 4px solid #a996d9;
}}
 
.rank-cell {{
  width: 70px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 600; font-size: 26px;
}}
 
.team-cell {{
  position: relative;
  height: 100%;
  flex: 1; display: flex; align-items: center; gap: 20px;
  min-width: 220px;
  padding-left: 20px;
}}
.team-cell::before {{
  content: '';
  position: absolute; left: 0; top: 20px; bottom: 20px; width: 1px;
  background: #a996d9;
}}
.team-logo-slot {{ width: 34px; height: 34px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }}
.team-logo {{ width: 100%; height: 100%; object-fit: contain; border-radius: 50%; }}
.team-name {{
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-size: 21px; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.3px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}}
 
.alive-cell {{
  position: relative;
  height: 100%;
  width: 90px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}}
.alive-cell::before {{
  content: '';
  position: absolute; left: 0; top: 20px; bottom: 20px; width: 1px;
  background: #a996d9;
}}
.life-bar {{ width: 46px; height: 32px; }}
.life-bar.on {{ background: #e8bef8; }}
.life-bar.off {{ background: #221a32; }}
 
.kills-cell, .pts-cell {{
  position: relative;
  height: 100%;
  width: 70px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 600; font-size: 25px;
}}
.kills-cell::before, .pts-cell::before {{
  content: '';
  position: absolute; left: 0; top: 20px; bottom: 20px; width: 1px;
  background: #a996d9;
}}
.pts-cell {{ width: 72px; }}
 
.row.eliminated {{ background: #221a32; }}
.row.eliminated .rank-cell {{ color: #8a80a3; }}
.row.eliminated .team-name {{ color: #8a80a3; }}
.row.eliminated .team-logo {{ opacity: 0.4; filter: grayscale(100%); }}
.row.eliminated .kills-cell, .row.eliminated .pts-cell {{ color: #8a80a3; }}
.row.eliminated .life-bar.off {{ background: #16101f; }}
 
.row .elim-tag {{
  position: absolute; inset: 0; z-index: 6;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(to right, #392c58, #221a32, #392c58);
  color: #e8bef8; font-family: 'Chakra Petch', sans-serif;
  font-size: 13px; font-weight: 600;
  letter-spacing: 0.18em; text-transform: uppercase;
  transform-origin: center; pointer-events: none;
  animation: elimTagPlay 2.2s ease-in-out both;
}}
@keyframes elimTagPlay {{
  0% {{ opacity: 0; transform: scaleY(0); }}
  12% {{ opacity: 1; transform: scaleY(1); }}
  78% {{ opacity: 1; transform: scaleY(1); }}
  100% {{ opacity: 0; transform: scaleY(1); }}
}}
 
.legend {{
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 32px;
  height: 56px;
  border-top: 4px solid #a996d9;
}}
.legend-item {{
  display: flex; align-items: center; gap: 12px;
}}
.legend-swatch {{ width: 13px; height: 30px; }}
.legend-swatch.alive {{ background: #e8bef8; }}
.legend-swatch.eliminated {{ background: #221a32; }}
.legend-label {{
  color: #ffffff; font-family: 'Chakra Petch', sans-serif;
  font-weight: 400; font-size: 16px;
  letter-spacing: 0.06em; text-transform: uppercase;
}}
 
.anim-slide {{ animation: animSlide 0.35s ease both; }}
@keyframes animSlide {{ from {{ opacity: 0; transform: translateX(24px); }} to {{ opacity: 1; transform: translateX(0); }} }}
.anim-fade {{ animation: animFade 0.4s ease both; }}
@keyframes animFade {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
.anim-pop {{ animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }}
@keyframes animPop {{ from {{ opacity: 0; transform: scale(0.85); }} to {{ opacity: 1; transform: scale(1); }} }}
.anim-slide-out {{ animation: animSlideOut 0.3s ease both; }}
@keyframes animSlideOut {{ from {{ opacity: 1; transform: translateX(0); }} to {{ opacity: 0; transform: translateX(24px); }} }}
.anim-fade-out {{ animation: animFadeOut 0.3s ease both; }}
@keyframes animFadeOut {{ from {{ opacity: 1; }} to {{ opacity: 0; }} }}
.anim-pop-out {{ animation: animPopOut 0.25s ease both; }}
@keyframes animPopOut {{ from {{ opacity: 1; transform: scale(1); }} to {{ opacity: 0; transform: scale(0.85); }} }}
</style>
</head>
<body>
 
<div class="board" id="board">
  <div class="header">
    <div class="cell rank-col" data-col="rank">#</div>
    <div class="cell team-col" data-col="team">Players</div>
    <div class="cell alive-col" data-col="alive">Status</div>
    <div class="cell kills-col" data-col="kills">Kills</div>
    <div class="cell pts-col" data-col="overall">Total</div>
  </div>
  <div id="rows"></div>
  <div class="legend">
    <div class="legend-item">
      <div class="legend-swatch alive"></div>
      <span class="legend-label">Alive</span>
    </div>
    <div class="legend-item">
      <div class="legend-swatch eliminated"></div>
      <span class="legend-label">Eliminated</span>
    </div>
  </div>
</div>
 
<script>
const WS_URL = '{ws_url}';
const TOP_N = 12;
let teamData = {initial_data};
let isVisible = false;
let seenEliminated = new Set();
const boardEl = document.getElementById('board');
const DEFAULT_COLUMNS = ['rank', 'team', 'alive', 'kills', 'total', 'overall'];
 
function teamKey(t, i) {{ return t.team || ('idx_' + i); }}
 
function getVisibleColumns(data) {{
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}}
 
function applyHeaderVisibility(visibleColumns) {{
  document.querySelectorAll('.header [data-col]').forEach(elm => {{
    if (elm.dataset.col === 'rank') return;
    elm.style.display = visibleColumns.includes(elm.dataset.col) ? '' : 'none';
  }});
}}
 
// Ranks the full player roster and keeps only the top 12. Tie-break order:
// overall_points -> placement_points -> kill_points, all descending. This
// runs client-side so the backend can keep broadcasting the full 48/70
// player roster for the dashboard without the overlay needing a separate
// filtered event.
function topPlayers(teams) {{
  const list = teams.slice();
  list.sort((a, b) => {{
    const overallDiff = (Number(b.overall_points) || 0) - (Number(a.overall_points) || 0);
    if (overallDiff !== 0) return overallDiff;
    const placementDiff = (Number(b.placement_points) || 0) - (Number(a.placement_points) || 0);
    if (placementDiff !== 0) return placementDiff;
    return (Number(b.kill_points) || 0) - (Number(a.kill_points) || 0);
  }});
  return list.slice(0, TOP_N);
}}
 
function renderRows(data, animate) {{
  const rows = document.getElementById('rows');
  const visibleColumns = getVisibleColumns(data);
  applyHeaderVisibility(visibleColumns);
 
  const showAlive = visibleColumns.includes('alive');
  const showKills = visibleColumns.includes('kills');
  const showPts = visibleColumns.includes('overall');
 
  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  const players = topPlayers(data.teams || []);
 
  rows.innerHTML = players.map((t, i) => {{
    const alive = Number(t.alive) || 0;
    const eliminated = alive === 0;
    const key = teamKey(t, i);
 
    const justEliminated = eliminated && t.elimination_order != null && !seenEliminated.has(key);
    if (justEliminated) seenEliminated.add(key);
    if (!eliminated) seenEliminated.delete(key);
 
    const rowClasses = ['row', eliminated ? 'eliminated' : '', animClass].filter(Boolean).join(' ');
    const delayStyle = animate ? `style="animation-delay: ${{i * 0.05}}s"` : '';
 
    const killVal = (t.kill_points !== undefined && t.kill_points !== null) ? t.kill_points : (t.elims || 0);
    const overallVal = (t.overall_points !== undefined && t.overall_points !== null)
      ? t.overall_points
      : ((t.cumulative_points || 0) + (t.total_points || 0));
 
    return `
      <div class="${{rowClasses}}" ${{delayStyle}} data-key="${{key}}">
        ${{justEliminated ? '<div class="elim-tag">Eliminated</div>' : ''}}
        <div class="rank-cell">${{i + 1}}</div>
        <div class="team-cell">
          <div class="team-logo-slot">${{t.logo ? `<img class="team-logo" src="${{t.logo}}" alt="" onerror="this.style.display='none'">` : ''}}</div>
          <span class="team-name">${{t.team || 'Player ' + (i + 1)}}</span>
        </div>
        ${{showAlive ? `<div class="alive-cell"><div class="life-bar ${{alive > 0 ? 'on' : 'off'}}"></div></div>` : ''}}
        ${{showKills ? `<div class="kills-cell">${{killVal}}</div>` : ''}}
        ${{showPts ? `<div class="pts-cell">${{overallVal}}</div>` : ''}}
      </div>
    `;
  }}).join('');
}}
 
function playHide(data) {{
  const animType = (data && data.animation) || teamData.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;
  if (rowEls.length === 0) {{ boardEl.style.display = 'none'; return; }}
  rowEls.forEach((row, i) => {{
    row.classList.add('anim-' + animType + '-out');
    const reverseIndex = (rowEls.length - 1) - i;
    row.style.animationDelay = (reverseIndex * 0.05) + 's';
  }});
  const perRowDuration = animType === 'pop' ? 250 : 300;
  const totalDuration = (rowEls.length - 1) * 50 + perRowDuration;
  setTimeout(() => {{ if (!isVisible) boardEl.style.display = 'none'; }}, totalDuration);
}}
 
function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      boardEl.innerHTML = '<div style="padding:1rem;text-align:center;color:#4a4a4a;font-size:0.85rem;background:#f4f4f4">Session Expired</div>';
      boardEl.style.display = 'block';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      isVisible = !!teamData.visible;
      boardEl.style.display = isVisible ? 'block' : 'none';
      return;
    }}
    if (msg.event === 'data_update') {{
      teamData = msg.data || {{}};
      renderRows(teamData, false);
      return;
    }}
    if (msg.event === 'show') {{
      teamData = msg.data || {{}};
      boardEl.style.display = 'block';
      renderRows(teamData, true);
      isVisible = true;
      return;
    }}
    if (msg.event === 'hide') {{
      teamData = msg.data || teamData;
      playHide(teamData);
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}
 
renderRows(teamData, false);
isVisible = !!teamData.visible;
boardEl.style.display = isVisible ? 'block' : 'none';
connect();
</script>
</body>
</html>"""


def render_cs_char_pick_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    """
    Free Fire MAX Pick/Ban draft overlay — "CS Char Pick" template.

    Unlike the leaderboard overlays, the canvas is transparent everywhere
    EXCEPT the draft bar, which is docked to the bottom of the 1920x1080
    frame. The client supplies their own background/webcam layer in OBS
    underneath this overlay.

    team_data shape expected:
    {
        "leftTeam": {
            "name": "ALL GAMERS GLOBAL",
            "country": "Thailand",
            "flagCode": "th",          # optional ISO-2 code -> flag emoji
            "ban": {"character": "Clu", "image": null},
            "players": [
                {
                  "playerName": "AG.DEW", "character": "Iris", "role": "Sniper",
                  "ability": "https://.../ability_iris.png",   # icon url or emoji, optional
                  "image": "https://.../iris_splash.png",      # character art url, optional
                },
                ...  # up to 4
            ]
        },
        "rightTeam": { ...same shape... },
        "centerTitle": "SEMI FINALS 1",
        "firstPickSide": "left" | "right",
        "draftState": "pick" | "lockswap",
        "activeSide": "left" | "right",
        "timer": 30,
        "visible": true | false
    }

    Event model (matches the rest of Pulsecast's overlays):
      - "session_init": full state on connect, no animation.
      - "data_update": silent re-render (team/player/character edits,
        timer ticks, state toggles) — no animation regardless of visibility.
      - "show" / "hide": docked bar slides in/out. Timer keeps counting
        locally between server pushes so it doesn't stutter on a slow link.
    """
    ws_url = _ws_url(session_id, api_base_url)
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — CS Char Pick Draft</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Anton&family=Rajdhani:wght@500;600;700&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; background: transparent; overflow: hidden; }}
body {{ font-family: 'Rajdhani', sans-serif; position: relative; }}

:root {{
  --red-dark:#8F151B; --red-mid:#B82027; --red:#D52F35; --red-bright:#FF3B3F;
  --gold-dark:#C99B12; --gold-mid:#E9BD24; --gold:#F5D447; --gold-bright:#FFD84A;
  --white:#FFFFFF; --white-2:#E8E8E8; --grey-3:#BDBDBD;
  --title-font:'Anton','Rajdhani',sans-serif;
}}

/* Draft bar is docked to the bottom of the transparent 1920x1080 canvas */
#draft-bar {{
  position: absolute;
  left: 0; right: 0; bottom: 0;
  width: 1920px;
  transform: translateY(120%);
  transition: transform 0.45s cubic-bezier(0.22,1,0.36,1);
  z-index: 10;
}}
#draft-bar.visible {{ transform: translateY(0); }}

.stripe-row {{ width:100%; height:5px; display:flex; background:linear-gradient(90deg, var(--red-dark), var(--red-bright) 30%, var(--gold) 50%, var(--red-bright) 70%, var(--red-dark)); }}

#first-pick-label {{
  position:absolute; top:-28px; left:50%; transform:translateX(-50%);
  z-index:20; background:#0a0a0a; border:1px solid rgba(255,255,255,.55);
  padding:5px 16px 5px 12px; display:flex; align-items:center; gap:8px;
  clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%);
}}
#first-pick-label .arrow {{ width:0;height:0; border-top:6px solid transparent; border-bottom:6px solid transparent; border-right:9px solid var(--gold); }}
#first-pick-label.pointing-right .arrow {{ order:2; border-right:none; border-left:9px solid var(--gold); }}
#first-pick-label span.txt {{ font-family:var(--title-font); font-size:14px; letter-spacing:1.5px; color:var(--gold); text-transform:uppercase; }}

#header {{ width:100%; height:64px; display:flex; align-items:stretch; background:linear-gradient(180deg,#0c0c0c 0,#060606 100%); border-bottom:2px solid #000; }}
.header-side {{ flex:1 1 0; display:flex; align-items:center; padding:0 34px; background:#0A0A0A; }}
.header-side.right {{ justify-content:flex-end; }}
.team-id {{ display:flex; align-items:center; gap:14px; }}
.header-side.right .team-id {{ flex-direction:row-reverse; }}
.team-name-hdr {{ font-family:var(--title-font); font-size:22px; letter-spacing:1.5px; color:#fff; text-transform:uppercase; white-space:nowrap; }}
.flag-emoji {{ font-size:20px; }}

.header-center {{
  flex:0 0 460px; position:relative; display:flex; align-items:center; justify-content:center;
  background:linear-gradient(180deg,#151010 0,#0a0a0a 100%);
  clip-path:polygon(4% 0,96% 0,100% 100%,0 100%); margin:0 -18px; z-index:2;
}}
.center-title {{ font-family:var(--title-font); font-size:30px; letter-spacing:3px; color:#fff; text-transform:uppercase; text-shadow:0 2px 10px rgba(0,0,0,.6); }}

#divider-line {{
  width:100%; height:5px;
  background:linear-gradient(90deg, #050505 0, var(--red-mid) 8%, #fff 15%, var(--gold) 50%, #fff 85%, var(--red-mid) 92%, #050505 100%);
  box-shadow:0 0 14px rgba(255,216,74,.5);
}}

#draft-row {{ width:100%; height:340px; display:flex; align-items:stretch; }}
.team-panel {{ flex:1; display:flex; }}
.team-panel.right {{ flex-direction:row-reverse; }}

.ban-card {{ width:140px; flex:none; position:relative; background:linear-gradient(180deg,#2b2b2b 0,#131313 100%); border:1px solid #3a3a3a; display:flex; flex-direction:column; overflow:hidden; }}
.ban-card .char-art {{ flex:1; position:relative; overflow:hidden; }}
.ban-card .char-art img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center top; filter:grayscale(1) contrast(1.15) brightness(.8); }}
.ban-card .char-art .fallback {{ position:absolute; inset:0; background:radial-gradient(ellipse at 50% 20%,#4a4a4a 0,#222 70%); }}
.ban-card .slash {{ position:absolute; inset:-20% -40%; background:linear-gradient(105deg, transparent 46%, rgba(213,47,53,.9) 48%, rgba(213,47,53,.9) 52%, transparent 54%); }}
.ban-card .name-strip {{ background:#000; text-align:center; padding:7px 4px 4px; }}
.ban-card .name-strip .cname {{ font-family:var(--title-font); font-size:16px; color:#eee; }}
.ban-card .ban-tag {{ background:var(--grey-3); text-align:center; padding:3px 0 5px; }}
.ban-card .ban-tag span {{ font-family:var(--title-font); font-size:12px; letter-spacing:2px; color:#111; }}

.char-card {{ width:140px; flex:none; position:relative; display:flex; flex-direction:column; border-left:1px solid rgba(0,0,0,.4); }}
.team-panel.left .char-card {{ background:linear-gradient(180deg, var(--red-mid) 0, var(--red-dark) 100%); }}
.team-panel.right .char-card {{ background:linear-gradient(180deg, var(--gold-mid) 0, var(--gold-dark) 100%); }}

.role-strip {{ height:25px; display:flex; align-items:center; gap:6px; padding:0 8px; }}
.team-panel.left .role-strip {{ background:rgba(0,0,0,.28); }}
.team-panel.right .role-strip {{ background:rgba(0,0,0,.22); }}
.role-strip .role-name {{ font-weight:700; font-size:12.5px; letter-spacing:.4px; color:#fff; }}
.team-panel.right .role-strip .role-name {{ color:#1a1200; }}

.char-art-wrap {{ flex:1; position:relative; overflow:hidden; }}
.char-art-wrap img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center top; }}
.char-art-wrap .fallback {{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-family:var(--title-font); font-size:36px; color:rgba(255,255,255,.35); }}

.ability-icon {{ position:absolute; right:7px; bottom:7px; width:26px; height:26px; background:#0a0a0a; border:1px solid rgba(255,255,255,.65); display:flex; align-items:center; justify-content:center; overflow:hidden; z-index:3; }}
.ability-icon img {{ width:100%; height:100%; object-fit:cover; }}
.ability-icon span {{ font-size:13px; }}

.name-strip {{ background:#000; padding:5px 6px 3px; text-align:center; }}
.name-strip .char-name {{ font-family:var(--title-font); font-size:16px; color:#fff; line-height:1.05; }}
.name-strip .player-tag {{ font-weight:600; font-size:11px; letter-spacing:.4px; color:var(--grey-3); padding-bottom:4px; }}
.team-panel.left .name-strip .player-tag {{ color:#e8a2a4; }}
.team-panel.right .name-strip .player-tag {{ color:#f0dd9a; }}

.char-card.empty .char-art-wrap {{ display:flex; align-items:center; justify-content:center; }}
.char-card.empty .empty-mark {{ font-family:var(--title-font); font-size:30px; color:rgba(255,255,255,.25); }}

.center-panel {{
  flex:0 0 240px; position:relative; background:#050505; clip-path:polygon(10% 0,90% 0,100% 100%,0% 100%);
  margin:0 -20px; display:flex; flex-direction:column; align-items:center; justify-content:center; z-index:3;
}}
.timer-num {{ font-family:var(--title-font); font-size:130px; line-height:.9; color:var(--gold); transition:color .25s ease; text-shadow:0 4px 24px rgba(0,0,0,.7); }}
.timer-num.state-lock {{ color:#fff; }}
.timer-num.urgent {{ animation:pulse .6s ease infinite; }}
@keyframes pulse {{ 0%,100%{{transform:scale(1);}} 50%{{transform:scale(1.06);}} }}
.state-label {{ font-family:var(--title-font); font-size:22px; letter-spacing:4px; color:var(--gold); margin-top:2px; transition:color .25s ease; }}
.state-label.state-lock {{ color:#fff; }}
.turn-arrow {{ position:absolute; top:50%; width:0; height:0; border-top:14px solid transparent; border-bottom:14px solid transparent; transform:translateY(-50%); }}
.turn-arrow.to-left {{ left:-6px; border-right:18px solid var(--gold); }}
.turn-arrow.to-right {{ right:-6px; border-left:18px solid var(--gold); }}
.turn-arrow.hidden {{ display:none; }}

#bottom-border {{ width:100%; height:22px; background:#000; display:flex; overflow:hidden; }}
#bottom-border .zig {{ flex:1; height:100%; background:repeating-linear-gradient(115deg, var(--red-dark) 0 14px, var(--red-bright) 14px 18px, #000 18px 30px, var(--white-2) 30px 33px, #000 33px 46px); opacity:.9; }}
#bottom-border .mid-gap {{ flex:0 0 240px; height:100%; background:repeating-linear-gradient(115deg, var(--gold-dark) 0 10px, transparent 10px 22px); opacity:.6; }}

#expired-banner {{
  display:none; position:absolute; inset:0; align-items:center; justify-content:center;
  background:rgba(5,5,5,.92); color:#4FD1FF; font-family:var(--title-font); font-size:22px; letter-spacing:2px; z-index:50;
}}
</style>
</head>
<body>

<div id="draft-bar">
  <div id="first-pick-label">
    <div class="arrow"></div>
    <span class="txt" id="first-pick-text">First Pick</span>
  </div>

  <div class="stripe-row"></div>

  <div id="header">
    <div class="header-side left">
      <div class="team-id">
        <span class="team-name-hdr" id="hdr-left-name">TEAM A</span>
        <span class="flag-emoji" id="hdr-left-flag"></span>
      </div>
    </div>
    <div class="header-center"><div class="center-title" id="hdr-center-title">MATCH</div></div>
    <div class="header-side right">
      <div class="team-id">
        <span class="team-name-hdr" id="hdr-right-name">TEAM B</span>
        <span class="flag-emoji" id="hdr-right-flag"></span>
      </div>
    </div>
  </div>

  <div id="divider-line"></div>

  <div id="draft-row">
    <div class="team-panel left" id="panel-left"></div>
    <div class="center-panel" id="center-panel">
      <div class="turn-arrow to-left hidden" id="arrow-left"></div>
      <div class="timer-num" id="timer-num">30</div>
      <div class="state-label" id="state-label">PICK</div>
      <div class="turn-arrow to-right hidden" id="arrow-right"></div>
    </div>
    <div class="team-panel right" id="panel-right"></div>
  </div>

  <div id="bottom-border"><div class="zig"></div><div class="mid-gap"></div><div class="zig"></div></div>
</div>

<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
const FLAG_EMOJI = {{ th:'\\u{{1F1F9}}\\u{{1F1ED}}', vn:'\\u{{1F1FB}}\\u{{1F1F3}}', in:'\\u{{1F1EE}}\\u{{1F1F3}}', id:'\\u{{1F1EE}}\\u{{1F1E9}}', ph:'\\u{{1F1F5}}\\u{{1F1ED}}', my:'\\u{{1F1F2}}\\u{{1F1FE}}', sg:'\\u{{1F1F8}}\\u{{1F1EC}}', br:'\\u{{1F1E7}}\\u{{1F1F7}}', mx:'\\u{{1F1F2}}\\u{{1F1FD}}', us:'\\u{{1F1FA}}\\u{{1F1F8}}' }};

let state = {initial_data};
let isVisible = false;
let timerHandle = null;
const bar = document.getElementById('draft-bar');

function flag(code) {{
  return FLAG_EMOJI[(code || '').toLowerCase()] || '';
}}

function roleGlyph(role) {{
  const map = {{ Sniper:'\\u25CE', Bomber:'\\u2726', Rusher:'\\u27A4', Support:'\\u2665', Supporter:'\\u2665' }};
  return map[role] || '\\u2022';
}}

function renderBan(team) {{
  const ban = team.ban || {{}};
  return `
    <div class="ban-card">
      <div class="char-art">
        ${{ban.image ? `<img src="${{ban.image}}" alt="${{ban.character||''}}">` : '<div class="fallback"></div>'}}
        <div class="slash"></div>
      </div>
      <div class="name-strip"><span class="cname">${{ban.character || '\\u2014'}}</span></div>
      <div class="ban-tag"><span>BAN</span></div>
    </div>`;
}}

function renderCharCard(p) {{
  if (!p) {{
    return `
      <div class="char-card empty">
        <div class="role-strip"><span class="role-name">\\u2014</span></div>
        <div class="char-art-wrap"><span class="empty-mark">?</span></div>
        <div class="name-strip"><div class="char-name">\\u2014</div><div class="player-tag">\\u2014</div></div>
      </div>`;
  }}
  const abilityInner = p.ability && /^https?:/i.test(p.ability)
    ? `<img src="${{p.ability}}" alt="">`
    : `<span>${{p.ability || ''}}</span>`;
  return `
    <div class="char-card">
      <div class="role-strip"><span class="role-name">${{roleGlyph(p.role)}} ${{p.role || ''}}</span></div>
      <div class="char-art-wrap">
        ${{p.image ? `<img src="${{p.image}}" alt="${{p.character||''}}">` : `<div class="fallback">${{(p.character||'?').charAt(0).toUpperCase()}}</div>`}}
        <div class="ability-icon">${{abilityInner}}</div>
      </div>
      <div class="name-strip">
        <div class="char-name">${{p.character || '\\u2014'}}</div>
        <div class="player-tag">${{p.playerName || ''}}</div>
      </div>
    </div>`;
}}

function render(animateTimer) {{
  const lt = state.leftTeam || {{}};
  const rt = state.rightTeam || {{}};

  document.getElementById('hdr-left-name').textContent = (lt.name || 'TEAM A').toUpperCase();
  document.getElementById('hdr-right-name').textContent = (rt.name || 'TEAM B').toUpperCase();
  document.getElementById('hdr-left-flag').textContent = flag(lt.flagCode);
  document.getElementById('hdr-right-flag').textContent = flag(rt.flagCode);
  document.getElementById('hdr-center-title').textContent = (state.centerTitle || '').toUpperCase();

  const fpSide = state.firstPickSide === 'right' ? 'right' : 'left';
  document.getElementById('first-pick-text').textContent =
    ((fpSide === 'left' ? lt.name : rt.name) || '') + ' \\u2014 First Pick';
  document.getElementById('first-pick-label').classList.toggle('pointing-right', fpSide === 'right');

  document.getElementById('panel-left').innerHTML =
    renderBan(lt) + (lt.players || []).slice(0, 4).map(renderCharCard).join('');
  document.getElementById('panel-right').innerHTML =
    (rt.players || []).slice(0, 4).map(renderCharCard).join('') + renderBan(rt);

  const isLock = state.draftState === 'lockswap';
  const timerEl = document.getElementById('timer-num');
  const stateEl = document.getElementById('state-label');
  timerEl.textContent = state.timer ?? 0;
  timerEl.classList.toggle('state-lock', isLock);
  stateEl.classList.toggle('state-lock', isLock);
  stateEl.textContent = isLock ? 'LOCK/SWAP' : 'PICK';
  timerEl.classList.toggle('urgent', (state.timer ?? 0) <= 5 && (state.timer ?? 0) > 0);

  document.getElementById('arrow-left').classList.toggle('hidden', state.activeSide !== 'left');
  document.getElementById('arrow-right').classList.toggle('hidden', state.activeSide !== 'right');
}}

// Local countdown so the timer doesn't stutter between server pushes.
// Any incoming data_update / session_init overwrites state.timer directly.
function startLocalTicker() {{
  if (timerHandle) clearInterval(timerHandle);
  timerHandle = setInterval(() => {{
    if (typeof state.timer === 'number' && state.timer > 0) {{
      state.timer -= 1;
      render();
    }}
  }}, 1000);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);

    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}

    if (msg.event === 'session_init') {{
      state = msg.data || {{}};
      render();
      isVisible = !!state.visible;
      bar.classList.toggle('visible', isVisible);
      startLocalTicker();
      return;
    }}

    if (msg.event === 'data_update') {{
      state = msg.data || {{}};
      render();
      return;
    }}

    if (msg.event === 'show') {{
      state = msg.data || state;
      isVisible = true;
      bar.classList.add('visible');
      render();
      return;
    }}

    if (msg.event === 'hide') {{
      state = msg.data || state;
      isVisible = false;
      bar.classList.remove('visible');
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

render();
isVisible = !!state.visible;
bar.classList.toggle('visible', isVisible);
startLocalTicker();
connect();
</script>
</body>
</html>"""

# CS Overlays


from typing import Optional, TypedDict, List
import json


def _ws_url(session_id: str, base_url: str, overlay: str | None = None) -> str:
    ws = base_url.replace("http://", "ws://").replace("https://", "wss://")
    url = f"{ws}/ws/{session_id}"
    if overlay:
        url += f"?overlay={overlay}"
    return url


class TeamData(TypedDict, total=False):
    name: str
    full_name: str
    flag_url: Optional[str]
    logo_url: Optional[str]
    score: int                    # map/series score (e.g. BO5 games won) — NOT round wins
    players_alive: List[bool]     # one entry per roster player, True = alive, False = eliminated


DEFAULT_LEFT_TEAM: TeamData = {
    "name": "HEV",
    "full_name": "HEAVY",
    "flag_url": None,
    "logo_url": None,
    "score": 2,
    "players_alive": [True, True, True, True],
}

DEFAULT_RIGHT_TEAM: TeamData = {
    "name": "AG",
    "full_name": "AG",
    "flag_url": None,
    "logo_url": None,
    "score": 1,
    "players_alive": [True, True, False, True],
}

DEFAULT_FONTS = {
    "display": "'Bebas Neue', 'Arial Narrow', sans-serif",
    "body": "'Rajdhani', 'Arial Narrow', sans-serif",
    "score": "'Teko', 'Bebas Neue', 'Arial Narrow', sans-serif",
}

DEFAULT_TOP_SCOREBOARD_DATA = {
    "map_reserved_width": 300,
    "bar_height": 88,
    "game_number": 1,
    "bo_format": "BO5",
    "round_current": 1,
    "round_total": 11,
    "tournament_stage": "GROUP STAGE",
    "tournament_logo_url": None,
    "fonts": DEFAULT_FONTS,
    "left_team": DEFAULT_LEFT_TEAM,
    "right_team": DEFAULT_RIGHT_TEAM,
    "visible": True,
}


def render_top_scoreboard(session_id: str, data: dict, api_base_url: str) -> str:
    """
    Live top scoreboard bar (GAME n / BOx / team vs team / map score /
    ROUND x-y / tournament stage / logo).

    Event model (matches render_cs_round_overlay):
      - "session_init": full state on connect, no animation.
      - "data_update": silent re-render — score/round/alive-square edits
        never animate, regardless of visibility.
      - "show" / "hide": the bar fades in/out as a whole.

    `data` shape — all keys optional, merged over DEFAULT_TOP_SCOREBOARD_DATA:
    {
        "map_reserved_width": 300,   # px left fully transparent for the minimap overlay
        "bar_height": 88,
        "game_number": 2,
        "bo_format": "BO5",
        "round_current": 4,          # current round within this map — normally
        "round_total": 11,           #   just mirror max_rounds from the round-strip data
        "tournament_stage": "SEMI FINALS 1",
        "tournament_logo_url": None,
        "fonts": {"display": "...", "body": "...", "score": "..."},
        "left_team": TeamData,       # .score here = MAP/SERIES score, not round wins
        "right_team": TeamData,
        "visible": True,
    }
    """
    ws_url = _ws_url(session_id, api_base_url, overlay="top_bar")
    merged = {**DEFAULT_TOP_SCOREBOARD_DATA, **data}
    merged["fonts"] = {**DEFAULT_FONTS, **data.get("fonts", {})}
    merged["left_team"] = {**DEFAULT_LEFT_TEAM, **data.get("left_team", {})}
    merged["right_team"] = {**DEFAULT_RIGHT_TEAM, **data.get("right_team", {})}
    initial_data = json.dumps(merged)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Pulsecast — Top Scoreboard</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Teko:wght@500;600;700&family=Rajdhani:wght@600;700&display=swap" rel="stylesheet">
<style>
  :root {{
    --bg-panel: #101012;
    --bg-chip: #1a1a1d;
    --red: #E4141F;
    --gold: #F4D23C;
    --white: #FFFFFF;
    --grey: #B9BABE;
    --eliminated: #E4141F;
    --bar-h: 88px;
    --map-w: 300px;
    --font-display: 'Bebas Neue', 'Arial Narrow', sans-serif;
    --font-body: 'Rajdhani', 'Arial Narrow', sans-serif;
    --font-score: 'Teko', 'Bebas Neue', 'Arial Narrow', sans-serif;
  }}

  * {{ margin: 0; padding: 0; box-sizing: border-box; }}

  html, body {{
    width: 1920px;
    height: 1080px;
    background: transparent;
    overflow: hidden;
    font-family: var(--font-body);
  }}

  .scoreboard {{
    position: absolute;
    top: 0;
    left: 0;
    width: 1920px;
    height: var(--bar-h);
    display: flex;
    align-items: stretch;
    transition: transform 0.4s cubic-bezier(0.22,1,0.36,1), opacity 0.3s ease;
    transform: translateY(-100%);
    opacity: 0;
  }}
  .scoreboard.visible {{ transform: translateY(0%); opacity: 1; }}

  .map-gap {{
    width: var(--map-w);
    height: 100%;
    background: transparent;
    flex-shrink: 0;
  }}

  .bar-inner {{
    flex: 1;
    height: 100%;
    display: flex;
    align-items: stretch;
    background: var(--bg-panel);
    border-bottom: 2px solid rgba(228, 20, 31, 0.55);
  }}

  .divider {{
    width: 1px;
    align-self: stretch;
    background: rgba(255, 255, 255, 0.14);
  }}

  .corner-brackets {{ position: relative; }}
  .corner-brackets::before,
  .corner-brackets::after,
  .corner-brackets .bl,
  .corner-brackets .br {{
    content: "";
    position: absolute;
    width: 12px;
    height: 12px;
    border-color: var(--red);
  }}
  .corner-brackets::before {{ top: 6px; left: 6px; border-top: 2px solid var(--red); border-left: 2px solid var(--red); }}
  .corner-brackets::after {{ top: 6px; right: 6px; border-top: 2px solid var(--red); border-right: 2px solid var(--red); }}
  .corner-brackets .bl {{ bottom: 6px; left: 6px; border-bottom: 2px solid var(--red); border-left: 2px solid var(--red); }}
  .corner-brackets .br {{ bottom: 6px; right: 6px; border-bottom: 2px solid var(--red); border-right: 2px solid var(--red); }}

  .game-panel {{
    width: 140px; height: 100%;
    display: flex; flex-direction: column; align-items: flex-start; justify-content: center;
    padding-left: 20px; flex-shrink: 0;
  }}
  .game-panel .game-line {{ font-family: var(--font-display); font-size: 22px; letter-spacing: 1px; color: var(--white); line-height: 1.2; }}
  .game-panel .bo-line {{ font-family: var(--font-display); font-size: 26px; font-weight: 700; letter-spacing: 1px; color: var(--gold); line-height: 1.2; }}

  .team-section {{ height: 100%; display: flex; align-items: center; flex-shrink: 0; padding: 0 18px; }}
  .team-section.left {{ width: 380px; justify-content: flex-start; }}
  .team-section.right {{ width: 380px; justify-content: flex-end; }}

  .team-chip {{ display: flex; align-items: center; gap: 8px; background: var(--bg-chip); border-radius: 4px; padding: 6px 10px; }}

  .flag-img {{ width: 26px; height: 18px; object-fit: cover; border-radius: 1px; flex-shrink: 0; }}
  .flag-placeholder {{ background: repeating-linear-gradient(45deg, #333, #333 4px, #444 4px, #444 8px); }}

  .team-logo {{ width: 32px; height: 32px; object-fit: contain; flex-shrink: 0; }}
  .logo-placeholder {{
    display: flex; align-items: center; justify-content: center;
    background: #000; border: 1px solid rgba(255, 255, 255, 0.25);
    color: var(--grey); font-family: var(--font-display); font-size: 11px; letter-spacing: 1px;
  }}

  .plus-sign {{ font-family: var(--font-display); font-size: 20px; color: var(--gold); margin: 0 4px; flex-shrink: 0; }}

  .team-name {{
    font-family: var(--font-display); font-size: 40px; font-weight: 700; letter-spacing: 1px;
    color: var(--gold); white-space: nowrap; margin: 0 12px;
  }}

  .status-squares {{ display: flex; align-items: center; gap: 5px; flex-shrink: 0; }}
  .status-square {{ width: 15px; height: 15px; border: 2px solid var(--white); background: transparent; }}
  .status-square.eliminated {{ background: var(--eliminated); border-color: var(--eliminated); }}

  .score-box {{ width: 84px; height: 100%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }}
  .score-box .score-num {{ font-family: var(--font-score); font-size: 46px; font-weight: 700; color: var(--red); }}

  .round-section {{ flex: 1; height: 100%; display: flex; align-items: center; justify-content: center; }}
  .round-label {{ font-family: var(--font-body); font-size: 20px; font-weight: 600; letter-spacing: 3px; color: var(--grey); margin-right: 12px; }}
  .round-value {{ font-family: var(--font-display); font-size: 34px; letter-spacing: 1px; color: var(--white); }}

  .stage-panel {{ width: 260px; height: 100%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }}
  .stage-text {{ font-family: var(--font-display); font-size: 26px; font-weight: 700; letter-spacing: 1px; color: var(--white); text-align: center; padding: 0 14px; }}

  .logo-section {{ width: 100px; height: 100%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }}
  .tournament-logo-img {{ max-width: 56px; max-height: 56px; width: 56px; height: 56px; }}

  #expired-banner {{
    display: none; position: absolute; inset: 0; align-items: center; justify-content: center;
    background: rgba(5,5,5,0.92); color: #4FD1FF; font-family: var(--font-display);
    font-size: 20px; letter-spacing: 2px; z-index: 50;
  }}
</style>
</head>
<body>
  <div class="scoreboard" id="scoreboard">
    <div class="map-gap" id="map-gap"></div>
    <div class="bar-inner">
      <div class="game-panel">
        <div class="game-line" id="game-line">GAME 1</div>
        <div class="bo-line" id="bo-line">BO5</div>
      </div>
      <div class="divider"></div>

      <div class="team-section left">
        <div class="team-chip">
          <div id="left-flag-slot"></div>
          <div id="left-logo-slot"></div>
        </div>
        <span class="plus-sign">+</span>
        <span class="team-name" id="left-name">HEV</span>
        <div class="status-squares" id="left-squares"></div>
      </div>

      <div class="score-box corner-brackets">
        <span class="bl"></span><span class="br"></span>
        <span class="score-num" id="left-score">0</span>
      </div>
      <div class="divider"></div>

      <div class="round-section">
        <span class="round-label">ROUND</span>
        <span class="round-value" id="round-value">1/11</span>
      </div>
      <div class="divider"></div>

      <div class="score-box corner-brackets">
        <span class="bl"></span><span class="br"></span>
        <span class="score-num" id="right-score">0</span>
      </div>

      <div class="team-section right">
        <div class="status-squares" id="right-squares"></div>
        <span class="team-name" id="right-name">AG</span>
        <span class="plus-sign">+</span>
        <div class="team-chip">
          <div id="right-logo-slot"></div>
          <div id="right-flag-slot"></div>
        </div>
      </div>

      <div class="divider"></div>
      <div class="stage-panel corner-brackets">
        <span class="bl"></span><span class="br"></span>
        <div class="stage-text" id="stage-text">GROUP STAGE</div>
      </div>

      <div class="logo-section" id="logo-section"></div>
    </div>
  </div>

  <div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
let data = {initial_data};
const board = document.getElementById('scoreboard');

function flagHtml(url, alt) {{
  if (url) return `<img class="flag-img" src="${{url}}" alt="${{alt}} flag" />`;
  return '<div class="flag-img flag-placeholder"></div>';
}}

function logoHtml(team) {{
  if (team.logo_url) {{
    return `<img class="team-logo" src="${{team.logo_url}}" alt="${{team.full_name || ''}}" />`;
  }}
  const initials = (team.full_name || '?').split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase();
  return `<div class="team-logo logo-placeholder">${{initials}}</div>`;
}}

function squaresHtml(playersAlive) {{
  return (playersAlive || []).map(alive =>
    `<span class="status-square ${{alive ? 'alive' : 'eliminated'}}"></span>`
  ).join('');
}}

function render() {{
  const left = data.left_team || {{}};
  const right = data.right_team || {{}};

  document.getElementById('game-line').textContent = 'GAME ' + (data.game_number ?? 1);
  document.getElementById('bo-line').textContent = data.bo_format || 'BO5';
  document.getElementById('round-value').textContent = `${{data.round_current ?? 1}}/${{data.round_total ?? 11}}`;
  document.getElementById('stage-text').textContent = data.tournament_stage || 'GROUP STAGE';

  document.getElementById('left-name').textContent = left.name || '';
  document.getElementById('right-name').textContent = right.name || '';
  document.getElementById('left-score').textContent = left.score ?? 0;
  document.getElementById('right-score').textContent = right.score ?? 0;

  document.getElementById('left-flag-slot').innerHTML = flagHtml(left.flag_url, left.name || '');
  document.getElementById('right-flag-slot').innerHTML = flagHtml(right.flag_url, right.name || '');
  document.getElementById('left-logo-slot').innerHTML = logoHtml(left);
  document.getElementById('right-logo-slot').innerHTML = logoHtml(right);

  document.getElementById('left-squares').innerHTML = squaresHtml(left.players_alive);
  document.getElementById('right-squares').innerHTML = squaresHtml(right.players_alive);

  document.getElementById('logo-section').innerHTML = data.tournament_logo_url
    ? `<img class="tournament-logo-img" src="${{data.tournament_logo_url}}" alt="tournament logo" />`
    : '<div class="tournament-logo-img logo-placeholder">LOGO</div>';

  document.documentElement.style.setProperty('--bar-h', (data.bar_height || 88) + 'px');
  document.documentElement.style.setProperty('--map-w', (data.map_reserved_width || 300) + 'px');
  const fonts = data.fonts || {{}};
  if (fonts.display) document.documentElement.style.setProperty('--font-display', fonts.display);
  if (fonts.body) document.documentElement.style.setProperty('--font-body', fonts.body);
  if (fonts.score) document.documentElement.style.setProperty('--font-score', fonts.score);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);

    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      data = msg.data || {{}};
      render();
      board.classList.toggle('visible', !!data.visible);
      return;
    }}
    if (msg.event === 'data_update') {{
      data = msg.data || {{}};
      render();
      return;
    }}
    if (msg.event === 'show') {{
      data = msg.data || data;
      render();
      board.classList.add('visible');
      return;
    }}
    if (msg.event === 'hide') {{
      data = msg.data || data;
      board.classList.remove('visible');
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

render();
board.classList.toggle('visible', !!data.visible);
connect();
</script>
</body>
</html>
"""


# =============================================================================
# CS Round Overlay — live round-history strip
# =============================================================================

class RoundResult(TypedDict, total=False):
    winner: str      # "left" | "right"
    side: str        # "T" | "CT" — the side the winning team was playing that round
    method: str      # "elimination" | "defuse" | "explosion" | "time"


DEFAULT_CS_ROUND_DATA = {
    "team_left": {"name": "HEV", "full_name": "HEAVY", "logo_url": None, "side": "T"},
    "team_right": {"name": "AG", "full_name": "AG", "logo_url": None, "side": "CT"},
    "score_left": 0,
    "score_right": 0,
    "current_round": 1,
    "max_rounds": 24,
    "rounds_per_half": 12,
    "overtime": False,
    "rounds": [],
    "visible": True,
}


def render_cs_round_overlay(session_id: str, cs_round_data: dict, api_base_url: str) -> str:
    """(unchanged from your version — already live/WS-based, kept as-is)"""
    ws_url = _ws_url(session_id, api_base_url, overlay="round_strip")
    merged = {**DEFAULT_CS_ROUND_DATA, **cs_round_data}
    merged["team_left"] = {**DEFAULT_CS_ROUND_DATA["team_left"], **cs_round_data.get("team_left", {})}
    merged["team_right"] = {**DEFAULT_CS_ROUND_DATA["team_right"], **cs_round_data.get("team_right", {})}
    initial_data = json.dumps(merged)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — CS Round Overlay</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Rajdhani:wght@600;700&family=Teko:wght@600;700&display=swap" rel="stylesheet">
<style>
:root {{
  --bg-panel: #101012;
  --bg-chip: #1a1a1d;
  --t-color: #E4A034;
  --ct-color: #4FA8E4;
  --grey: #3a3a3d;
  --grey-light: #B9BABE;
  --white: #FFFFFF;
  --gold: #F4D23C;
  --red: #E4141F;
  --font-display: 'Bebas Neue', 'Arial Narrow', sans-serif;
  --font-body: 'Rajdhani', 'Arial Narrow', sans-serif;
  --font-score: 'Teko', 'Bebas Neue', 'Arial Narrow', sans-serif;
}}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 220px; background: transparent; overflow: hidden; font-family: var(--font-body); }}

#strip-wrap {{
  position: absolute;
  top: 0; left: 50%;
  transform: translate(-50%, -130%);
  transition: transform 0.4s cubic-bezier(0.22,1,0.36,1), opacity 0.3s ease;
  opacity: 0;
  display: flex;
  align-items: stretch;
  background: var(--bg-panel);
  border: 1px solid rgba(228,20,31,0.35);
  border-radius: 0 0 6px 6px;
  overflow: hidden;
}}
#strip-wrap.visible {{ transform: translate(-50%, 0%); opacity: 1; }}

.side-panel {{
  width: 150px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  background: var(--bg-chip);
  flex-shrink: 0;
}}
.side-panel.right {{ flex-direction: row-reverse; }}

.team-logo {{
  width: 30px; height: 30px; object-fit: contain; flex-shrink: 0;
}}
.logo-placeholder {{
  display: flex; align-items: center; justify-content: center;
  width: 30px; height: 30px;
  background: #000; border: 1px solid rgba(255,255,255,0.25);
  color: var(--grey-light); font-family: var(--font-display);
  font-size: 10px; letter-spacing: 1px; flex-shrink: 0;
}}
.team-name {{
  font-family: var(--font-display);
  font-size: 22px;
  letter-spacing: 0.5px;
  color: var(--white);
  white-space: nowrap;
}}
.side-tag {{
  font-family: var(--font-score);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1px;
  padding: 1px 6px;
  border-radius: 2px;
}}
.side-tag.T {{ color: #1a1200; background: var(--t-color); }}
.side-tag.CT {{ color: #061420; background: var(--ct-color); }}

.score-panel {{
  width: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-shrink: 0;
}}
.score-num {{
  font-family: var(--font-score);
  font-size: 32px;
  font-weight: 700;
  color: var(--gold);
}}
.score-sep {{
  font-family: var(--font-display);
  font-size: 20px;
  color: var(--grey-light);
}}

#rounds-track {{
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 14px;
  flex: 1;
}}

.round-slot {{
  width: 22px; height: 22px; flex-shrink: 0;
  border-radius: 3px;
  display: flex; align-items: center; justify-content: center;
  background: var(--grey);
  font-size: 11px;
  position: relative;
}}
.round-slot.won-left {{ background: var(--t-color); }}
.round-slot.won-right {{ background: var(--ct-color); }}
.round-slot.won-left.side-CT {{ background: var(--ct-color); }}
.round-slot.won-right.side-T {{ background: var(--t-color); }}
.round-slot.current {{
  background: transparent;
  border: 2px solid var(--gold);
}}
.round-slot .glyph {{ font-size: 12px; }}

.half-divider {{
  width: 3px; height: 30px; flex-shrink: 0;
  background: rgba(255,255,255,0.35);
  border-radius: 2px;
}}

.ot-label {{
  font-family: var(--font-display);
  font-size: 14px;
  letter-spacing: 1px;
  color: var(--red);
  padding: 0 6px;
  flex-shrink: 0;
}}

#round-count {{
  width: 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--bg-chip);
  flex-shrink: 0;
  border-left: 1px solid rgba(255,255,255,0.1);
}}
#round-count .label {{
  font-family: var(--font-body);
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--grey-light);
}}
#round-count .value {{
  font-family: var(--font-display);
  font-size: 22px;
  color: var(--white);
}}

#expired-banner {{
  display: none;
  position: absolute; inset: 0;
  align-items: center; justify-content: center;
  background: rgba(5,5,5,0.92);
  color: #4FD1FF;
  font-family: var(--font-display);
  font-size: 20px; letter-spacing: 2px;
  z-index: 50;
}}
</style>
</head>
<body>

<div id="strip-wrap">
  <div class="side-panel left">
    <div id="left-logo-slot"></div>
    <span class="team-name" id="left-name">TEAM</span>
    <span class="side-tag" id="left-side-tag">T</span>
  </div>

  <div class="score-panel">
    <span class="score-num" id="score-left">0</span>
    <span class="score-sep">:</span>
    <span class="score-num" id="score-right">0</span>
  </div>

  <div id="rounds-track"></div>

  <div id="round-count">
    <span class="label">ROUND</span>
    <span class="value" id="round-count-value">1/24</span>
  </div>

  <div class="side-panel right">
    <span class="side-tag" id="right-side-tag">CT</span>
    <span class="team-name" id="right-name">TEAM</span>
    <div id="right-logo-slot"></div>
  </div>
</div>

<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
let data = {initial_data};
let isVisible = false;
const wrap = document.getElementById('strip-wrap');

function logoHtml(team) {{
  if (team.logo_url) {{
    return `<img class="team-logo" src="${{team.logo_url}}" alt="${{team.full_name || team.name || ''}}">`;
  }}
  const initials = (team.full_name || team.name || '?').split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase();
  return `<div class="logo-placeholder">${{initials}}</div>`;
}}

function renderRoundSlots() {{
  const track = document.getElementById('rounds-track');
  const perHalf = data.rounds_per_half || 12;
  const maxRounds = data.max_rounds || 24;
  const rounds = data.rounds || [];
  const currentRound = data.current_round || (rounds.length + 1);

  let html = '';
  const totalSlots = Math.max(maxRounds, currentRound);

  for (let i = 1; i <= totalSlots; i++) {{
    if (i === perHalf + 1) {{
      html += '<div class="half-divider"></div>';
    }}
    if (data.overtime && i === maxRounds + 1) {{
      html += '<span class="ot-label">OT</span>';
    }}

    const result = rounds[i - 1];
    if (result) {{
      const winnerClass = result.winner === 'left' ? 'won-left' : 'won-right';
      const sideClass = result.side ? ('side-' + result.side) : '';
      const glyphMap = {{ elimination: '\u2620', defuse: '\u2702', explosion: '\u2739', time: '\u23F1' }};
      const glyph = glyphMap[result.method] || '';
      html += `<div class="round-slot ${{winnerClass}} ${{sideClass}}"><span class="glyph">${{glyph}}</span></div>`;
    }} else if (i === currentRound) {{
      html += '<div class="round-slot current"></div>';
    }} else {{
      html += '<div class="round-slot"></div>';
    }}
  }}

  track.innerHTML = html;
}}

function render() {{
  const left = data.team_left || {{}};
  const right = data.team_right || {{}};

  document.getElementById('left-name').textContent = (left.name || 'TEAM').toUpperCase();
  document.getElementById('right-name').textContent = (right.name || 'TEAM').toUpperCase();
  document.getElementById('left-side-tag').textContent = left.side || 'T';
  document.getElementById('left-side-tag').className = 'side-tag ' + (left.side || 'T');
  document.getElementById('right-side-tag').textContent = right.side || 'CT';
  document.getElementById('right-side-tag').className = 'side-tag ' + (right.side || 'CT');
  document.getElementById('left-logo-slot').innerHTML = logoHtml(left);
  document.getElementById('right-logo-slot').innerHTML = logoHtml(right);

  document.getElementById('score-left').textContent = data.score_left ?? 0;
  document.getElementById('score-right').textContent = data.score_right ?? 0;

  const maxRounds = data.max_rounds || 24;
  const currentRound = data.current_round || ((data.rounds || []).length + 1);
  document.getElementById('round-count-value').textContent = `${{currentRound}}/${{maxRounds}}`;

  renderRoundSlots();
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);

    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}

    if (msg.event === 'session_init') {{
      data = msg.data || {{}};
      render();
      isVisible = !!data.visible;
      wrap.classList.toggle('visible', isVisible);
      return;
    }}

    if (msg.event === 'data_update') {{
      data = msg.data || {{}};
      render();
      return;
    }}

    if (msg.event === 'show') {{
      data = msg.data || data;
      isVisible = true;
      wrap.classList.add('visible');
      render();
      return;
    }}

    if (msg.event === 'hide') {{
      data = msg.data || data;
      isVisible = false;
      wrap.classList.remove('visible');
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

render();
isVisible = !!data.visible;
wrap.classList.toggle('visible', isVisible);
connect();
</script>
</body>
</html>
"""

# =============================================================================
# Map Ban / Map Veto Overlay — Valorant-style
# =============================================================================

DEFAULT_MAP_BAN_DATA = {
    "mode": "map_ban",
    "matchNumber": 1,
    "teamA": {"name": "TEAM A", "logo": None},
    "teamB": {"name": "TEAM B", "logo": None},
    "firstBanSide": "A",       # "A" | "B" — who bans map slot 1
    "currentBanStep": 0,       # 0-6. Slots 0..5 get banned in strict order;
                                # 6 means all 6 bans done, slot 6 is the decider.
    "maps": [{"name": "", "image": ""} for _ in range(7)],  # pool order == ban order
    "deciderPickTeam": "A",    # "A" | "B" — who picks the final map
    "deciderDefTeam": "B",     # "A" | "B" — who defends on the final map
    "visible": False,
}


def render_map_ban_overlay(session_id: str, data: dict, api_base_url: str) -> str:
    """
    1920x1080 transparent Valorant-style Map Ban / Veto overlay.

    Ban order is STRICTLY sequential by card position (slot 0 -> slot 5),
    never arbitrary — `currentBanStep` is the single source of truth for
    how many of the first six slots are banned. Slot 6 (7th map) is
    always the decider: full color, never grayscale/banned-styled.

    team_data['map_ban'] shape — see DEFAULT_MAP_BAN_DATA above.

    Event model (matches every other Pulsecast overlay):
      - "session_init": full state on connect, no animation.
      - "data_update": silent re-render — editing team names, filling map
        slots, etc. never animates, regardless of visibility.
      - "show": overall panel slides in, then the 7 map cards stagger in
        one-by-one on top of that.
      - "hide": cards stagger out in reverse, then the panel hides.
    """
    ws_url = _ws_url(session_id, api_base_url, overlay="map_ban")
    merged = {**DEFAULT_MAP_BAN_DATA, **data}
    merged["teamA"] = {**DEFAULT_MAP_BAN_DATA["teamA"], **data.get("teamA", {})}
    merged["teamB"] = {**DEFAULT_MAP_BAN_DATA["teamB"], **data.get("teamB", {})}
    maps = data.get("maps") or []
    # Always exactly 7 slots — pad/truncate defensively so a partially
    # filled pool never breaks the fixed 7-card layout.
    padded_maps = (maps + [{"name": "", "image": ""}] * 7)[:7]
    merged["maps"] = padded_maps
    initial_data = json.dumps(merged)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Map Ban</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Anton&display=swap" rel="stylesheet">
<style>
:root {{
  --beige: #DBD6D2;
  --blue: #4747A7;
  --red: #FF4B4B;
  --dark: #080808;
  --font-title: 'Anton', 'Arial Narrow', sans-serif;
}}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-title); }}
body {{ position: relative; }}

#board {{
  position: absolute;
  inset: 0;
  opacity: 0;
  transform: translateY(-24px);
  transition: opacity 0.4s ease, transform 0.4s cubic-bezier(0.22,1,0.36,1);
}}
#board.visible {{ opacity: 1; transform: translateY(0); }}

/* ── Match header ── */
.match-tab {{
  position: absolute; left: 1190px; top: 200px; width: 235px; height: 45px;
  background: var(--blue); transform: skewX(-8deg);
  display: flex; align-items: center; justify-content: center;
}}
.match-tab span {{
  display: inline-block; transform: skewX(5.5deg);
  color: var(--beige); font-family: var(--font-title); font-size: 24px; letter-spacing: 1px;
}}

.matchup-bar {{
  position: absolute; left: 610px; top: 245px; width: 810px; height: 120px;
  background: var(--beige); transform: skewX(-8deg);
  display: flex; align-items: center; justify-content: center; gap: 30px;
  padding: 0 40px;
}}
.matchup-bar > * {{ transform: skewX(5.5deg); }}

.logo-box {{
  width: 75px; height: 80px; background: var(--blue);
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  overflow: hidden;
}}
.logo-box img {{ width: 100%; height: 100%; object-fit: contain; }}
.logo-box span {{ color: var(--dark); font-family: var(--font-title); font-size: 26px; }}

.team-name {{ color: var(--blue); font-family: var(--font-title); font-size: 34px; letter-spacing: 1px; white-space: nowrap; }}
.vs-text {{ color: var(--red); font-family: var(--font-title); font-size: 46px; letter-spacing: 1px; }}

/* ── Map panel ── */
.map-panel {{
  position: absolute; left: 50px; top: 380px; width: 1820px; height: 660px;
  background: var(--beige);
}}
.map-cards {{
  position: absolute; left: 18px; top: 45px; right: 18px; bottom: 38px;
  display: flex; gap: 8px;
}}
.map-card {{
  position: relative; width: 248px; flex-shrink: 0; height: 100%;
  overflow: hidden;
  clip-path: polygon(3% 0, 100% 0, 97% 100%, 0% 100%);
  opacity: 0; transform: translateX(30px);
  transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.22,1,0.36,1);
}}
.map-card.in {{ opacity: 1; transform: translateX(0); }}

.card-img {{
  position: absolute; inset: 0; background-size: cover; background-position: center top;
  filter: none; transition: filter 0.3s ease;
}}
.map-card.banned .card-img {{
  filter: grayscale(100%) brightness(0.8);
}}
.tint-overlay {{
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(165deg, var(--blue) 0%, #2B2560 100%);
  opacity: 0.14; mix-blend-mode: overlay;
  transition: opacity 0.3s ease, mix-blend-mode 0.3s ease;
}}
.map-card.banned .tint-overlay {{
  opacity: 0.72; mix-blend-mode: color;
}}

.map-name {{
  position: absolute; top: 24px; left: 0; right: 0; text-align: center;
  color: var(--beige); font-family: var(--font-title); font-size: 30px;
  letter-spacing: 1px; text-transform: uppercase; z-index: 2;
  transform: skewX(-2.5deg);
}}

.ban-icon {{ position: absolute; top: 50%; left: 50%; width: 96px; height: 96px; transform: translate(-50%, -50%); z-index: 2; opacity: 0; transition: opacity 0.2s ease; }}
.map-card.banned .ban-icon {{ opacity: 1; }}

.bottom-strip {{
  position: absolute; left: 0; right: 0; bottom: 0; height: 52px;
  background: var(--blue); display: flex; align-items: center; justify-content: center; z-index: 2;
}}
.bottom-strip .strip-main {{
  color: var(--beige); font-family: var(--font-title); font-size: 27px;
  letter-spacing: 0.5px; text-transform: uppercase; display: inline-block; transform: skewX(-2.5deg);
}}
.bottom-strip .strip-tag {{
  color: #E6BE8A; font-family: var(--font-title); font-size: 21px;
  letter-spacing: 0.5px; text-transform: uppercase; display: inline-block; transform: skewX(-2.5deg);
  margin: 0 3px;
}}

.def-tag {{
  position: absolute; left: 1604px; top: 334px; width: 248px; height: 46px;
  background: var(--red); z-index: 5;
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transform: translateY(10px);
  transition: opacity 0.3s ease, transform 0.3s ease;
}}
.def-tag.show {{ opacity: 1; transform: translateY(0); }}
.def-tag span {{ color: var(--beige); font-family: var(--font-title); font-size: 25px; letter-spacing: 0.5px; display: inline-block; transform: skewX(-2.5deg); }}

#expired-banner {{
  display: none; position: absolute; inset: 0; align-items: center; justify-content: center;
  background: rgba(5,5,5,0.92); color: #4FD1FF; font-family: var(--font-title);
  font-size: 22px; letter-spacing: 2px; z-index: 50;
}}
</style>
</head>
<body>

<div id="board">
  <div class="match-tab"><span id="match-tab-text">MATCH 1</span></div>
  <div class="matchup-bar">
    <div class="logo-box" id="logo-a"><span>LOGO</span></div>
    <div class="team-name" id="name-a">TEAM A</div>
    <div class="vs-text">VS</div>
    <div class="team-name" id="name-b">TEAM B</div>
    <div class="logo-box" id="logo-b"><span>LOGO</span></div>
  </div>
  <div class="map-panel">
    <div class="map-cards" id="map-cards"></div>
  </div>
  <div class="def-tag" id="def-tag"><span id="def-tag-text">DEF TEAM B</span></div>
</div>

<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
let state = {initial_data};
let isVisible = false;
const board = document.getElementById('board');
const BAN_ICON_SVG = '<svg class="ban-icon" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="#4747A7" stroke-width="9"/><line x1="21" y1="21" x2="79" y2="79" stroke="#4747A7" stroke-width="9"/></svg>';

function banSideForSlot(i, firstBanSide) {{
  const even = i % 2 === 0;
  return even ? firstBanSide : (firstBanSide === 'A' ? 'B' : 'A');
}}

function teamName(side) {{
  return side === 'A' ? (state.teamA.name || 'TEAM A') : (state.teamB.name || 'TEAM B');
}}

function renderHeader() {{
  document.getElementById('match-tab-text').textContent = 'MATCH ' + (state.matchNumber ?? 1);
  document.getElementById('name-a').textContent = (state.teamA.name || 'TEAM A').toUpperCase();
  document.getElementById('name-b').textContent = (state.teamB.name || 'TEAM B').toUpperCase();

  const logoA = document.getElementById('logo-a');
  logoA.innerHTML = state.teamA.logo ? `<img src="${{state.teamA.logo}}" alt="">` : '<span>LOGO</span>';
  const logoB = document.getElementById('logo-b');
  logoB.innerHTML = state.teamB.logo ? `<img src="${{state.teamB.logo}}" alt="">` : '<span>LOGO</span>';
}}

function renderDefTag() {{
  const tag = document.getElementById('def-tag');
  const step = state.currentBanStep ?? 0;
  if (step >= 6) {{
    document.getElementById('def-tag-text').textContent = 'DEF ' + teamName(state.deciderDefTeam).toUpperCase();
    tag.classList.add('show');
  }} else {{
    tag.classList.remove('show');
  }}
}}

// animate = true -> cards stagger in with a delay per index (used only on "show")
function renderCards(animate) {{
  const container = document.getElementById('map-cards');
  const maps = state.maps || [];
  const step = state.currentBanStep ?? 0;

  container.innerHTML = maps.map((m, i) => {{
    const isDecider = i === 6;
    const banned = !isDecider && i < step;
    const bannedBy = !isDecider ? banSideForSlot(i, state.firstBanSide || 'A') : null;

    let stripText;
    if (isDecider) {{
      stripText = step >= 6
        ? `<span class="strip-tag">PICK</span> <span class="strip-main">${{teamName(state.deciderPickTeam).toUpperCase()}}</span>`
        : '<span class="strip-main">DECIDER</span>';
    }} else {{
      stripText = banned
        ? `<span class="strip-main">${{teamName(bannedBy).toUpperCase()}}</span> <span class="strip-tag">BAN</span>`
        : '';
    }}

    return `
      <div class="map-card ${{banned ? 'banned' : ''}}" data-idx="${{i}}">
        <div class="card-img" style="background-image:url('${{m.image || ''}}')"></div>
        <div class="tint-overlay"></div>
        <div class="map-name">${{(m.name || '').toUpperCase()}}</div>
        ${{!isDecider ? BAN_ICON_SVG : ''}}
        <div class="bottom-strip"><span>${{stripText}}</span></div>
      </div>
    `;
  }}).join('');

  renderDefTag();

  if (animate) {{
    const cards = Array.from(container.querySelectorAll('.map-card'));
    cards.forEach((c, i) => {{
      c.style.transitionDelay = (i * 0.08) + 's';
      requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in')));
    }});
  }} else {{
    container.querySelectorAll('.map-card').forEach(c => {{
      c.style.transitionDelay = '0s';
      c.classList.add('in');
    }});
  }}
}}

function render(animateCards) {{
  renderHeader();
  renderCards(animateCards);
}}

function playHide() {{
  const cards = Array.from(document.querySelectorAll('.map-card'));
  isVisible = false;
  cards.forEach((c, i) => {{
    const reverseIndex = (cards.length - 1) - i;
    c.style.transitionDelay = (reverseIndex * 0.06) + 's';
    c.classList.remove('in');
  }});
  document.getElementById('def-tag').classList.remove('show');
  setTimeout(() => {{ if (!isVisible) board.classList.remove('visible'); }}, cards.length * 60 + 350);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);

    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}

    if (msg.event === 'session_init') {{
      state = msg.data || {{}};
      render(false);
      isVisible = !!state.visible;
      board.classList.toggle('visible', isVisible);
      return;
    }}

    if (msg.event === 'data_update') {{
      state = msg.data || {{}};
      render(false);
      return;
    }}

    if (msg.event === 'show') {{
      state = msg.data || state;
      isVisible = true;
      board.classList.add('visible');
      render(true);
      return;
    }}

    if (msg.event === 'hide') {{
      state = msg.data || state;
      playHide();
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

render(false);
isVisible = !!state.visible;
board.classList.toggle('visible', isVisible);
connect();
</script>
</body>
</html>"""

"""
Pulsecast — "Trio Overlay" template (template_id 10)
=====================================================

THREE overlays, but only TWO are "extra" OBS sources:

  1. render_live_status_overlay() — the MAIN overlay. Served at the
     session's plain /overlay/{id} URL, exactly like Royal Purge /
     BGMI / any other squad template. Reads team_data the SAME flat
     shape (top-level "teams", "animation", "visible", "visible_columns"
     etc.) and goes through the SAME scoring engine
     (_apply_elimination_tracking, _compute_scores) already used by
     every other squad template. Control panel: the existing generic
     SessionControlPage — no special-cased UI, no special-cased
     backend path. Nothing changes.

  2. render_winning_prediction_overlay() — auxiliary overlay, its own
     OBS source at /overlay/{id}/win-prediction. Reads the SAME
     top-level "teams" array (for alive counts / kills) plus its own
     config sub-object: team_data["win_prediction"] = {
         "visible": false,           # independent Start/Close, own toggle
         "mode": "auto" | "manual",
         "manual_team_ids": [],      # up to 4, used when mode == "manual"
         "kill_weight": 0,           # 0 = pure alive-player proportional split
     }

  3. render_team_eliminated_overlay() — auxiliary overlay, its own OBS
     source at /overlay/{id}/elim-popup. Reads the SAME top-level
     "teams" array plus its own config sub-object:
     team_data["elim_popup"] = {
         "visible": false,           # independent Start/Close, own toggle
         "manual_trigger": null,     # {"team_id": "...", "nonce": 173...}
     }

WHY THIS SHAPE
--------------
Live Status connects over its WebSocket with NO overlay query param —
identical to Royal Purge — so the existing unfiltered "data_update"
broadcast in sessions.py already reaches it with zero backend changes.
Win Prediction and Elim Popup connect with ?overlay=win_prediction and
?overlay=elim_popup respectively (same pattern as Clash Squad's
top_bar / round_strip).

DESIGN NOTES (v4 — matched to reference screenshots, round 2)
----------------------------------------------------------------
- Font: 'Infinix Display' declared as primary (per the original brief)
  with 'Anton' as the fallback that actually renders until the real
  font file is hosted — if you add an @font-face rule for the real
  file later, it'll pick up automatically with no other changes.
- Live Status:
  * ALWAYS renders exactly 12 row slots, even when fewer than 12 teams
    exist — empty slots still show their rank number + column
    dividers (matching the reference), just no team content. This is
    also what fixes the oversized gap before the legend bar: row
    height is now sized so 12 fixed rows leave only a few px of slack
    before the legend, instead of however much empty space was left
    over when only N < 12 rows were being drawn.
  * Team logos are rendered in a dedicated slot next to the name.
  * The TOTAL column reads `overall_points` (falls back to
    total_points) — per your "total = overall points" note.
  * Respects `visible_columns` exactly like every other template's
    Overlay Columns toggles (rank/team/alive/kills, with `total` and
    `overall` both mapped onto the single TOTAL column since the
    design only has one numeric column for it).
  * Show/hide now plays the SAME staggered per-row animation system
    (slide/fade/pop, driven by `data.animation`) as Royal Purge/BGMI/
    FF V2 — previously it only toggled display:none/flex with no
    motion at all.
- Elim Popup: added a visible horizontal divider strip between the
  "TEAM ELIMINATED" heading and the team name, matching the reference.
- Win Prediction: full restructure —
  * "WIN" / "RATE XX%" as two stacked lines (was one line).
  * Logo enlarged to a proper square block, not a small 40px chip.
  * Restored the large outlined/stroked "ghost" duplicate of the team
    name sitting behind the solid name (this was in the very first
    design brief, dropped by mistake in v2/v3) — re-added here.
"""

import json


def _ws_url(session_id: str, base_url: str, overlay: str | None = None) -> str:
    ws = base_url.replace("http://", "ws://").replace("https://", "wss://")
    url = f"{ws}/ws/{session_id}"
    if overlay:
        url += f"?overlay={overlay}"
    return url


_FONT_LINK = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link href="https://fonts.googleapis.com/css2?family=Anton&family=Chakra+Petch:wght@400;500;600;700&family=Rajdhani:wght@500;600;700&display=swap" rel="stylesheet">'
)

# Shared CSS custom properties for the design system across all three overlays.
# 'Infinix Display' is declared first per the original brief — if/when you
# host the actual font file via @font-face, it applies automatically with
# no other changes needed. Until then, 'Anton' (loaded above) is the closest
# available match and is what actually renders.
_SHARED_COLOR_VARS = """
  --c-alive: #FFF200;
  --c-eliminated: #696300;
  --c-team-font: #C9C9C9;
  --c-heading-bg: #989898;
  --c-heading-font: #2F2F2F;
  --c-table: #2F2F2F;
  --c-h-strip: #424242;
  --c-v-strip: #ADA300;
  --c-elim-row: #4C4C4C;
  --font-display: 'Infinix Display', 'Anton', 'Chakra Petch', 'Rajdhani', Arial, sans-serif;
"""

_LIVE_STATUS_DEFAULT_COLUMNS = ["rank", "team", "alive", "kills", "total"]


# =============================================================================
# 1. LIVE STATUS — MAIN overlay, top-right (1500-1920 x, 300-1030 y).
#    Flat team_data, same shape/engine as Royal Purge. No overlay= tag.
# =============================================================================

def render_live_status_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url)  # no overlay tag — legacy/default path
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Live Status</title>
{_FONT_LINK}
<style>
:root {{{_SHARED_COLOR_VARS}}}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-display); }}

#panel {{
  position: absolute;
  left: 1500px; top: 300px;
  width: 420px; height: 730px;
  background: var(--c-table);
  display: none;
  flex-direction: column;
}}

.header {{ display: flex; align-items: stretch; height: 26px; background: var(--c-heading-bg); flex-shrink: 0; }}
.header .rank-col {{ width: 26px; flex-shrink: 0; }}
.header .cell {{
  display: flex; align-items: center; justify-content: center;
  height: 100%; color: var(--c-heading-font); font-size: 10px; font-weight: 400;
  letter-spacing: 0.06em; text-transform: uppercase;
}}
.header .team-col {{ flex: 1; justify-content: flex-start; padding-left: 8px; }}
.header .elim-col {{ width: 50px; }}
.header .total-col {{ width: 50px; }}
.header .status-col {{ width: 90px; }}

#rows {{ flex: 1; display: flex; flex-direction: column; overflow: hidden; }}

/* Rank cell is the FIRST CHILD of each .row's own flexbox (not a
   separate strip spanning all rows) so the border-bottom is one
   unbroken line across the full row width, rank cell included. */
.row {{
  position: relative;
  display: flex; align-items: stretch;
  height: 56px; flex-shrink: 0;
  border-bottom: 1px solid var(--c-h-strip);
}}

.rank-cell {{ width: 26px; flex-shrink: 0; background: var(--c-heading-bg); display: flex; align-items: center; justify-content: center; color: var(--c-heading-font); font-size: 12px; font-weight: 400; }}

.team-cell {{ flex: 1; display: flex; align-items: center; gap: 8px; padding-left: 10px; min-width: 0; border-left: 1px solid var(--c-v-strip); }}
.team-logo-slot {{ width: 24px; height: 24px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }}
.team-logo-slot img {{ width: 100%; height: 100%; object-fit: contain; }}
.team-name {{ color: var(--c-team-font); font-size: 13px; font-weight: 400; letter-spacing: 0.02em; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}

.elim-cell, .total-cell {{ width: 50px; text-align: center; display: flex; align-items: center; justify-content: center; color: var(--c-team-font); font-size: 13px; font-weight: 400; border-left: 1px solid var(--c-v-strip); flex-shrink: 0; }}

.status-cell {{ width: 90px; display: flex; align-items: center; justify-content: center; gap: 3px; border-left: 1px solid var(--c-v-strip); flex-shrink: 0; }}
.status-bar {{ width: 9px; height: 26px; }}
.status-bar.on {{ background: var(--c-alive); }}
.status-bar.off {{ background: #1c1c1c; }}

.row.eliminated {{ background: var(--c-elim-row); }}
.row.eliminated .team-name {{ color: #8a8a8a; }}
.row.eliminated .team-logo-slot {{ opacity: 0.45; filter: grayscale(100%); }}
.row.eliminated .elim-cell, .row.eliminated .total-cell {{ color: #8a8a8a; }}
.row.eliminated .status-bar.off {{ background: var(--c-eliminated); opacity: 0.6; }}

.legend {{ display: flex; align-items: center; justify-content: center; gap: 24px; height: 28px; background: var(--c-heading-bg); flex-shrink: 0; }}
.legend-item {{ display: flex; align-items: center; gap: 6px; }}
.legend-swatch {{ width: 10px; height: 13px; }}
.legend-swatch.alive {{ background: var(--c-alive); }}
.legend-swatch.eliminated {{ background: var(--c-eliminated); }}
.legend-label {{ color: var(--c-heading-font); font-size: 10px; font-weight: 400; letter-spacing: 0.04em; text-transform: uppercase; }}

/* Entrance animations — mirrors royalpurge/BGMI/FF-V2's system, driven
   by data.animation ('slide' | 'fade' | 'pop'), staggered per row. */
.anim-slide {{ animation: animSlide 0.35s ease both; }}
@keyframes animSlide {{ from {{ opacity: 0; transform: translateX(24px); }} to {{ opacity: 1; transform: translateX(0); }} }}
.anim-fade {{ animation: animFade 0.4s ease both; }}
@keyframes animFade {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
.anim-pop {{ animation: animPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }}
@keyframes animPop {{ from {{ opacity: 0; transform: scale(0.85); }} to {{ opacity: 1; transform: scale(1); }} }}
.anim-slide-out {{ animation: animSlideOut 0.3s ease both; }}
@keyframes animSlideOut {{ from {{ opacity: 1; transform: translateX(0); }} to {{ opacity: 0; transform: translateX(24px); }} }}
.anim-fade-out {{ animation: animFadeOut 0.3s ease both; }}
@keyframes animFadeOut {{ from {{ opacity: 1; }} to {{ opacity: 0; }} }}
.anim-pop-out {{ animation: animPopOut 0.25s ease both; }}
@keyframes animPopOut {{ from {{ opacity: 1; transform: scale(1); }} to {{ opacity: 0; transform: scale(0.85); }} }}

#expired-banner {{
  display: none; position: absolute; inset: 0; align-items: center; justify-content: center;
  background: rgba(5,5,5,0.92); color: #4FD1FF; font-size: 18px; letter-spacing: 2px; z-index: 50;
}}
</style>
</head>
<body>

<div id="panel">
  <div class="header">
    <div class="rank-col"></div>
    <div class="cell team-col" data-col="team">Teams</div>
    <div class="cell elim-col" data-col="kills">Elim.</div>
    <div class="cell total-col" data-col="total">Total</div>
    <div class="cell status-col" data-col="alive">Status</div>
  </div>
  <div id="rows"></div>
  <div class="legend">
    <div class="legend-item"><div class="legend-swatch alive"></div><span class="legend-label">Alive</span></div>
    <div class="legend-item"><div class="legend-swatch eliminated"></div><span class="legend-label">Eliminated</span></div>
  </div>
</div>

<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
const ROW_SLOTS = 12;
const DEFAULT_COLUMNS = {json.dumps(_LIVE_STATUS_DEFAULT_COLUMNS)};
let data = {initial_data};
let isVisible = false;
const panel = document.getElementById('panel');

function getVisibleColumns() {{
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}}

function applyHeaderVisibility(cols) {{
  document.querySelectorAll('.header [data-col]').forEach(elm => {{
    const key = elm.dataset.col;
    // 'total' header cell shows if either 'total' or 'overall' is toggled on
    const on = key === 'total' ? (cols.includes('total') || cols.includes('overall')) : cols.includes(key);
    elm.style.display = on ? '' : 'none';
  }});
}}

function sortTeams(teams) {{
  return teams.slice().sort((a, b) => {{
    const aliveA = a.alive > 0, aliveB = b.alive > 0;
    if (aliveA !== aliveB) return aliveA ? -1 : 1;
    if ((b.overall_points || b.total_points || 0) !== (a.overall_points || a.total_points || 0)) {{
      return (b.overall_points || b.total_points || 0) - (a.overall_points || a.total_points || 0);
    }}
    return (b.elims || 0) - (a.elims || 0);
  }});
}}

function pad2(n) {{ return String(n || 0).padStart(2, '0'); }}

function bars(alive) {{
  let h = '';
  for (let i = 0; i < 4; i++) h += `<div class="status-bar ${{i < alive ? 'on' : 'off'}}"></div>`;
  return h;
}}

function renderRows(animate) {{
  const cols = getVisibleColumns();
  applyHeaderVisibility(cols);
  const showTeamName = cols.includes('team');
  const showElim = cols.includes('kills');
  const showTotal = cols.includes('total') || cols.includes('overall');
  const showStatus = cols.includes('alive');
  const showRank = cols.includes('rank');

  const teams = sortTeams(data.teams || []).slice(0, ROW_SLOTS);
  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  const rowsEl = document.getElementById('rows');

  // ALWAYS exactly ROW_SLOTS rows — empty slots beyond the team count
  // still show their rank number and column dividers, just no content.
  let html = '';
  for (let i = 0; i < ROW_SLOTS; i++) {{
    const t = teams[i];
    const delayStyle = animate ? `style="animation-delay: ${{i * 0.04}}s"` : '';
    const rankCell = `<div class="rank-cell">${{showRank ? (i + 1) : ''}}</div>`;
    if (!t) {{
      html += `
        <div class="row ${{animClass}}" ${{delayStyle}}>
          ${{rankCell}}
          <div class="team-cell"></div>
          ${{showElim ? '<div class="elim-cell"></div>' : ''}}
          ${{showTotal ? '<div class="total-cell"></div>' : ''}}
          ${{showStatus ? '<div class="status-cell"></div>' : ''}}
        </div>`;
      continue;
    }}
    const eliminated = (t.alive || 0) === 0;
    const overall = t.overall_points !== undefined && t.overall_points !== null ? t.overall_points : (t.total_points || 0);
    html += `
      <div class="row ${{eliminated ? 'eliminated' : ''}} ${{animClass}}" ${{delayStyle}}>
        ${{rankCell}}
        <div class="team-cell">
          <div class="team-logo-slot">${{t.logo ? `<img src="${{t.logo}}" alt="">` : ''}}</div>
          <span class="team-name">${{showTeamName ? (t.team || 'Team ' + (i + 1)) : ''}}</span>
        </div>
        ${{showElim ? `<div class="elim-cell">${{pad2(t.elims)}}</div>` : ''}}
        ${{showTotal ? `<div class="total-cell">${{pad2(overall)}}</div>` : ''}}
        ${{showStatus ? `<div class="status-cell">${{bars(t.alive || 0)}}</div>` : ''}}
      </div>`;
  }}
  rowsEl.innerHTML = html;
}}

function playHide() {{
  const animType = data.animation || 'slide';
  const rowEls = Array.from(document.querySelectorAll('#rows .row'));
  isVisible = false;
  if (rowEls.length === 0) {{ panel.style.display = 'none'; return; }}
  rowEls.forEach((row, i) => {{
    row.classList.add('anim-' + animType + '-out');
    const reverseIndex = (rowEls.length - 1) - i;
    row.style.animationDelay = (reverseIndex * 0.03) + 's';
  }});
  const perRowDuration = animType === 'pop' ? 250 : 300;
  const totalDuration = (rowEls.length - 1) * 30 + perRowDuration;
  setTimeout(() => {{ if (!isVisible) panel.style.display = 'none'; }}, totalDuration);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      data = msg.data || {{}};
      renderRows(false);
      isVisible = !!data.visible;
      panel.style.display = isVisible ? 'flex' : 'none';
      return;
    }}
    if (msg.event === 'data_update') {{
      data = msg.data || {{}};
      renderRows(false);
      return;
    }}
    if (msg.event === 'show') {{
      data = msg.data || data;
      panel.style.display = 'flex';
      renderRows(true);
      isVisible = true;
      return;
    }}
    if (msg.event === 'hide') {{
      data = msg.data || data;
      playHide();
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

renderRows(false);
isVisible = !!data.visible;
panel.style.display = isVisible ? 'flex' : 'none';
connect();
</script>
</body>
</html>
"""


# =============================================================================
# 2. WIN PREDICTION — auxiliary overlay, top-center (400-1520 x, 20-140 y)
#    ?overlay=win_prediction — own visible flag under team_data['win_prediction']
#
#    v4 layout: top strip = "WIN" / "RATE XX%" stacked two lines (left)
#    + status bars (right), thin yellow rule below. Bottom band = big
#    square logo (own colors) + team name with a large outlined/stroked
#    ghost duplicate sitting behind it.
# =============================================================================

def render_winning_prediction_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url, overlay="win_prediction")
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Win Prediction</title>
{_FONT_LINK}
<style>
:root {{{_SHARED_COLOR_VARS}}}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-display); }}

#strip {{
  position: absolute;
  left: 400px; top: 20px;
  width: 1120px; height: 112px;
  display: flex; gap: 14px;
  transform: translateY(-140%);
  transition: transform 0.45s cubic-bezier(0.22,1,0.36,1);
}}
#strip.visible {{ transform: translateY(0); }}

.card {{ flex: 1; height: 100%; display: flex; flex-direction: column; background: var(--c-table); overflow: hidden; }}

.card-top {{
  display: flex; align-items: flex-start; justify-content: space-between; gap: 6px;
  padding: 7px 10px 5px; flex-shrink: 0;
  border-bottom: 2px solid var(--c-alive);
}}
.win-rate-stack {{ line-height: 1.15; }}
.win-rate-stack div {{ font-size: 10px; font-weight: 400; color: #FFFFFF; letter-spacing: 0.03em; text-transform: uppercase; white-space: nowrap; }}
.win-rate-stack .pct {{ color: var(--c-alive); }}
.status-row {{ display: flex; gap: 2px; flex-shrink: 0; margin-top: 2px; }}
.status-bar {{ width: 7px; height: 15px; }}
.status-bar.on {{ background: var(--c-alive); }}
.status-bar.off {{ background: #1c1c1c; }}

.card-bottom {{ flex: 1; display: flex; align-items: stretch; min-width: 0; position: relative; }}
.card-logo {{ width: 46%; flex-shrink: 0; background: var(--c-heading-bg); display: flex; align-items: center; justify-content: center; overflow: hidden; }}
.card-logo img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.card-logo .placeholder {{ color: #4a4a4a; font-size: 22px; font-weight: 400; }}

.card-name-wrap {{ flex: 1; position: relative; display: flex; align-items: center; padding: 0 10px; overflow: hidden; min-width: 0; }}
.card-name-outline {{
  position: absolute; left: 6px; top: 50%; transform: translateY(-50%);
  font-size: 30px; font-weight: 400; text-transform: uppercase;
  color: transparent; -webkit-text-stroke: 1px rgba(255,255,255,0.22);
  white-space: nowrap; pointer-events: none; z-index: 1;
}}
.card-name {{
  position: relative; z-index: 2;
  font-size: 17px; font-weight: 400; color: #FFFFFF; letter-spacing: 0.01em;
  text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}}

.card.eliminated .card-name {{ color: #8a8a5a; }}
.card.eliminated .card-logo img {{ opacity: 0.5; filter: grayscale(100%); }}
.card.eliminated .win-rate-stack .pct {{ color: var(--c-eliminated); }}
.card.eliminated .card-top {{ border-bottom-color: var(--c-eliminated); }}
.card.eliminated .status-bar.off {{ background: var(--c-eliminated); opacity: 0.6; }}

#expired-banner {{
  display: none; position: absolute; inset: 0; align-items: center; justify-content: center;
  background: rgba(5,5,5,0.92); color: #4FD1FF; font-size: 18px; letter-spacing: 2px; z-index: 50;
}}
</style>
</head>
<body>

<div id="strip"></div>
<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
let data = {initial_data};
const stripEl = document.getElementById('strip');

// --- Win % formula (see module docstring). One place to change. ---
function computeWinRate(teams) {{
  const wp = data.win_prediction || {{}};
  const killWeight = wp.kill_weight || 0;
  const totalElims = teams.reduce((s, t) => s + (t.elims || 0), 0) || 1;
  const totalAlive = teams.reduce((s, t) => s + (t.alive || 0), 0);
  const weights = teams.map(t => {{
    const aliveShare = t.alive || 0;
    const killShare = (t.elims || 0) / totalElims;
    return (1 - killWeight) * aliveShare + killWeight * killShare * totalAlive;
  }});
  const totalWeight = weights.reduce((s, w) => s + w, 0) || 1;
  return weights.map(w => (w / totalWeight) * 100);
}}

function featuredTeams() {{
  const all = data.teams || [];
  const wp = data.win_prediction || {{}};
  if (wp.mode === 'manual' && (wp.manual_team_ids || []).length) {{
    return wp.manual_team_ids.map(id => all.find(t => t.team === id)).filter(Boolean).slice(0, 4);
  }}
  return all.filter(t => (t.alive || 0) > 0)
            .sort((a, b) => (b.total_points || 0) - (a.total_points || 0))
            .slice(0, 4);
}}

function bars(alive) {{
  let h = '';
  for (let i = 0; i < 4; i++) h += `<div class="status-bar ${{i < alive ? 'on' : 'off'}}"></div>`;
  return h;
}}

function render() {{
  const teams = featuredTeams();
  const pcts = computeWinRate(teams);

  stripEl.innerHTML = teams.map((t, i) => {{
    const eliminated = (t.alive || 0) === 0;
    const name = t.team || 'Team';
    const logoContent = t.logo
      ? `<img src="${{t.logo}}" alt="">`
      : `<span class="placeholder">${{name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase()}}</span>`;
    return `
      <div class="card ${{eliminated ? 'eliminated' : ''}}">
        <div class="card-top">
          <div class="win-rate-stack">
            <div>WIN</div>
            <div>RATE <span class="pct">${{pcts[i].toFixed(0)}}%</span></div>
          </div>
          <div class="status-row">${{bars(t.alive || 0)}}</div>
        </div>
        <div class="card-bottom">
          <div class="card-logo">${{logoContent}}</div>
          <div class="card-name-wrap">
            <div class="card-name-outline">${{name}}</div>
            <div class="card-name">${{name}}</div>
          </div>
        </div>
      </div>`;
  }}).join('');

  const wp = data.win_prediction || {{}};
  stripEl.classList.toggle('visible', !!wp.visible);
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init' || msg.event === 'data_update') {{
      data = msg.data || data;
      render();
      return;
    }}
    if (msg.event === 'show') {{
      data = msg.data || data;
      if (!data.win_prediction) data.win_prediction = {{}};
      data.win_prediction.visible = true;
      render();
      return;
    }}
    if (msg.event === 'hide') {{
      if (!data.win_prediction) data.win_prediction = {{}};
      data.win_prediction.visible = false;
      render();
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

render();
connect();
</script>
</body>
</html>
"""


# =============================================================================
# 3. TEAM ELIMINATED — auxiliary overlay, center (690-1220 x, 160-320 y)
#    ?overlay=elim_popup — own visible flag under team_data['elim_popup']
# =============================================================================

def render_team_eliminated_overlay(session_id: str, team_data: dict, api_base_url: str) -> str:
    ws_url = _ws_url(session_id, api_base_url, overlay="elim_popup")
    initial_data = json.dumps(team_data)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pulsecast — Team Eliminated</title>
{_FONT_LINK}
<style>
:root {{{_SHARED_COLOR_VARS}}}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; background: transparent; overflow: hidden; font-family: var(--font-display); }}

#notif {{
  position: absolute;
  left: 690px; top: 160px;
  width: 530px; height: 160px;
  display: flex;
  border: 2px solid #1a1a1a;
  transform: translateX(650px);
  opacity: 0;
  transition: transform 0.5s cubic-bezier(0.22,1,0.36,1), opacity 0.4s ease;
}}
#notif.visible {{ transform: translateX(0); opacity: 1; }}

.notif-logo {{ width: 160px; flex-shrink: 0; background: var(--c-alive); display: flex; align-items: center; justify-content: center; }}
.notif-logo img {{ width: 70%; height: 70%; object-fit: contain; }}

.notif-main {{ flex: 1; background: var(--c-table); display: flex; flex-direction: column; justify-content: center; padding: 0; position: relative; }}
.notif-heading {{
  color: #FFFFFF; font-size: 16px; font-weight: 400; letter-spacing: 0.04em; text-transform: uppercase;
  padding: 12px 20px 8px;
  border-bottom: 2px solid var(--c-alive);
}}
.notif-body {{ display: flex; align-items: flex-end; justify-content: space-between; padding: 8px 20px 12px; }}
.notif-team-name {{ color: var(--c-alive); font-size: 50px; font-weight: 400; text-transform: uppercase; line-height: 0.9; }}
.notif-kills {{ text-align: center; flex-shrink: 0; }}
.notif-kills .num {{ color: #FFFFFF; font-size: 28px; font-weight: 400; line-height: 1; }}
.notif-kills .label {{ color: var(--c-alive); font-size: 11px; font-weight: 400; letter-spacing: 0.05em; }}

#expired-banner {{
  display: none; position: absolute; inset: 0; align-items: center; justify-content: center;
  background: rgba(5,5,5,0.92); color: #4FD1FF; font-size: 18px; letter-spacing: 2px; z-index: 50;
}}
</style>
</head>
<body>

<div id="notif">
  <div class="notif-logo" id="notif-logo"></div>
  <div class="notif-main">
    <div class="notif-heading">Team Eliminated</div>
    <div class="notif-body">
      <div class="notif-team-name" id="notif-team-name">—</div>
      <div class="notif-kills"><div class="num" id="notif-kills">0</div><div class="label">KILLS</div></div>
    </div>
  </div>
</div>

<div id="expired-banner">Session Expired</div>

<script>
const WS_URL = '{ws_url}';
let data = {initial_data};
const notifEl = document.getElementById('notif');

// Config — matches spec: enter ~500ms (CSS transition above), hold, exit ~400ms
const HOLD_MS = 4500;

// Track each team's last-known alive count so we only fire on the 1->0
// transition — same guard pattern as royalpurge's seenEliminated set.
let prevAlive = {{}};
let seenAuto = new Set();
let hideTimer = null;
let lastManualNonce = null;

function isOn() {{
  const ep = data.elim_popup || {{}};
  return !!ep.visible;
}}

function playPopup(team) {{
  if (!isOn()) return; // section closed — ignore triggers entirely
  if (hideTimer) clearTimeout(hideTimer);
  document.getElementById('notif-logo').innerHTML = team.logo ? `<img src="${{team.logo}}" alt="">` : '';
  document.getElementById('notif-team-name').textContent = team.team || 'TEAM';
  document.getElementById('notif-kills').textContent = team.elims || 0;
  notifEl.classList.remove('visible');
  void notifEl.offsetWidth; // force reflow so re-trigger restarts the animation
  notifEl.classList.add('visible');
  hideTimer = setTimeout(() => {{ notifEl.classList.remove('visible'); }}, HOLD_MS);
}}

function checkAutoTriggers() {{
  const teams = data.teams || [];
  teams.forEach(t => {{
    const key = t.team || '';
    const wasAlive = prevAlive[key];
    const nowAlive = t.alive || 0;
    if (wasAlive !== undefined && wasAlive > 0 && nowAlive === 0 && !seenAuto.has(key)) {{
      seenAuto.add(key);
      playPopup(t);
    }}
    if (nowAlive > 0) seenAuto.delete(key);
    prevAlive[key] = nowAlive;
  }});
}}

function checkManualTrigger() {{
  const ep = data.elim_popup || {{}};
  const trig = ep.manual_trigger;
  if (trig && trig.nonce !== lastManualNonce) {{
    lastManualNonce = trig.nonce;
    const team = (data.teams || []).find(t => t.team === trig.team_id);
    if (team) playPopup(team);
  }}
}}

function connect() {{
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => {{ setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000); }};
  ws.onmessage = (e) => {{
    const msg = JSON.parse(e.data);
    if (msg.event === 'session_expired') {{
      document.getElementById('expired-banner').style.display = 'flex';
      ws.close();
      return;
    }}
    if (msg.event === 'session_init') {{
      data = msg.data || data;
      (data.teams || []).forEach(t => {{ prevAlive[t.team || ''] = t.alive || 0; }});
      if (data.elim_popup && data.elim_popup.manual_trigger) lastManualNonce = data.elim_popup.manual_trigger.nonce;
      return;
    }}
    if (msg.event === 'data_update') {{
      data = msg.data || data;
      checkAutoTriggers();
      checkManualTrigger();
      return;
    }}
    if (msg.event === 'show') {{
      data = msg.data || data;
      if (!data.elim_popup) data.elim_popup = {{}};
      data.elim_popup.visible = true;
      return;
    }}
    if (msg.event === 'hide') {{
      if (!data.elim_popup) data.elim_popup = {{}};
      data.elim_popup.visible = false;
      notifEl.classList.remove('visible');
      return;
    }}
  }};
  ws.onclose = () => setTimeout(connect, 3000);
  ws.onerror = () => ws.close();
}}

connect();
</script>
</body>
</html>
"""

# --------------------------------------------------------------------------------------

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
.row .status { width: 82px; display: flex; align-items: center; justify-content: center; gap: 4px; flex-shrink: 0; }
.bar { width: 5px; height: 24px; }
.bar.on { background: var(--c-bar-alive); }
.bar.off { background: var(--c-bar-off); }

.row.eliminated .name { opacity: 0.55; }
.row.eliminated .logo { opacity: 0.45; filter: grayscale(100%); }

/* Zone Shrink highlight — blue gradient fading into the row colour */
.row.zone { background: linear-gradient(90deg, #3F55D4 0%, #6F7FE2 38%, #DFE2F6 82%, var(--c-row) 100%); }
.row.zone .rank { color: #0D1550; }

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
let data = __INITIAL_DATA__;
let isVisible = false;
let prevZone = false;
let zoneTimer = null;
const panel = document.getElementById('panel');
const zonePopup = document.getElementById('zone-popup');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function getVisibleColumns() {
  const cols = data.visible_columns;
  return (cols && cols.length) ? cols : DEFAULT_COLUMNS;
}

function showFinCol(cols) {
  return FIN_SOURCE === 'elims' ? cols.includes('kills') : (cols.includes('total') || cols.includes('overall'));
}

function applyHeaderVisibility(cols) {
  document.querySelectorAll('.header [data-col]').forEach(elm => {
    const key = elm.dataset.col;
    const on = key === 'fin' ? showFinCol(cols) : cols.includes(key);
    elm.style.display = on ? '' : 'none';
  });
}

function zoneEnabled() { return !!(data.zone_shrink && data.zone_shrink.enabled); }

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

function renderRows(animate) {
  const cols = getVisibleColumns();
  applyHeaderVisibility(cols);
  const showRank = cols.includes('rank');
  const showTeam = cols.includes('team');
  const showFin = showFinCol(cols);
  const showStatus = cols.includes('alive');
  const zoneSet = new Set(zoneEnabled() ? (data.zone_shrink.team_ids || []) : []);

  const teams = sortTeams(data.teams || []).slice(0, ROW_SLOTS);
  const animClass = animate ? ('anim-' + (data.animation || 'slide')) : '';
  let html = '';
  for (let i = 0; i < ROW_SLOTS; i++) {
    const t = teams[i];
    const delay = animate ? `style="animation-delay: ${i * 0.04}s"` : '';
    // Empty slots stay completely blank, like the reference.
    if (!t) { html += `<div class="row ${animClass}" ${delay}></div>`; continue; }
    const eliminated = (t.alive || 0) === 0;
    const inZone = zoneSet.has(t.team);
    const fin = FIN_SOURCE === 'elims'
      ? (t.elims || 0)
      : (t.overall_points != null ? t.overall_points : (t.total_points || 0));
    html += `
      <div class="row ${eliminated ? 'eliminated' : ''} ${inZone ? 'zone' : ''} ${animClass}" ${delay}>
        ${showRank ? `<div class="rank">${i + 1}</div>` : ''}
        <div class="team">
          <div class="logo">${t.logo ? `<img src="${esc(t.logo)}" alt="">` : ''}</div>
          <span class="name">${showTeam ? esc(t.team || 'Team ' + (i + 1)) : ''}</span>
        </div>
        ${showFin ? `<div class="fin">${esc(fin)}</div>` : ''}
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
      data = msg.data || {};
      renderRows(false);
      prevZone = zoneEnabled();
      isVisible = !!data.visible;
      panel.style.display = isVisible ? 'flex' : 'none';
      return;
    }
    if (msg.event === 'data_update') {
      data = msg.data || {};
      renderRows(false);
      const nowZone = zoneEnabled();
      if (nowZone && !prevZone && isVisible) playZonePopup();
      prevZone = nowZone;
      return;
    }
    if (msg.event === 'show') {
      data = msg.data || data;
      panel.style.display = 'flex';
      renderRows(true);
      isVisible = true;
      return;
    }
    if (msg.event === 'hide') {
      data = msg.data || data;
      playHide();
      return;
    }
  };
  ws.onclose = () => setTimeout(connect, 3000);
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
  position: absolute; left: 0; top: 56px; width: 316px; height: 156px; background: var(--c-blue);
  display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 8px; padding-left: 34px; overflow: hidden;
  transform: translateX(-140px); opacity: 0; transition: transform 0.45s cubic-bezier(0.22,1,0.36,1), opacity 0.3s ease;
}
#n-head { color: var(--c-gold); font-size: 52px; font-weight: 600; letter-spacing: 0.01em; text-transform: uppercase; line-height: 1; white-space: nowrap; display: inline-block; opacity: 0; transform: translateX(-20px); transition: opacity 0.3s ease 0.25s, transform 0.35s ease 0.25s; }
#n-box { background: #fff; color: #000; padding: 0 8px; height: 43px; display: inline-flex; align-items: center; opacity: 0; transition: opacity 0.3s ease 0.38s; }
#n-box span { font-size: 28px; font-weight: 500; text-transform: uppercase; white-space: nowrap; display: inline-block; }

#n-cream {
  position: absolute; left: 314px; top: 56px; width: 161px; height: 156px; background: var(--c-cream);
  display: flex; align-items: center; justify-content: center; overflow: hidden;
  transform: translateX(90px); opacity: 0; transition: transform 0.45s cubic-bezier(0.22,1,0.36,1) 0.05s, opacity 0.3s ease 0.05s;
}
#n-cream img { max-width: 64%; max-height: 64%; object-fit: contain; }
#n-cream .placeholder { color: var(--c-gold); font-size: 60px; font-weight: 700; }

#n-bolt { position: absolute; left: 298px; top: 0; width: 64px; height: 212px; z-index: 3; transform: scaleY(0); transform-origin: top; transition: transform 0.28s cubic-bezier(0.22,1,0.36,1) 0.15s; }

#n-badge {
  position: absolute; left: 435px; top: 39px; width: 51px; height: 36px; z-index: 4; background: var(--c-gold); color: #000;
  display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 600;
  transform: scale(0); transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1) 0.35s;
}

#notif.visible #n-blue { transform: none; opacity: 1; }
#notif.visible #n-cream { transform: none; opacity: 1; }
#notif.visible #n-bolt { transform: scaleY(1); }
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
  <div id="n-cream"></div>
  <!-- Bolt: swap this <svg> for the real Thunder asset when you have the file. -->
  <svg id="n-bolt" viewBox="0 0 64 212" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="boltFace" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFE066"/><stop offset="0.55" stop-color="#F4B51B"/><stop offset="1" stop-color="#E08A0B"/>
      </linearGradient>
    </defs>
    <polygon points="24,0 56,18 48,100 62,128 10,212 28,120 6,96 16,40" fill="url(#boltFace)"/>
    <polygon points="48,100 62,128 10,212 28,120" fill="#B86A06" opacity="0.55"/>
  </svg>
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
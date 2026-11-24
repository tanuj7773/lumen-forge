"""
VALORANT PACK — 8 OBS browser-source overlays, one session (template 13).

Same model as match_pack_renderer.py: each overlay is its own browser source
with its own websocket channel (?overlay=<key>) and its own Start/Close.

    lineups         STARTING TEAM LINEUP   strip  X100-1825 / Y860-1005
    next_matches    UPCOMING MATCHES       strip  X100-1825 / Y860-1005
    agent_select    AGENT LINEUP           strip  1920x300 bottom (11 cards, light-blink on cards)
    upper_bracket   UPPER BRACKET          1281x722 stage scaled uniformly to 1920x1080
    map_veto        MAP SELECTION          panel  X212 / Y670 / 1498x359 (visual only, NO veto logic)
    lineup_details  TEAM LINEUP DETAILS    full 1920x1080 transparent canvas (5 player cards + team banner)
    champion        CHAMPION CELEBRATION   full 1920x1080 transparent canvas (5 player cards + trophy banner + confetti)
    hud             HUD                    full 1920x1080 transparent canvas (2 team banners + BO piece + bottom-left logo box)

Events (identical to Match Pack):
  session_init : full state, no animation
  data_update  : silent re-render (edits never animate)
  show / hide  : animated in / out

Hook-up:   html = render_valorant_pack_overlay(overlay_key, session_id, slice_data, api_base_url)
slice_data is team_data[overlay_key]; the websocket for ?overlay=<key> sends that slice as msg.data.

Easiest hook-up for the /overlay/{session_id} route (no key list to maintain in your backend):
           html = render_from_team_data(request.query_params.get("overlay"), session_id, team_data, api_base_url)
"""

import json

OVERLAY_KEYS = ["lineups", "next_matches", "agent_select", "upper_bracket", "map_veto", "lineup_details", "champion", "hud"]


def _ws_url(session_id: str, base_url: str, overlay: str) -> str:
    ws = base_url.replace("http://", "ws://").replace("https://", "wss://")
    return f"{ws}/ws/{session_id}?overlay={overlay}"


# Low-contrast angular teal-on-teal tile (rendered at ~50% opacity => subtle texture)
TEXTURE = (
    "url(\"data:image/svg+xml;utf8,"
    "<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'>"
    "<g fill='none' stroke-width='1'>"
    "<path d='M0 40L40 0L80 40L40 80Z' stroke='%231B5153'/>"
    "<path d='M20 40L40 20L60 40L40 60Z' stroke='%23228387' stroke-opacity='.55'/>"
    "<path d='M0 0L80 80M80 0L0 80' stroke='%230D3032'/>"
    "</g></svg>\")"
)

# ---------------------------------------------------------------------------
# Shared page shell
# ---------------------------------------------------------------------------

_BASE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>__TITLE__</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=Montserrat:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--bg:#123C3E;--acc:#16B6BC;--bd:#228387;--dk:#0D3032;--t2:#1B5153;--cf:'Chakra Petch','Arial Narrow',sans-serif;--mf:'Montserrat',Arial,sans-serif}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;background:transparent;overflow:hidden;font-family:var(--mf)}
#root{position:absolute;left:0;top:0;width:1920px;height:1080px}
img{display:block}
.tex{position:absolute;inset:0;background-image:__TEXTURE__;background-size:80px 80px;opacity:.5;pointer-events:none}
.emb{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
#expired{display:none;position:absolute;inset:0;align-items:center;justify-content:center;background:rgba(5,5,5,.92);color:#16B6BC;font-size:22px;letter-spacing:2px;z-index:99}
#root.noanim,#root.noanim *{transition:none!important}
__CSS__
</style>
</head>
<body>
<div id="root">
__BODY__
</div>
<div id="expired">Session Expired</div>
<script>
const WS_URL='__WS__';
var data=__DATA__;
var root=document.getElementById('root');
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var EMB='<svg viewBox="0 0 40 40" width="40" height="40"><path d="M20 4L36 20L20 36L4 20Z" fill="none" stroke="#16B6BC" stroke-opacity=".35" stroke-width="1.5"/><path d="M20 12L28 20L20 28L12 20Z" fill="none" stroke="#16B6BC" stroke-opacity=".35" stroke-width="1.5"/></svg>';
function imgTag(url){return url?'<img src="'+esc(url)+'" alt="">':''}
// land on a state with no animation (session_init / first load)
function jump(v){
  root.classList.add('noanim');root.classList.toggle('vis',v);void root.offsetWidth;
  requestAnimationFrame(function(){requestAnimationFrame(function(){root.classList.remove('noanim')})});
}
// animated show/hide; show always replays from the start
function play(v){
  if(v){root.classList.add('noanim');root.classList.remove('vis');void root.offsetWidth;root.classList.remove('noanim');void root.offsetWidth}
  root.classList.toggle('vis',v);
}
__JS__
function connect(){
  var ws=new WebSocket(WS_URL);
  ws.onopen=function(){setInterval(function(){ws.readyState===1&&ws.send('ping')},30000)};
  ws.onmessage=function(e){
    var msg=JSON.parse(e.data);
    if(msg.event==='session_expired'){$('expired').style.display='flex';ws.close();return}
    if(msg.event==='session_init'){data=msg.data||{};render();jump(!!data.visible);return}
    if(msg.event==='data_update'){data=msg.data||{};render();return}
    if(msg.event==='show'){data=msg.data||data;render();play(true);return}
    if(msg.event==='hide'){data=msg.data||data;play(false);return}
  };
  ws.onclose=function(){setTimeout(connect,3000)};
  ws.onerror=function(){ws.close()};
}
render();jump(!!data.visible);connect();
if(document.fonts)document.fonts.ready.then(function(){render()});
</script>
</body>
</html>
"""


def _page(title, overlay, data, session_id, api_base_url, css, body, js):
    safe_json = json.dumps(data).replace("</", "<\\/")
    return (
        _BASE.replace("__TITLE__", title)
        .replace("__CSS__", css)
        .replace("__BODY__", body)
        .replace("__JS__", js)
        .replace("__TEXTURE__", TEXTURE)
        .replace("__WS__", _ws_url(session_id, api_base_url, overlay))
        .replace("__DATA__", safe_json)
    )


def _merge(defaults: dict, data: dict) -> dict:
    return {**defaults, **(data or {})}


# ---------------------------------------------------------------------------
# 1. LINEUPS — STARTING TEAM LINEUP  (X100-1825, Y860-1005)
# ---------------------------------------------------------------------------

DEFAULT_LINEUPS = {
    "visible": False,
    "heading1": "STARTING TEAM",
    "heading2": "LINEUP",
    "players": [{"name": f"PLAYER {i}", "image_url": None} for i in range(1, 6)],
}

_LU_CSS = r"""
.lu{position:absolute;left:100px;top:860px;width:1725px;height:145px;background:var(--bg);overflow:hidden;
  opacity:0;transform:translateY(10px);transition:opacity .35s ease,transform .35s ease}
.vis .lu{opacity:1;transform:none}
.lu-h{position:absolute;left:30px;top:0;height:145px;width:300px;display:flex;flex-direction:column;justify-content:center;
  font-family:var(--cf);font-weight:700;color:#fff;text-transform:uppercase;white-space:nowrap;line-height:.94}
.lu-h1{font-size:36px}
.lu-h2{font-size:40px;letter-spacing:1px}
.lu-row{position:absolute;left:350px;right:30px;top:0;height:145px;display:flex;align-items:center;justify-content:space-between}
.lu-s{display:flex;align-items:center;gap:14px;width:262px;min-width:0}
.lu-img{position:relative;width:90px;height:96px;flex:none;border:1px solid var(--bd);overflow:hidden}
.lu-img img{width:100%;height:100%;object-fit:cover}
.lu-n{flex:1;min-width:0;font-family:var(--mf);font-weight:500;font-size:21px;letter-spacing:.3px;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
"""

_LU_BODY = r"""
<div class="lu">
  <div class="tex"></div>
  <div class="lu-h"><span class="lu-h1" id="lu-h1"></span><span class="lu-h2" id="lu-h2"></span></div>
  <div class="lu-row" id="lu-row"></div>
</div>
"""

_LU_JS = r"""
var luSig='';
function render(){
  $('lu-h1').textContent=data.heading1||'';
  $('lu-h2').textContent=data.heading2||'';
  var p=data.players||[];
  var sig=JSON.stringify(p.slice(0,5));
  if(sig===luSig)return;
  luSig=sig;
  var h='';
  for(var i=0;i<5;i++){
    var x=p[i]||{};
    h+='<div class="lu-s"><div class="lu-img">'+(x.image_url?imgTag(x.image_url):'<div class="emb">'+EMB+'</div>')+'</div><div class="lu-n">'+esc(x.name||'')+'</div></div>';
  }
  $('lu-row').innerHTML=h;
}
"""


def render_lineups(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_LINEUPS, data)
    return _page("Valorant Pack — Lineups", "lineups", d, session_id, api_base_url, _LU_CSS, _LU_BODY, _LU_JS)


# ---------------------------------------------------------------------------
# 2. NEXT MATCHES — UPCOMING MATCHES  (X100-1825, Y860-1005)
# ---------------------------------------------------------------------------

DEFAULT_NEXT_MATCHES = {
    "visible": False,
    "games": [
        {"label": "GAME 1", "a": {"name": "NSE", "logo_url": None}, "b": {"name": "GODL", "logo_url": None}},
        {"label": "GAME 2", "a": {"name": "NSE", "logo_url": None}, "b": {"name": "GODL", "logo_url": None}},
    ],
}

_NM_CSS = r"""
.nm{position:absolute;left:100px;top:860px;width:1725px;height:145px;background:var(--bg);overflow:hidden;
  opacity:0;transition:opacity .35s ease}
.vis .nm{opacity:1}
.nm-side{position:absolute;top:0;width:712px;height:145px;display:flex;align-items:center;justify-content:center;
  opacity:0;transition:opacity .35s ease .1s,transform .4s cubic-bezier(.22,1,.36,1) .1s}
.nm-side.l{left:0;transform:translateX(-24px)}
.nm-side.r{right:0;transform:translateX(24px)}
.vis .nm-side{opacity:1;transform:none}
.nm-m{display:flex;align-items:center;gap:14px}
.nm-t{width:150px;font-family:var(--mf);font-weight:700;font-size:29px;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nm-t.l{text-align:right}
.nm-t.r{text-align:left}
.nm-lg{position:relative;width:54px;height:52px;flex:none;border:1px solid var(--bd);border-radius:1px;background:linear-gradient(180deg,#0D3032,#1B5153)}
.nm-lg img{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);object-fit:contain}
.nm-vs{position:relative;width:54px;height:30px;display:flex;align-items:center;justify-content:center;font-family:var(--cf);font-weight:700;font-size:13px;color:#fff;letter-spacing:1px}
.nm-vs i{position:absolute;width:7px;height:7px;border:0 solid #fff}
.nm-vs .c1{left:0;top:0;border-width:1px 0 0 1px}
.nm-vs .c2{right:0;top:0;border-width:1px 1px 0 0}
.nm-vs .c3{left:0;bottom:0;border-width:0 0 1px 1px}
.nm-vs .c4{right:0;bottom:0;border-width:0 1px 1px 0}
.nm-gl{position:absolute;left:50%;bottom:calc(100% + 12px);transform:translateX(-50%);font-family:var(--cf);font-weight:700;font-size:19px;color:#fff;text-transform:uppercase;white-space:nowrap}
.nm-c{position:absolute;left:50%;top:0;height:145px;width:300px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;justify-content:center;
  font-family:var(--cf);font-weight:700;text-transform:uppercase;line-height:.95;text-align:center;opacity:0;transition:opacity .35s ease .05s}
.vis .nm-c{opacity:1}
.nm-c1{font-size:23px;color:#fff;letter-spacing:2px}
.nm-c2{font-size:45px;color:var(--acc)}
"""

_NM_BODY = r"""
<div class="nm">
  <div class="tex"></div>
  <div class="nm-side l" id="nm-l"></div>
  <div class="nm-c"><span class="nm-c1">UPCOMING</span><span class="nm-c2">MATCHES</span></div>
  <div class="nm-side r" id="nm-r"></div>
</div>
"""

_NM_JS = r"""
var nmSig='';
function nmLogo(s){return '<div class="nm-lg">'+imgTag(s.logo_url)+'</div>'}
function nmGame(g){
  g=g||{};var a=g.a||{},b=g.b||{};
  return '<div class="nm-m"><div class="nm-t l">'+esc(a.name||'')+'</div>'+nmLogo(a)+
    '<div class="nm-vs"><div class="nm-gl">'+esc(g.label||'')+'</div><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>VS</div>'+
    nmLogo(b)+'<div class="nm-t r">'+esc(b.name||'')+'</div></div>';
}
function render(){
  var g=data.games||[];
  var sig=JSON.stringify(g.slice(0,2));
  if(sig===nmSig)return;
  nmSig=sig;
  $('nm-l').innerHTML=nmGame(g[0]);
  $('nm-r').innerHTML=nmGame(g[1]);
}
"""


def render_next_matches(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_NEXT_MATCHES, data)
    return _page("Valorant Pack — Next Matches", "next_matches", d, session_id, api_base_url, _NM_CSS, _NM_BODY, _NM_JS)


# ---------------------------------------------------------------------------
# 3. AGENT SELECTION — header + 11 cards + light-blink  (1920x300, bottom)
# ---------------------------------------------------------------------------
# Light blink (PRIORITY, stays looping until approved): a cyan edge glow fades
# in, peaks, fades out, then pauses; a narrow light band sweeps down the top of
# the artwork during the same window. Keyframes are generated from
# data["blink_cfg"] so every value is adjustable from the control panel:
#   intensity (0-1), fade_in, peak, fade_out, pause, sweep  (all ms)
# It runs only on cards whose slot has blink = true.

def _slot(agent="", player="", blink=False):
    return {"agent": agent, "player": player, "image_url": None, "blink": blink}


DEFAULT_AGENT_SELECT = {
    "visible": False,
    "event_logo_url": None,
    "event_text": "VALORANT CHAMPIONS",
    "left": {"name": "100T", "logo_url": None, "side": "DEF"},
    "right": {"name": "NRG", "logo_url": None, "side": "ATK"},
    "left_agents": [
        _slot("OMEN", "", True), _slot("CYPHER"), _slot("NEON"), _slot("PHOENIX"), _slot("CHAMBER"),
    ],
    "right_agents": [_slot("SOVA"), _slot(), _slot(), _slot(), _slot()],
    "map": {"name": "HAVEN", "image_url": None},
    "blink_cfg": {"intensity": 0.8, "fade_in": 300, "peak": 200, "fade_out": 450, "pause": 2200, "sweep": 950},
}

_AG_CSS = r"""
.ag{position:absolute;left:0;top:780px;width:1920px;height:300px;background:var(--bg);overflow:hidden;
  opacity:0;transform:translateY(10px);transition:opacity .4s ease,transform .4s ease}
.vis .ag{opacity:1;transform:none}
.ag-hd{position:absolute;left:0;top:0;width:1920px;height:70px}
.ag-tl,.ag-tr{position:absolute;top:0;height:70px;display:flex;align-items:center;gap:12px}
.ag-tl{left:40px}
.ag-tr{right:40px}
.ag-tn{font-family:var(--cf);font-weight:700;font-size:30px;color:#fff;text-transform:uppercase;white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis}
.ag-lg{position:relative;width:46px;height:46px;flex:none}
.ag-lg img{width:100%;height:100%;object-fit:contain}
.ag-dots{display:flex;gap:5px}
.ag-dots i{width:8px;height:8px;border-radius:50%;border:1.5px solid var(--acc)}
.ag-sd{font-family:var(--cf);font-weight:700;font-size:20px;letter-spacing:2px;color:#fff;text-transform:uppercase}
.ag-ev{position:absolute;left:50%;top:0;height:70px;transform:translateX(-50%);display:flex;align-items:center;gap:12px}
.ag-ev .ag-lg{width:54px;height:54px}
.ag-et{font-family:var(--cf);font-weight:700;font-size:22px;letter-spacing:2px;color:#fff;text-transform:uppercase;white-space:nowrap}
.ag-row{position:absolute;left:41px;top:72px;display:flex;gap:10px}
.ag-c{position:relative;width:158px;height:222px;overflow:hidden;border:1px solid var(--bd);background:linear-gradient(180deg,#0D3032,#123C3E)}
.ag-c img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top}
.ag-c .gr{position:absolute;inset:0;background:linear-gradient(180deg,transparent 52%,rgba(5,20,21,.92) 100%)}
.ag-lab{position:absolute;left:4px;right:4px;bottom:10px;text-align:center}
.ag-an{font-family:var(--cf);font-weight:700;font-size:16px;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ag-pn{font-family:var(--mf);font-weight:600;font-size:12px;color:#16B6BC;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.ag-st{position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--bd)}
.ag-c.map{border-color:var(--acc)}
.ag-c.map .ag-st{background:var(--acc)}
/* ---- light blink ---- */
.ag-c .sw{position:absolute;left:0;right:0;top:0;height:45%;opacity:0;pointer-events:none;
  background:linear-gradient(180deg,transparent,rgba(22,182,188,.4),transparent)}
.ag-c::before{content:"";position:absolute;inset:0;z-index:4;pointer-events:none;opacity:0;
  border:2px solid var(--acc);box-shadow:inset 0 0 14px rgba(22,182,188,.55)}
.ag-c.blink::before{animation:agglow var(--cyc,3150ms) linear infinite}
.ag-c.blink .sw{animation:agsweep var(--cyc,3150ms) linear infinite}
"""

_AG_BODY = r"""
<div class="ag">
  <div class="tex"></div>
  <div class="ag-hd">
    <div class="ag-tl" id="ag-tl"></div>
    <div class="ag-ev" id="ag-ev"></div>
    <div class="ag-tr" id="ag-tr"></div>
  </div>
  <div class="ag-row" id="ag-row"></div>
</div>
"""

_AG_JS = r"""
var kfEl=document.createElement('style');kfEl.id='ag-kf';document.head.appendChild(kfEl);
var kfSig='',agSig='';
function nf(v,d){v=Number(v);return isNaN(v)?d:v}
function applyBlink(){
  var c=data.blink_cfg||{};
  var I=Math.max(0,Math.min(1,nf(c.intensity,.8))),fi=Math.max(1,nf(c.fade_in,300)),pk=Math.max(1,nf(c.peak,200)),
      fo=Math.max(1,nf(c.fade_out,450)),pa=Math.max(0,nf(c.pause,2200)),sw=Math.max(50,nf(c.sweep,fi+pk+fo));
  var sig=[I,fi,pk,fo,pa,sw].join('|');
  if(sig===kfSig)return;
  kfSig=sig;
  var cyc=fi+pk+fo+pa,a=fi/cyc*100,b=(fi+pk)/cyc*100,e=(fi+pk+fo)/cyc*100,s=Math.min(sw,cyc)/cyc*100;
  root.style.setProperty('--cyc',cyc+'ms');
  kfEl.textContent=
   '@keyframes agglow{0%{opacity:0}'+a+'%{opacity:'+(I*.7)+'}'+b+'%{opacity:'+I+'}'+e+'%{opacity:0}100%{opacity:0}}'+
   '@keyframes agsweep{0%{transform:translateY(-130%);opacity:0}'+(s*.15)+'%{opacity:'+I+'}'+s+'%{transform:translateY(330%);opacity:0}100%{transform:translateY(330%);opacity:0}}';
}
function agCard(x){
  x=x||{};
  return '<div class="ag-c'+(x.blink?' blink':'')+'"><div class="tex"></div>'+(x.image_url?imgTag(x.image_url):'<div class="emb">'+EMB+'</div>')+
    '<div class="gr"></div><div class="sw"></div><div class="ag-lab"><div class="ag-an">'+esc(x.agent||'')+'</div>'+
    (x.player?'<div class="ag-pn">'+esc(x.player)+'</div>':'')+'</div><div class="ag-st"></div></div>';
}
function agLogo(u){return '<div class="ag-lg">'+imgTag(u)+'</div>'}
var DOTS='<div class="ag-dots"><i></i><i></i></div>';
function render(){
  applyBlink();
  var sig=JSON.stringify([data.left,data.right,data.event_logo_url,data.event_text,data.left_agents,data.right_agents,data.map]);
  if(sig===agSig)return;
  agSig=sig;
  var L=data.left||{},R=data.right||{},M=data.map||{};
  $('ag-tl').innerHTML='<div class="ag-tn">'+esc(L.name||'')+'</div>'+agLogo(L.logo_url)+DOTS+'<div class="ag-sd">'+esc(L.side||'')+'</div>';
  $('ag-tr').innerHTML='<div class="ag-sd">'+esc(R.side||'')+'</div>'+DOTS+agLogo(R.logo_url)+'<div class="ag-tn">'+esc(R.name||'')+'</div>';
  $('ag-ev').innerHTML=(data.event_logo_url?agLogo(data.event_logo_url):'')+'<div class="ag-et">'+esc(data.event_text||'')+'</div>';
  var la=data.left_agents||[],ra=data.right_agents||[],h='',i;
  for(i=0;i<5;i++)h+=agCard(la[i]);
  h+='<div class="ag-c map"><div class="tex"></div>'+(M.image_url?imgTag(M.image_url):'<div class="emb">'+EMB+'</div>')+
     '<div class="gr"></div><div class="ag-lab"><div class="ag-an">'+esc(M.name||'')+'</div></div><div class="ag-st"></div></div>';
  for(i=0;i<5;i++)h+=agCard(ra[i]);
  $('ag-row').innerHTML=h;
}
"""


def render_agent_select(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_AGENT_SELECT, data)
    return _page("Valorant Pack — Agent Selection", "agent_select", d, session_id, api_base_url, _AG_CSS, _AG_BODY, _AG_JS)


# ---------------------------------------------------------------------------
# 4. UPPER BRACKET — 16 teams, 4 rounds (1281x722 stage, uniformly scaled)
# ---------------------------------------------------------------------------
# winners = {"r1":[8 x 0|1|null], "r2":[4], "r3":[2], "r4":[1]}; 0 = upper line
# of that match box won, 1 = lower line. The winner fills the next-round box and
# is highlighted. Nothing advances on its own.
# NOTE: fully transparent canvas (no background layer) — it is an overlay.

DEFAULT_UPPER_BRACKET = {
    "visible": False,
    "title": "ONLINE QUALIFIERS UPPER BRACKETS",
    "rounds": ["ROUND 1", "ROUND 2", "ROUND 3", "ROUND 4"],
    "teams": [f"TEAM {i}" for i in range(1, 17)],
    "winners": {"r1": [None] * 8, "r2": [None] * 4, "r3": [None] * 2, "r4": [None]},
}

_UB_CSS = r"""
.ub{position:absolute;left:2px;top:0;width:1281px;height:722px;transform:scale(1.4958);transform-origin:0 0}
.ub-title{position:absolute;left:538px;top:72px;width:620px;height:35px;text-align:center;font-weight:700;font-size:29px;line-height:35px;color:#fff;text-transform:uppercase;white-space:nowrap;
  opacity:0;transition:opacity .35s ease}
.ub-rh{position:absolute;top:142px;width:132px;text-align:center;font-weight:700;font-size:17px;line-height:20px;color:var(--acc);text-transform:uppercase;white-space:nowrap;
  opacity:0;transition:opacity .3s ease .2s}
.ub-note{position:absolute;left:508px;top:667px;width:690px;height:24px;font-weight:400;font-size:19px;line-height:24px;color:#fff;text-transform:uppercase;white-space:nowrap;
  opacity:0;transition:opacity .35s ease 1.2s}
.vis .ub-title,.vis .ub-rh,.vis .ub-note{opacity:1}
.ub-svg{position:absolute;left:0;top:0}
.cn{fill:none;stroke:var(--acc);stroke-width:2;stroke-linejoin:miter;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .5s ease var(--d,0s)}
.vis .cn{stroke-dashoffset:0}
.ub-b{position:absolute;width:132px;height:47px;background:var(--acc);color:var(--bg);opacity:0;transition:opacity .3s ease var(--d,0s)}
.vis .ub-b{opacity:1}
.ub-b .ln{height:23.5px;display:flex;align-items:center;justify-content:center;padding:0 4px;font-weight:500;font-size:16px;line-height:19px;text-align:center;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ub-b .ln.w{background:#5BE3E8;font-weight:800}
"""

_UB_BODY = r"""
<div class="ub">
  <div class="ub-title" id="ub-title"></div>
  <div id="ub-rh"></div>
  <svg class="ub-svg" id="ub-svg" width="1281" height="722" viewBox="0 0 1281 722"></svg>
  <div id="ub-boxes"></div>
  <div class="ub-note">*NOTE - GRAND FINALS WILL BE THERE AFTER UPPER BRACKET</div>
</div>
"""

_UB_JS = r"""
var BX=[487,690,893,1061],BW=132,BH=47,Y1=[169,225,287,343,403,460,521,578],ubSig='';
function render(){
  $('ub-title').textContent=data.title||'';
  var t=data.teams||[],W=data.winners||{},R=data.rounds||[];
  var sig=JSON.stringify([t,W,R]);
  if(sig===ubSig)return;
  ubSig=sig;
  function nm(i){var s=t[i];return s&&String(s).trim()?String(s).trim():'TEAM '+(i+1)}
  var pre=['','TEAM','R3','R4'],boxes=[[],[],[],[]],y=[[],[],[],[]],i,j,k,q;
  for(i=0;i<8;i++){boxes[0].push([nm(2*i),nm(2*i+1)]);y[0].push(Y1[i])}
  for(k=1;k<4;k++){
    var n=8>>k;
    for(j=0;j<n;j++){
      var ls=[];
      for(q=0;q<2;q++){
        var f=2*j+q,w=(W['r'+k]||[])[f];
        ls.push(w===0||w===1?boxes[k-1][f][w]:pre[k]+' '+(2*f+1)+'/'+(2*f+2));
      }
      boxes[k].push(ls);
      y[k].push((y[k-1][2*j]+y[k-1][2*j+1])/2);
    }
  }
  var h='',s='',rh='';
  for(k=0;k<4;k++){
    rh+='<div class="ub-rh" style="left:'+BX[k]+'px">'+esc(R[k]||'')+'</div>';
    for(j=0;j<boxes[k].length;j++){
      var win=(W['r'+(k+1)]||[])[j],b=boxes[k][j];
      h+='<div class="ub-b" style="left:'+BX[k]+'px;top:'+y[k][j]+'px;--d:'+(.15+k*.3)+'s">'+
        '<div class="ln'+(win===0?' w':'')+'">'+esc(b[0])+'</div><div class="ln'+(win===1?' w':'')+'">'+esc(b[1])+'</div></div>';
    }
  }
  for(k=0;k<3;k++){
    for(j=0;j<boxes[k+1].length;j++){
      var a=y[k][2*j]+BH/2,bb=y[k][2*j+1]+BH/2,nn=y[k+1][j]+BH/2,x1=BX[k]+BW,xn=BX[k+1],xm=Math.round((x1+xn)/2);
      s+='<path class="cn" pathLength="1" style="--d:'+(.3+k*.3)+'s" d="M'+x1+' '+a+'H'+xm+'V'+bb+'H'+x1+'M'+xm+' '+nn+'H'+xn+'"/>';
    }
  }
  $('ub-rh').innerHTML=rh;
  $('ub-svg').innerHTML=s;
  $('ub-boxes').innerHTML=h;
}
"""


def render_upper_bracket(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_UPPER_BRACKET, data)
    return _page("Valorant Pack — Upper Bracket", "upper_bracket", d, session_id, api_base_url, _UB_CSS, _UB_BODY, _UB_JS)


# ---------------------------------------------------------------------------
# 5. MAP VETO — MAP SELECTION  (X212, Y670, 1498x359) — VISUAL ONLY
# ---------------------------------------------------------------------------
# Each card carries a manually set state: default | banned | picked | decider.
# There is no BO1/BO3/BO5 or side logic here; the renderer only draws what it
# is given.

def _mc(state, name, action, side=""):
    return {"state": state, "map_name": name, "image_url": None, "action": action, "side": side}


DEFAULT_MAP_VETO = {
    "visible": False,
    "title": "MAP SELECTION",
    "team_a": {"name": "TEAM A", "logo_url": None},
    "team_b": {"name": "TEAM B", "logo_url": None},
    "cards": [
        _mc("banned", "ASCENT", "TEAM A VETO MAP"),
        _mc("banned", "SPLIT", "TEAM B VETO MAP"),
        _mc("picked", "HAVEN", "TEAM A PICKS"),
        _mc("picked", "LOTUS", "TEAM B PICKS"),
        _mc("banned", "SUNSET", "TEAM A VETO MAP"),
        _mc("banned", "ICEBOX", "TEAM B VETO MAP"),
        _mc("decider", "", "DECIDER MAP"),
    ],
}

_MV_CSS = r"""
.mv{position:absolute;left:212px;top:670px;width:1498px;height:359px;background:var(--bg);overflow:hidden;
  opacity:0;transform:translateY(10px);transition:opacity .4s ease,transform .4s ease}
.vis .mv{opacity:1;transform:none}
.mv-hd{position:absolute;left:0;top:0;width:1498px;height:64px;background:rgba(13,48,50,.88);border-bottom:1px solid var(--bd)}
.mv-ti{position:absolute;left:24px;top:0;height:64px;display:flex;align-items:center;font-family:var(--cf);font-weight:700;font-size:20px;letter-spacing:1.5px;color:#fff;text-transform:uppercase}
.mv-tm{position:absolute;right:24px;top:0;height:64px;display:flex;align-items:center;gap:12px}
.mv-tn{font-family:var(--cf);font-weight:700;font-size:20px;color:#fff;text-transform:uppercase;white-space:nowrap;max-width:230px;overflow:hidden;text-overflow:ellipsis}
.mv-vs{font-family:var(--cf);font-weight:700;font-size:14px;color:var(--acc);letter-spacing:1px}
.mv-lg{width:38px;height:38px;flex:none}
.mv-lg img{width:100%;height:100%;object-fit:contain}
.mv-row{position:absolute;left:15px;top:84px;display:flex;gap:3px}
.mv-col{width:207px;opacity:0;transform:translateY(8px);transition:opacity .35s ease calc(var(--i)*45ms + .1s),transform .35s ease calc(var(--i)*45ms + .1s)}
.vis .mv-col{opacity:1;transform:none}
.mv-card{position:relative;width:207px;height:150px;overflow:hidden;border:1px solid var(--bd);background:linear-gradient(180deg,#0D3032,#123C3E)}
.mv-im{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;transition:filter .4s ease}
.mv-g{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,20,21,.5),transparent 38%,rgba(5,20,21,.72));transition:opacity .4s ease}
.mv-card.default .mv-im{filter:brightness(.55) saturate(.6)}
.mv-card.banned .mv-im{filter:brightness(.28) saturate(.35)}
.mv-card.decider .mv-im{display:none!important}
.mv-ban,.mv-em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .4s ease}
.mv-card.banned .mv-ban{opacity:1}
.mv-card.decider .mv-em{opacity:1}
.mv-card.decider{background:linear-gradient(180deg,#0A2527,#0D3032)}
.mv-ch{position:absolute;left:50%;top:10px;transform:translateX(-50%);padding:3px 9px;background:rgba(13,48,50,.82);border:1px solid var(--bd);font-family:var(--mf);font-weight:600;font-size:12px;letter-spacing:.5px;color:#fff;text-transform:uppercase;white-space:nowrap;opacity:0;transition:opacity .35s ease}
.mv-card.picked .mv-ch{opacity:1}
.mv-nm{position:absolute;left:6px;right:6px;bottom:10px;text-align:center;font-family:var(--cf);font-weight:700;font-size:20px;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .4s ease}
.mv-card.default .mv-nm,.mv-card.banned .mv-nm{opacity:.55;font-size:17px}
.mv-card.picked .mv-nm{bottom:auto;top:42px;font-size:24px}
.mv-card.decider .mv-nm{display:none}
.mv-lab{margin-top:3px;height:110px;background:var(--dk);border:1px solid var(--bd);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:0 8px;text-align:center}
.mv-a{font-family:var(--mf);font-weight:600;font-size:13px;letter-spacing:.5px;color:var(--acc);text-transform:uppercase;line-height:1.15}
.mv-s{font-family:var(--mf);font-weight:600;font-size:14px;color:#fff;text-transform:uppercase;line-height:1.15}
.mv-lab.dec .mv-a{color:#fff;font-size:17px}
"""

_MV_BODY = r"""
<div class="mv">
  <div class="tex"></div>
  <div class="mv-hd">
    <div class="mv-ti" id="mv-ti"></div>
    <div class="mv-tm" id="mv-tm"></div>
  </div>
  <div class="mv-row" id="mv-row"></div>
</div>
"""

_MV_JS = r"""
var mvBuilt=false,mvHdSig='';
var BAN='<svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="26" fill="none" stroke="#16B6BC" stroke-opacity=".8" stroke-width="5"/><path d="M14 50L50 14" stroke="#16B6BC" stroke-opacity=".8" stroke-width="5"/></svg>';
var DEC='<svg viewBox="0 0 80 80" width="80" height="80"><path d="M40 6L74 40L40 74L6 40Z" fill="none" stroke="#16B6BC" stroke-opacity=".8" stroke-width="2"/><path d="M40 22L58 40L40 58L22 40Z" fill="none" stroke="#228387" stroke-width="2"/><path d="M40 34L46 40L40 46L34 40Z" fill="#16B6BC" fill-opacity=".8"/></svg>';
function mvBuild(){
  var h='';
  for(var i=0;i<7;i++)h+='<div class="mv-col" style="--i:'+i+'"><div class="mv-card" id="mc'+i+'"><div class="tex"></div><img class="mv-im" alt=""><div class="mv-g"></div><div class="mv-ban">'+BAN+'</div><div class="mv-em">'+DEC+'</div><div class="mv-ch"></div><div class="mv-nm"></div></div><div class="mv-lab" id="ml'+i+'"><div class="mv-a"></div><div class="mv-s"></div></div></div>';
  $('mv-row').innerHTML=h;
  mvBuilt=true;
}
function render(){
  if(!mvBuilt)mvBuild();
  $('mv-ti').textContent=data.title||'';
  var A=data.team_a||{},B=data.team_b||{};
  var hs=JSON.stringify([A,B]);
  if(hs!==mvHdSig){
    mvHdSig=hs;
    $('mv-tm').innerHTML='<div class="mv-lg">'+imgTag(A.logo_url)+'</div><div class="mv-tn">'+esc(A.name||'')+'</div><div class="mv-vs">VS</div><div class="mv-tn">'+esc(B.name||'')+'</div><div class="mv-lg">'+imgTag(B.logo_url)+'</div>';
  }
  var cards=data.cards||[];
  for(var i=0;i<7;i++){
    var c=cards[i]||{},st=c.state||'default',card=$('mc'+i),lab=$('ml'+i);
    card.className='mv-card '+st;
    var im=card.querySelector('.mv-im');
    if(c.image_url){if(im.getAttribute('src')!==c.image_url)im.src=c.image_url;im.style.display='block'}else{im.removeAttribute('src');im.style.display='none'}
    card.querySelector('.mv-ch').textContent=c.action||'';
    card.querySelector('.mv-nm').textContent=c.map_name||'';
    var a=lab.querySelector('.mv-a'),s=lab.querySelector('.mv-s');
    lab.className='mv-lab'+(st==='decider'?' dec':'');
    if(st==='picked'){a.textContent=c.side||c.action||'';s.textContent=c.side?c.map_name||'':''}
    else{a.textContent=c.action||'';s.textContent=''}
    if(st==='picked'&&c.side){a.textContent=c.side;s.textContent=c.map_name||''}
  }
}
"""


def render_map_veto(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_MAP_VETO, data)
    return _page("Valorant Pack — Map Selection", "map_veto", d, session_id, api_base_url, _MV_CSS, _MV_BODY, _MV_JS)


# ---------------------------------------------------------------------------
# 6. LINEUP DETAILS — TEAM LINEUP  (full 1920x1080, fully transparent canvas)
# ---------------------------------------------------------------------------
# Everything is positioned in 1920x1080 coordinates. Five framed player cards
# (centre taller/higher, bottoms aligned at y=830) plus a bottom team banner.
# Entrance + idle edge-sweep are driven by data["cfg"].

LD_CARD_ART = [
    "https://cdn.phototourl.com/member/2026-10-21-3563d6ad-c223-4f57-98d1-ae8aaeacf107.png",  # left corner
    "https://cdn.phototourl.com/member/2026-10-21-49d90204-cb8d-4f30-bf5d-fc87fca53d8b.png",  # left second
    "https://cdn.phototourl.com/member/2026-10-21-903bafbc-9c03-4b0e-8ae8-cc35c65f9ae0.png",  # center
    "https://cdn.phototourl.com/member/2026-10-21-57ae1e43-ac6c-45dd-ae14-583473ebe21b.png",  # right second
    "https://cdn.phototourl.com/member/2026-10-21-a6b3fd77-40e0-4444-a008-4830e12644fb.png",  # right corner
]

DEFAULT_LINEUP_DETAILS = {
    "visible": False,
    "team_name": "GODLIKE",
    "team_logo_url": None,
    "players": [{"name": f"PLAYER {i + 1}", "image_url": LD_CARD_ART[i]} for i in range(5)],
    "cfg": {
        "entrance_on": True,
        "idle_on": True,
        "reduced_motion": False,
        "entrance_ms": 1000,
        "sweep_ms": 600,
        "fade_ms": 380,
        "intensity": 0.9,
        "idle_interval_ms": 2200,
        "center_emphasis": 1,
        "banner_ms": 700,
    },
}

_LD_CSS = r"""
#root{--ent:1000ms;--ban:700ms;--cyc:3180ms;--it:infinite}
.ld-h{position:absolute;left:0;top:56px;width:1920px;height:130px;text-align:center;font-family:var(--cf);font-weight:700;font-size:108px;line-height:130px;color:#fff;text-transform:uppercase;white-space:nowrap;
  opacity:0;transform:translateY(22px);
  transition:opacity calc(var(--ent)*.4) ease calc(var(--ent)*.2),transform calc(var(--ent)*.5) cubic-bezier(.22,1,.36,1) calc(var(--ent)*.2)}
.vis .ld-h{opacity:1;transform:none;animation:luh calc(var(--ent)*.9) ease calc(var(--ent)*.2) 1}
@keyframes luh{0%{text-shadow:0 0 0 rgba(22,182,188,0)}40%{text-shadow:0 0 14px rgba(22,182,188,.55)}100%{text-shadow:0 0 0 rgba(22,182,188,0)}}

/* ---- cards ---- */
.ld-c{position:absolute;width:330px;opacity:0;
  transition:opacity calc(var(--ent)*.25) ease calc(var(--r)*var(--ent)*.07)}
.vis .ld-c{opacity:1}
.ld-in{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#0D3032,#123C3E);opacity:0;
  transition:opacity calc(var(--ent)*.4) ease calc(var(--ent)*.35 + var(--r)*var(--ent)*.07)}
.vis .ld-in{opacity:1}
.ld-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top}
.ld-ph{display:none}
.ld-sw{position:absolute;top:0;bottom:64px;left:0;width:40%;opacity:0;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(22,182,188,.38),transparent);transform:translateX(-140%) skewX(-18deg)}
.ld-nm{position:absolute;left:0;right:0;bottom:0;height:64px;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(180deg,#0D3032,#0A2527);border-top:1px solid var(--bd)}
.ld-nm span{display:block;max-width:100%;padding:0 16px;font-family:var(--mf);font-weight:500;font-size:28px;color:var(--acc);text-transform:uppercase;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ld-fr{position:absolute;left:0;top:0;overflow:visible;z-index:3;pointer-events:none}
.ld-fr path{fill:none;stroke-linejoin:miter}
.ld-fr .fr{stroke:var(--bd);stroke-width:3;stroke-opacity:.9;stroke-dasharray:1;stroke-dashoffset:1;
  transition:stroke-dashoffset calc(var(--ent)*.6) ease calc(var(--r)*var(--ent)*.07)}
.ld-c.ctr .fr{stroke-opacity:1}
.vis .fr{stroke-dashoffset:0}
.ld-fr .gl{stroke:var(--acc);stroke-width:3;opacity:0}
.ld-fr .ed{stroke:var(--acc);stroke-width:4;stroke-dasharray:.2 1;stroke-dashoffset:.2;opacity:0}
/* sweeps start after the entrance; centre first, then inner, then outer */
#root{--sd0:calc(var(--ent) + var(--ban)*.5)}
.vis .ld-c .ed{animation:luedge var(--cyc) linear calc(var(--sd0) + var(--r)*190ms) var(--it)}
.vis .ld-c .gl{animation:luglow var(--cyc) linear calc(var(--sd0) + var(--r)*190ms) var(--it)}
.vis .ld-c.ctr .gl{animation-name:luglowc}
.vis .ld-c .ld-sw{animation:lusw var(--cyc) linear calc(var(--sd0) + var(--r)*190ms) var(--it)}

/* ---- bottom team banner ---- */
.ld-bn{position:absolute;left:50%;top:868px;height:150px;padding:0 84px;display:flex;align-items:center;gap:30px;
  background:linear-gradient(180deg,#123C3E,#0D3032);opacity:0;transform:translate(-50%,26px);
  transition:opacity calc(var(--ban)*.7) ease calc(var(--ent)*.9),transform var(--ban) cubic-bezier(.22,1,.36,1) calc(var(--ent)*.9)}
.vis .ld-bn{opacity:1;transform:translate(-50%,0)}
.ld-bg{position:absolute;inset:0;overflow:hidden}
.ld-lg{position:relative;width:104px;height:104px;flex:none;opacity:0;transition:opacity calc(var(--ban)*.6) ease calc(var(--ent)*.9 + var(--ban)*.2)}
.vis .ld-lg{opacity:1}
.ld-lg img{width:100%;height:100%;object-fit:contain}
.ld-tn{position:relative;max-width:860px;font-family:var(--cf);font-weight:700;font-size:88px;line-height:1.05;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  clip-path:inset(0 100% 0 0);transition:clip-path var(--ban) ease calc(var(--ent)*.9 + var(--ban)*.3)}
.vis .ld-tn{clip-path:inset(0 0 0 0)}
/* four corner brackets: one SVG path, mirrored. Geometry never animates. */
.ld-b{position:absolute;width:34px;height:34px;opacity:0;transition:opacity .3s ease calc(var(--ent)*.9 + var(--ban)*.5)}
.ld-b svg{display:block;overflow:visible}
.ld-b.tl{left:-12px;top:-12px}
.ld-b.tr{right:-12px;top:-12px;transform:scaleX(-1)}
.ld-b.bl{left:-12px;bottom:-12px;transform:scaleY(-1)}
.ld-b.br{right:-12px;bottom:-12px;transform:scale(-1,-1)}
.vis .ld-b{opacity:1;animation:lubr calc(var(--ban)*1.2) ease calc(var(--ent)*.9 + var(--ban)*.6) 1}
@keyframes lubr{0%,100%{filter:none}45%{filter:drop-shadow(0 0 7px #16B6BC)}}

/* ---- modes ---- */
#root.noent,#root.noent *{transition:none!important}
#root.rm *,#root.rm *::before{animation:none!important;transition:none!important}
"""

_LD_BODY = r"""
<div class="ld-h">TEAM LINEUP</div>
<div id="ld-cards"></div>
<div class="ld-bn" id="ld-bn">
  <div class="ld-bg"><div class="tex"></div></div>
  <div class="ld-lg" id="ld-lg"></div>
  <div class="ld-tn" id="ld-tn"></div>
  <div class="ld-b tl"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#16B6BC" stroke-width="3"/></svg></div>
  <div class="ld-b tr"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#16B6BC" stroke-width="3"/></svg></div>
  <div class="ld-b bl"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#16B6BC" stroke-width="3"/></svg></div>
  <div class="ld-b br"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#16B6BC" stroke-width="3"/></svg></div>
</div>
"""

_LD_JS = r"""
// [height, top] per card; centre is taller and higher, all bottoms align at y=830
var LDD=[[550,280],[550,280],[590,240],[550,280],[550,280]],LDR=[2,1,0,1,2],LDX0=45,LDSTEP=375,LDW=330;
var ldBuilt=false,ldCfgSig='',ldKf=document.createElement('style');document.head.appendChild(ldKf);
function nf(v,d){v=Number(v);return isNaN(v)?d:v}
function ldPath(h){var w=LDW;return 'M18 1H'+(w-34)+'L'+(w-1)+' 34V'+(h-18)+'L'+(w-18)+' '+(h-1)+'H34L1 '+(h-34)+'V18Z'}
function ldClip(h){var w=LDW;return 'polygon(18px 0,'+(w-34)+'px 0,'+w+'px 34px,'+w+'px '+(h-18)+'px,'+(w-18)+'px '+h+'px,34px '+h+'px,0 '+(h-34)+'px,0 18px)'}
function ldBuild(){
  var h='';
  for(var i=0;i<5;i++){
    var H=LDD[i][0],p=ldPath(H);
    h+='<div class="ld-c'+(i===2?' ctr':'')+'" id="ldc'+i+'" style="left:'+(LDX0+i*LDSTEP)+'px;top:'+LDD[i][1]+'px;height:'+H+'px;--r:'+LDR[i]+'">'+
      '<div class="ld-in" style="clip-path:'+ldClip(H)+'"><div class="tex"></div><img class="ld-art" alt=""><div class="ld-ph emb">'+EMB+'</div><div class="ld-sw"></div><div class="ld-nm"><span></span></div></div>'+
      '<svg class="ld-fr" width="'+LDW+'" height="'+H+'" viewBox="0 0 '+LDW+' '+H+'">'+
      '<path class="fr" pathLength="1" d="'+p+'"/><path class="gl" pathLength="1" d="'+p+'"/><path class="ed" pathLength="1" d="'+p+'"/></svg></div>';
  }
  $('ld-cards').innerHTML=h;
  for(var j=0;j<5;j++){
    (function(card){
      var im=card.querySelector('.ld-art'),ph=card.querySelector('.ld-ph');
      // failed asset: keep the frame, show the placeholder, never swap in another image
      im.onerror=function(){im.style.display='none';ph.style.display='flex'};
      im.onload=function(){im.style.display='block';ph.style.display='none'};
    })($('ldc'+j));
  }
  ldBuilt=true;
}
function ldApplyCfg(){
  var c=data.cfg||{};
  var I=Math.max(0,Math.min(1,nf(c.intensity,.9))),E=Math.max(0,Math.min(2,nf(c.center_emphasis,1))),
      sw=Math.max(200,nf(c.sweep_ms,600)),fd=Math.max(100,nf(c.fade_ms,380)),id=Math.max(500,nf(c.idle_interval_ms,2200)),
      en=Math.max(300,nf(c.entrance_ms,1000)),bn=Math.max(200,nf(c.banner_ms,700));
  var sig=[I,E,sw,fd,id,en,bn].join('|');
  if(sig!==ldCfgSig){
    ldCfgSig=sig;
    var cyc=sw+fd+id,s=sw/cyc*100,f=(sw+fd)/cyc*100;
    var pg=I*.5,pc=Math.min(1,I*(.5+.5*E));
    root.style.setProperty('--cyc',cyc+'ms');
    root.style.setProperty('--ent',en+'ms');
    root.style.setProperty('--ban',bn+'ms');
    ldKf.textContent=
     '@keyframes luedge{0%{stroke-dashoffset:.2;opacity:0}2%{opacity:'+I+'}'+s+'%{stroke-dashoffset:-1;opacity:'+I+'}'+f+'%{stroke-dashoffset:-1;opacity:0}100%{stroke-dashoffset:-1;opacity:0}}'+
     '@keyframes luglow{0%{opacity:0}'+s+'%{opacity:'+pg+'}'+f+'%{opacity:0}100%{opacity:0}}'+
     '@keyframes luglowc{0%{opacity:0}'+s+'%{opacity:'+pc+'}'+f+'%{opacity:0}100%{opacity:0}}'+
     '@keyframes lusw{0%{transform:translateX(-140%) skewX(-18deg);opacity:0}3%{opacity:'+(I*.6)+'}'+s+'%{transform:translateX(260%) skewX(-18deg);opacity:'+(I*.6)+'}'+Math.min(100,s+3)+'%{opacity:0}100%{transform:translateX(260%) skewX(-18deg);opacity:0}}';
  }
  root.style.setProperty('--it',c.idle_on===false?'1':'infinite');
  root.classList.toggle('noent',c.entrance_on===false);
  root.classList.toggle('rm',!!c.reduced_motion);
}
function render(){
  if(!ldBuilt)ldBuild();
  ldApplyCfg();
  var p=data.players||[];
  for(var i=0;i<5;i++){
    var x=p[i]||{},card=$('ldc'+i),im=card.querySelector('.ld-art'),ph=card.querySelector('.ld-ph');
    card.querySelector('.ld-nm span').textContent=x.name||'';
    if(x.image_url){
      if(im.getAttribute('src')!==x.image_url){ph.style.display='none';im.style.display='block';im.src=x.image_url}
    }else{im.removeAttribute('src');im.style.display='none';ph.style.display='flex'}
  }
  $('ld-tn').textContent=data.team_name||'';
  var lg=$('ld-lg'),u=data.team_logo_url||'';
  if(lg.getAttribute('data-u')!==u){lg.setAttribute('data-u',u);lg.innerHTML=u?imgTag(u):'<div class="emb">'+EMB+'</div>'}
}
"""


def render_lineup_details(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_LINEUP_DETAILS, data)
    d["cfg"] = {**DEFAULT_LINEUP_DETAILS["cfg"], **(d.get("cfg") or {})}
    return _page("Valorant Pack — Team Details", "lineup_details", d, session_id, api_base_url, _LD_CSS, _LD_BODY, _LD_JS)


# ---------------------------------------------------------------------------
# 7. CHAMPION — CELEBRATION  (full 1920x1080, fully transparent canvas)
# ---------------------------------------------------------------------------
# Same five-card layout as lineup_details in a gold celebration style: headline,
# event name, trophy banner and falling confetti. No background layers.
# Entrance + idle edge-sweep + confetti are driven by data["cfg"].

CH_CARD_ART = [
    "https://cdn.phototourl.com/member/2026-10-21-3563d6ad-c223-4f57-98d1-ae8aaeacf107.png",  # left corner
    "https://cdn.phototourl.com/member/2026-10-21-49d90204-cb8d-4f30-bf5d-fc87fca53d8b.png",  # left second
    "https://cdn.phototourl.com/member/2026-10-21-903bafbc-9c03-4b0e-8ae8-cc35c65f9ae0.png",  # center
    "https://cdn.phototourl.com/member/2026-10-21-57ae1e43-ac6c-45dd-ae14-583473ebe21b.png",  # right second
    "https://cdn.phototourl.com/member/2026-10-21-a6b3fd77-40e0-4444-a008-4830e12644fb.png",  # right corner
]

DEFAULT_CHAMPION = {
    "visible": False,
    "headline": "CHAMPIONS",
    "event_name": "VALORANT CHAMPIONSHIP",
    "team_name": "GODLIKE",
    "team_logo_url": None,
    "players": [{"name": f"PLAYER {i + 1}", "image_url": CH_CARD_ART[i]} for i in range(5)],
    "cfg": {
        "entrance_on": True,
        "idle_on": True,
        "reduced_motion": False,
        "entrance_ms": 1200,
        "sweep_ms": 700,
        "fade_ms": 380,
        "intensity": 1.0,
        "idle_interval_ms": 1800,
        "center_emphasis": 1,
        "banner_ms": 800,
        "confetti_on": True,
        "confetti_count": 70,
    },
}

_CH_CSS = r"""
#root{--ent:1200ms;--ban:800ms;--cyc:2880ms;--it:infinite;--gd:#F5C542;--gd2:#FFE58A;--gd3:#B8860B}

/* ---- headline ---- */
.ch-h{position:absolute;left:0;top:20px;width:1920px;text-align:center;font-family:var(--cf);font-weight:700;font-size:150px;line-height:160px;text-transform:uppercase;white-space:nowrap;
  background:linear-gradient(180deg,#FFF3C4 0%,#F5C542 50%,#B8860B 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;
  filter:drop-shadow(0 4px 0 rgba(0,0,0,.35)) drop-shadow(0 0 18px rgba(245,197,66,.45));
  opacity:0;transform:scale(.7);letter-spacing:6px;
  transition:opacity calc(var(--ent)*.4) ease calc(var(--ent)*.1),transform calc(var(--ent)*.7) cubic-bezier(.2,1.4,.4,1) calc(var(--ent)*.1)}
.vis .ch-h{opacity:1;transform:none}
.ch-ev{position:absolute;left:0;top:180px;width:1920px;text-align:center;font-family:var(--mf);font-weight:500;font-size:34px;letter-spacing:12px;color:#fff;text-transform:uppercase;white-space:nowrap;
  opacity:0;transition:opacity calc(var(--ent)*.5) ease calc(var(--ent)*.5)}
.vis .ch-ev{opacity:.92}
.ch-ev b{color:var(--gd);font-weight:500}

/* ---- cards ---- */
.ch-c{position:absolute;width:330px;opacity:0;transform:translateY(40px);
  transition:opacity calc(var(--ent)*.3) ease calc(var(--r)*var(--ent)*.08),transform calc(var(--ent)*.6) cubic-bezier(.22,1,.36,1) calc(var(--r)*var(--ent)*.08)}
.vis .ch-c{opacity:1;transform:none}
.ch-in{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#0D3032,#123C3E);opacity:0;
  transition:opacity calc(var(--ent)*.4) ease calc(var(--ent)*.35 + var(--r)*var(--ent)*.08)}
.vis .ch-in{opacity:1}
.ch-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top}
.ch-ph{display:none}
.ch-sw{position:absolute;top:0;bottom:64px;left:0;width:40%;opacity:0;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,229,138,.45),transparent);transform:translateX(-140%) skewX(-18deg)}
.ch-nm{position:absolute;left:0;right:0;bottom:0;height:64px;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(180deg,#0D3032,#0A2527);border-top:2px solid var(--gd)}
.ch-nm span{display:block;max-width:100%;padding:0 16px;font-family:var(--mf);font-weight:500;font-size:28px;color:var(--gd2);text-transform:uppercase;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-fr{position:absolute;left:0;top:0;overflow:visible;z-index:3;pointer-events:none}
.ch-fr path{fill:none;stroke-linejoin:miter}
.ch-fr .fr{stroke:var(--gd);stroke-width:4;stroke-opacity:.95;stroke-dasharray:1;stroke-dashoffset:1;filter:drop-shadow(0 0 6px rgba(245,197,66,.55));
  transition:stroke-dashoffset calc(var(--ent)*.6) ease calc(var(--r)*var(--ent)*.08)}
.vis .fr{stroke-dashoffset:0}
.ch-fr .gl{stroke:var(--gd2);stroke-width:4;opacity:0}
.ch-fr .ed{stroke:#fff;stroke-width:4;stroke-dasharray:.2 1;stroke-dashoffset:.2;opacity:0}
#root{--sd0:calc(var(--ent) + var(--ban)*.5)}
.vis .ch-c .ed{animation:chedge var(--cyc) linear calc(var(--sd0) + var(--r)*190ms) var(--it)}
.vis .ch-c .gl{animation:chglow var(--cyc) linear calc(var(--sd0) + var(--r)*190ms) var(--it)}
.vis .ch-c.ctr .gl{animation-name:chglowc}
.vis .ch-c .ch-sw{animation:chsw var(--cyc) linear calc(var(--sd0) + var(--r)*190ms) var(--it)}

/* ---- bottom banner ---- */
.ch-bn{position:absolute;left:50%;top:868px;height:150px;padding:0 84px;display:flex;align-items:center;gap:30px;
  background:linear-gradient(180deg,#123C3E,#0D3032);opacity:0;transform:translate(-50%,26px);
  box-shadow:0 0 0 2px rgba(245,197,66,.9),0 0 40px rgba(245,197,66,.35);
  transition:opacity calc(var(--ban)*.7) ease calc(var(--ent)*.9),transform var(--ban) cubic-bezier(.22,1,.36,1) calc(var(--ent)*.9)}
.vis .ch-bn{opacity:1;transform:translate(-50%,0)}
.ch-bg{position:absolute;inset:0;overflow:hidden}
.ch-tr{position:relative;width:96px;height:104px;flex:none;filter:drop-shadow(0 0 10px rgba(245,197,66,.6))}
.ch-lg{position:relative;width:104px;height:104px;flex:none;opacity:0;transition:opacity calc(var(--ban)*.6) ease calc(var(--ent)*.9 + var(--ban)*.2)}
.vis .ch-lg{opacity:1}
.ch-lg img{width:100%;height:100%;object-fit:contain}
.ch-tn{position:relative;max-width:820px;font-family:var(--cf);font-weight:700;font-size:88px;line-height:1.05;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  background:linear-gradient(180deg,#FFF3C4,#F5C542);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;
  clip-path:inset(0 100% 0 0);transition:clip-path var(--ban) ease calc(var(--ent)*.9 + var(--ban)*.3)}
.vis .ch-tn{clip-path:inset(0 0 0 0)}
.ch-b{position:absolute;width:34px;height:34px;opacity:0;transition:opacity .3s ease calc(var(--ent)*.9 + var(--ban)*.5)}
.ch-b svg{display:block;overflow:visible}
.ch-b.tl{left:-12px;top:-12px}
.ch-b.tr{right:-12px;top:-12px;transform:scaleX(-1)}
.ch-b.bl{left:-12px;bottom:-12px;transform:scaleY(-1)}
.ch-b.br{right:-12px;bottom:-12px;transform:scale(-1,-1)}
.vis .ch-b{opacity:1;animation:chbr calc(var(--ban)*1.2) ease calc(var(--ent)*.9 + var(--ban)*.6) 1}
@keyframes chbr{0%,100%{filter:none}45%{filter:drop-shadow(0 0 9px #F5C542)}}

/* ---- confetti (above everything, never blocks) ---- */
.ch-cf{position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:hidden;pointer-events:none;z-index:9}
.ch-cf i{position:absolute;top:0;display:block;opacity:0;width:var(--w);height:var(--h);background:var(--c);border-radius:var(--br)}
.vis .ch-cf i{animation:chfall var(--d) linear calc(var(--ent)*.55 + var(--dl)) var(--it)}
@keyframes chfall{0%{opacity:0;transform:translate3d(0,-60px,0) rotate(0)}6%{opacity:1}88%{opacity:1}100%{opacity:0;transform:translate3d(var(--dx),1140px,0) rotate(var(--rot))}}

/* ---- modes ---- */
#root.noent,#root.noent *{transition:none!important}
#root.rm *,#root.rm *::before{animation:none!important;transition:none!important}
#root.rm .ch-cf,#root.nocf .ch-cf{display:none}
"""

_CH_BODY = r"""
<div class="ch-h" id="ch-h">CHAMPIONS</div>
<div class="ch-ev" id="ch-ev"></div>
<div id="ch-cards"></div>
<div class="ch-bn" id="ch-bn">
  <div class="ch-bg"><div class="tex"></div></div>
  <svg class="ch-tr" viewBox="0 0 96 104"><defs><linearGradient id="cht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3C4"/><stop offset="1" stop-color="#E0A800"/></linearGradient></defs>
    <path d="M22 4H74V40C74 58 62 70 48 72C34 70 22 58 22 40Z" fill="url(#cht)" stroke="#B8860B" stroke-width="3"/>
    <path d="M22 12H6C6 34 14 46 28 48M74 12H90C90 34 82 46 68 48" fill="none" stroke="#E0A800" stroke-width="5" stroke-linecap="round"/>
    <rect x="42" y="72" width="12" height="14" fill="#E0A800"/><rect x="28" y="86" width="40" height="12" rx="3" fill="url(#cht)" stroke="#B8860B" stroke-width="3"/></svg>
  <div class="ch-lg" id="ch-lg"></div>
  <div class="ch-tn" id="ch-tn"></div>
  <div class="ch-b tl"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#F5C542" stroke-width="3"/></svg></div>
  <div class="ch-b tr"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#F5C542" stroke-width="3"/></svg></div>
  <div class="ch-b bl"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#F5C542" stroke-width="3"/></svg></div>
  <div class="ch-b br"><svg viewBox="0 0 34 34" width="34" height="34"><path d="M2 32V2H32" fill="none" stroke="#F5C542" stroke-width="3"/></svg></div>
</div>
<div class="ch-cf" id="ch-cf"></div>
"""

_CH_JS = r"""
// [height, top] per card; centre is taller and higher, all bottoms align at y=830 (same as lineup_details)
var CHD=[[550,280],[550,280],[590,240],[550,280],[550,280]],CHR=[2,1,0,1,2],CHX0=45,CHSTEP=375,CHW=330;
var chBuilt=false,chCfgSig='',chCfN=-1,chKf=document.createElement('style');document.head.appendChild(chKf);
var CHCOL=['#F5C542','#FFE58A','#16B6BC','#FFFFFF','#0FA3A9','#E0A800'];
function nf(v,d){v=Number(v);return isNaN(v)?d:v}
function chRnd(i,k){var x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)}
function chPath(h){var w=CHW;return 'M18 1H'+(w-34)+'L'+(w-1)+' 34V'+(h-18)+'L'+(w-18)+' '+(h-1)+'H34L1 '+(h-34)+'V18Z'}
function chClip(h){var w=CHW;return 'polygon(18px 0,'+(w-34)+'px 0,'+w+'px 34px,'+w+'px '+(h-18)+'px,'+(w-18)+'px '+h+'px,34px '+h+'px,0 '+(h-34)+'px,0 18px)'}
function chBuild(){
  var h='';
  for(var i=0;i<5;i++){
    var H=CHD[i][0],p=chPath(H);
    h+='<div class="ch-c'+(i===2?' ctr':'')+'" id="chc'+i+'" style="left:'+(CHX0+i*CHSTEP)+'px;top:'+CHD[i][1]+'px;height:'+H+'px;--r:'+CHR[i]+'">'+
      '<div class="ch-in" style="clip-path:'+chClip(H)+'"><div class="tex"></div><img class="ch-art" alt=""><div class="ch-ph emb">'+EMB+'</div><div class="ch-sw"></div><div class="ch-nm"><span></span></div></div>'+
      '<svg class="ch-fr" width="'+CHW+'" height="'+H+'" viewBox="0 0 '+CHW+' '+H+'">'+
      '<path class="fr" pathLength="1" d="'+p+'"/><path class="gl" pathLength="1" d="'+p+'"/><path class="ed" pathLength="1" d="'+p+'"/></svg></div>';
  }
  $('ch-cards').innerHTML=h;
  for(var j=0;j<5;j++){
    (function(card){
      var im=card.querySelector('.ch-art'),ph=card.querySelector('.ch-ph');
      // failed asset: keep the frame, show the placeholder, never swap in another image
      im.onerror=function(){im.style.display='none';ph.style.display='flex'};
      im.onload=function(){im.style.display='block';ph.style.display='none'};
    })($('chc'+j));
  }
  chBuilt=true;
}
function chConfetti(n){
  if(n===chCfN)return;chCfN=n;
  var h='';
  for(var i=0;i<n;i++){
    var w=8+Math.round(chRnd(i,1)*10),ht=Math.round(w*(.5+chRnd(i,2)*1.2)),
        c=CHCOL[Math.floor(chRnd(i,3)*CHCOL.length)],
        d=(4.2+chRnd(i,4)*3.6).toFixed(2),dl=(chRnd(i,5)*3.2).toFixed(2),
        dx=Math.round((chRnd(i,6)-.5)*320),rot=Math.round((chRnd(i,7)<.5?-1:1)*(360+chRnd(i,8)*720)),
        br=chRnd(i,9)<.3?'50%':'1px',x=Math.round(chRnd(i,10)*1900);
    h+='<i style="left:'+x+'px;--w:'+w+'px;--h:'+ht+'px;--c:'+c+';--d:'+d+'s;--dl:'+dl+'s;--dx:'+dx+'px;--rot:'+rot+'deg;--br:'+br+'"></i>';
  }
  $('ch-cf').innerHTML=h;
}
function chApplyCfg(){
  var c=data.cfg||{};
  var I=Math.max(0,Math.min(1,nf(c.intensity,1))),E=Math.max(0,Math.min(2,nf(c.center_emphasis,1))),
      sw=Math.max(200,nf(c.sweep_ms,700)),fd=Math.max(100,nf(c.fade_ms,380)),id=Math.max(500,nf(c.idle_interval_ms,1800)),
      en=Math.max(300,nf(c.entrance_ms,1200)),bn=Math.max(200,nf(c.banner_ms,800));
  var sig=[I,E,sw,fd,id,en,bn].join('|');
  if(sig!==chCfgSig){
    chCfgSig=sig;
    var cyc=sw+fd+id,s=sw/cyc*100,f=(sw+fd)/cyc*100;
    var pg=I*.55,pc=Math.min(1,I*(.55+.45*E));
    root.style.setProperty('--cyc',cyc+'ms');
    root.style.setProperty('--ent',en+'ms');
    root.style.setProperty('--ban',bn+'ms');
    chKf.textContent=
     '@keyframes chedge{0%{stroke-dashoffset:.2;opacity:0}2%{opacity:'+I+'}'+s+'%{stroke-dashoffset:-1;opacity:'+I+'}'+f+'%{stroke-dashoffset:-1;opacity:0}100%{stroke-dashoffset:-1;opacity:0}}'+
     '@keyframes chglow{0%{opacity:0}'+s+'%{opacity:'+pg+'}'+f+'%{opacity:0}100%{opacity:0}}'+
     '@keyframes chglowc{0%{opacity:0}'+s+'%{opacity:'+pc+'}'+f+'%{opacity:0}100%{opacity:0}}'+
     '@keyframes chsw{0%{transform:translateX(-140%) skewX(-18deg);opacity:0}3%{opacity:'+(I*.65)+'}'+s+'%{transform:translateX(260%) skewX(-18deg);opacity:'+(I*.65)+'}'+Math.min(100,s+3)+'%{opacity:0}100%{transform:translateX(260%) skewX(-18deg);opacity:0}}';
  }
  root.style.setProperty('--it',c.idle_on===false?'1':'infinite');
  root.classList.toggle('noent',c.entrance_on===false);
  root.classList.toggle('rm',!!c.reduced_motion);
  root.classList.toggle('nocf',c.confetti_on===false);
  chConfetti(Math.max(0,Math.min(160,Math.round(nf(c.confetti_count,70)))));
}
function render(){
  if(!chBuilt)chBuild();
  chApplyCfg();
  var p=data.players||[];
  for(var i=0;i<5;i++){
    var x=p[i]||{},card=$('chc'+i),im=card.querySelector('.ch-art'),ph=card.querySelector('.ch-ph');
    card.querySelector('.ch-nm span').textContent=x.name||'';
    if(x.image_url){
      if(im.getAttribute('src')!==x.image_url){ph.style.display='none';im.style.display='block';im.src=x.image_url}
    }else{im.removeAttribute('src');im.style.display='none';ph.style.display='flex'}
  }
  $('ch-h').textContent=data.headline||'CHAMPIONS';
  var ev=data.event_name||'';
  $('ch-ev').innerHTML=ev?'<b>&#9670;</b> '+ev.replace(/[&<>]/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[m]})+' <b>&#9670;</b>':'';
  $('ch-tn').textContent=data.team_name||'';
  var lg=$('ch-lg'),u=data.team_logo_url||'';
  if(lg.getAttribute('data-u')!==u){lg.setAttribute('data-u',u);lg.innerHTML=u?imgTag(u):'<div class="emb">'+EMB+'</div>'}
}
"""


def render_champion(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_CHAMPION, data)
    d["cfg"] = {**DEFAULT_CHAMPION["cfg"], **(d.get("cfg") or {})}
    return _page("Valorant Pack — Champion", "champion", d, session_id, api_base_url, _CH_CSS, _CH_BODY, _CH_JS)


# ---------------------------------------------------------------------------
# 8. HUD — in-game frame (full 1920x1080, fully transparent canvas)   [NEW]
# ---------------------------------------------------------------------------
# Top-left / top-right team banners, top-centre format piece, bottom-left logo
# box. Every text and logo is editable; colours come from data["colors"].
# Empty centre / bottom logos fall back to built-in SVG marks.

DEFAULT_HUD = {
    "visible": False,
    "left": {"name": "TARN", "logo_url": None},
    "right": {"name": "PP", "logo_url": None},
    "center": {"text": "BO1", "logo_l_url": None, "logo_r_url": None},
    "bottom": {"show": True, "divider": True, "logo_a_url": None, "logo_b_url": None},
    "colors": {"main": "#33DDC4", "dark": "#1E9C8A", "box": "#1B7A6B", "text": "#FFFFFF", "center_text": "#FFFFFF"},
}

_HD_CSS = r"""
#root{--hm:#33DDC4;--hd:#1E9C8A;--hb:#1B7A6B;--ht:#fff;--hc:#fff}
.hd-p{position:absolute;opacity:0;transition:opacity .4s ease,transform .55s cubic-bezier(.22,1,.36,1)}
.vis .hd-p{opacity:1;transform:none}
.hd-p svg.bg{position:absolute;left:0;top:0;overflow:visible}
.hd-p .m{fill:var(--hm)}
.hd-p .d{fill:var(--hd)}
/* top banners */
.hd-l{left:0;top:0;width:360px;height:94px;transform:translateY(-100px)}
.hd-r{left:1560px;top:0;width:360px;height:94px;transform:translateY(-100px);transition-delay:.05s}
.hd-lg{position:absolute;top:6px;width:81px;height:80px;background:var(--hd);overflow:hidden}
.hd-lg img{width:100%;height:100%;object-fit:cover}
.hd-l .hd-lg{left:11px}
.hd-r .hd-lg{left:269px}
.hd-nm{position:absolute;top:0;width:187px;height:46px;line-height:46px;text-align:center;font-family:var(--mf);font-weight:700;font-size:32px;color:var(--ht);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px}
.hd-l .hd-nm{left:123px}
.hd-r .hd-nm{left:50px}
/* centre piece */
.hd-c{left:780px;top:0;width:360px;height:52px;transform:translateY(-60px);transition-delay:.1s}
.hd-cl,.hd-cr{position:absolute;display:flex;align-items:center;justify-content:center}
.hd-cl{left:78px;top:3px;width:44px;height:44px}
.hd-cr{left:241px;top:6px;width:38px;height:38px}
.hd-cl img,.hd-cr img,.hd-cl svg,.hd-cr svg{width:100%;height:100%;object-fit:contain}
.hd-ct{position:absolute;left:135px;top:0;width:90px;height:25px;line-height:25px;text-align:center;font-family:var(--cf);font-weight:700;font-size:23px;color:var(--hc);text-transform:uppercase;white-space:nowrap;overflow:hidden}
/* bottom-left box */
.hd-b{left:0;top:878px;width:466px;height:202px;background:var(--hb);transform:translateX(-120%)}
.hd-b .a,.hd-b .b{position:absolute;display:flex;align-items:center;justify-content:center}
.hd-b .a{left:10px;top:17px;width:155px;height:168px}
.hd-b .b{left:292px;top:40px;width:147px;height:122px}
.hd-b img,.hd-b svg{width:100%;height:100%;object-fit:contain}
.hd-b .dv{position:absolute;left:222px;top:20px;width:4px;height:170px;background:rgba(0,0,0,.45)}
"""

_HD_BODY = r"""
<div class="hd-p hd-l">
  <svg class="bg" width="360" height="94" viewBox="0 0 360 94">
    <polygon class="d" points="328,0 357,0 310,50"/>
    <polygon class="m" points="0,0 328,0 310,50 123,50 100,94 0,94"/>
  </svg>
  <div class="hd-lg" id="hd-ll"></div>
  <div class="hd-nm" id="hd-ln"></div>
</div>
<div class="hd-p hd-c">
  <svg class="bg" width="360" height="52" viewBox="0 0 360 52">
    <polygon class="d" points="0,0 360,0 282,50 238,50 216,25 145,25 125,50 82,50"/>
    <polygon class="m" points="38,0 325,0 282,50 238,50 216,25 145,25 125,50 82,52"/>
  </svg>
  <div class="hd-cl" id="hd-cl"></div>
  <div class="hd-ct" id="hd-ct"></div>
  <div class="hd-cr" id="hd-cr"></div>
</div>
<div class="hd-p hd-r">
  <svg class="bg" width="360" height="94" viewBox="0 0 360 94">
    <polygon class="d" points="32,0 3,0 50,50"/>
    <polygon class="m" points="360,0 32,0 50,50 237,50 260,94 360,94"/>
  </svg>
  <div class="hd-lg" id="hd-rl"></div>
  <div class="hd-nm" id="hd-rn"></div>
</div>
<div class="hd-p hd-b" id="hd-b">
  <div class="a" id="hd-ba"></div>
  <div class="dv" id="hd-dv"></div>
  <div class="b" id="hd-bb"></div>
</div>
"""

_HD_JS = r"""
var HD_V='<svg viewBox="0 0 147 122"><path d="M0 0H37L97 80V122H53L0 55Z" fill="__C__"/><path d="M147 0V60L125 80H83Z" fill="__C__"/></svg>';
var HD_H='<svg viewBox="0 0 100 100"><path d="M6 44C6 20 28 4 54 4C82 4 98 26 96 62L90 56C92 32 76 14 54 14C34 14 20 26 14 44L30 60L24 76L42 94L38 100L16 80L8 56Z" fill="__C__"/></svg>';
var hdSig={};
function hdLogo(id,url,fallback,col){
  var key=url||('d:'+col),el=$(id);
  if(hdSig[id]===key)return;
  hdSig[id]=key;
  el.innerHTML=url?imgTag(url):(fallback?fallback.split('__C__').join(col):'');
}
function render(){
  var C=data.colors||{},L=data.left||{},R=data.right||{},M=data.center||{},B=data.bottom||{};
  root.style.setProperty('--hm',C.main||'#33DDC4');
  root.style.setProperty('--hd',C.dark||'#1E9C8A');
  root.style.setProperty('--hb',C.box||'#1B7A6B');
  root.style.setProperty('--ht',C.text||'#fff');
  root.style.setProperty('--hc',C.center_text||'#fff');
  $('hd-ln').textContent=L.name||'';
  $('hd-rn').textContent=R.name||'';
  $('hd-ct').textContent=M.text||'';
  hdLogo('hd-ll',L.logo_url,'','');
  hdLogo('hd-rl',R.logo_url,'','');
  hdLogo('hd-cl',M.logo_l_url,HD_V,'#0b0b0b');
  hdLogo('hd-cr',M.logo_r_url,HD_H,'#0b0b0b');
  hdLogo('hd-ba',B.logo_a_url,HD_H,'#ffffff');
  hdLogo('hd-bb',B.logo_b_url,HD_V,'#ffffff');
  $('hd-b').style.display=B.show===false?'none':'block';
  $('hd-dv').style.display=B.divider===false?'none':'block';
}
"""


def render_hud(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_HUD, data)
    for k in ("left", "right", "center", "bottom", "colors"):
        d[k] = {**DEFAULT_HUD[k], **(d.get(k) or {})}
    return _page("Valorant Pack — HUD", "hud", d, session_id, api_base_url, _HD_CSS, _HD_BODY, _HD_JS)


# ---------------------------------------------------------------------------
# Dispatcher
# ---------------------------------------------------------------------------

RENDERERS = {
    "lineups": render_lineups,
    "next_matches": render_next_matches,
    "agent_select": render_agent_select,
    "upper_bracket": render_upper_bracket,
    "map_veto": render_map_veto,
    "lineup_details": render_lineup_details,
    "champion": render_champion,
    "hud": render_hud,
}

DEFAULTS = {
    "lineups": DEFAULT_LINEUPS,
    "next_matches": DEFAULT_NEXT_MATCHES,
    "agent_select": DEFAULT_AGENT_SELECT,
    "upper_bracket": DEFAULT_UPPER_BRACKET,
    "map_veto": DEFAULT_MAP_VETO,
    "lineup_details": DEFAULT_LINEUP_DETAILS,
    "champion": DEFAULT_CHAMPION,
    "hud": DEFAULT_HUD,
}


def merged_slice(overlay: str, data: dict | None) -> dict:
    """A slice merged over that overlay's defaults, so an untouched tab still renders."""
    merged = _merge(DEFAULTS[overlay], data or {})
    if overlay == "lineup_details":
        merged["cfg"] = {**DEFAULT_LINEUP_DETAILS["cfg"], **(merged.get("cfg") or {})}
    elif overlay == "champion":
        merged["cfg"] = {**DEFAULT_CHAMPION["cfg"], **(merged.get("cfg") or {})}
    elif overlay == "hud":
        for k in ("left", "right", "center", "bottom", "colors"):
            merged[k] = {**DEFAULT_HUD[k], **(merged.get(k) or {})}
    return merged


def render_valorant_pack_overlay(overlay: str, session_id: str, data: dict, api_base_url: str) -> str:
    """Single entry point: pick the overlay by its ?overlay=<key> key."""
    fn = RENDERERS.get(overlay)
    if fn is None:
        raise ValueError(f"Unknown valorant-pack overlay '{overlay}'. Valid: {', '.join(OVERLAY_KEYS)}")
    return fn(session_id, data or {}, api_base_url)


def render_from_team_data(overlay: str | None, session_id: str, team_data: dict | None, api_base_url: str) -> str:
    """Route-friendly entry point: pass the raw ?overlay= value and the WHOLE team_data.

    - missing / empty overlay  -> "lineups"
    - unknown overlay          -> ValueError (so a stale key list can never silently show Lineups)
    - the slice is merged over its defaults, so an untouched tab still renders

    In your /overlay/{session_id} route, replace the whole key-list + render block with:
        html = render_from_team_data(request.query_params.get("overlay"), session_id, session.team_data, api_base_url)
    """
    key = overlay or "lineups"
    if key not in RENDERERS:
        raise ValueError(f"Unknown valorant-pack overlay '{key}'. Valid: {', '.join(OVERLAY_KEYS)}")
    return render_valorant_pack_overlay(key, session_id, merged_slice(key, (team_data or {}).get(key)), api_base_url)
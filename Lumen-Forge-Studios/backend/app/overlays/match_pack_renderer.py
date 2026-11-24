"""
JUxKRAFTON — Match Pack overlays (7 OBS browser sources, one session).

Each overlay is its own OBS browser source with its own websocket channel
(?overlay=<key>) and its own Start/Close, exactly like render_top_scoreboard()
and render_cs_round_overlay() in renderer.py.

Overlay keys (also the team_data namespace each control tab writes to):

    match_round   MATCH AND ROUND        bottom-left intro plate
    zone_timer    ZONE CLOSING TIMER     top bar, countdown + auto queue
    mvp           MVP STATS              full-canvas MVP card
    overall       OVERALL STANDINGS      left-side table + featured #1 row
    per_match     PER MATCH STANDING     "POINTS STANDINGS" two-column table
    wwcd          WWCD STATS             winner card + 4 player stat columns
    map_teams     MAP PLAYING TEAM       4x4 logo grid

Event model (same as the rest of Pulsecast):
  - session_init : full state on connect, no animation
  - data_update  : silent re-render (edits never animate)
  - show / hide  : animated in / out
  (zone_timer ignores show/hide: it animates itself from `run` / `queue`.)

Hook-up on the backend:

    html = render_match_pack_overlay(overlay_key, session_id, slice_data, api_base_url)

where slice_data is team_data[overlay_key] (the namespaced slice the control
tab writes), and the websocket for ?overlay=<key> sends that same slice as
`msg.data`.
"""

import json

BOLT_URL = "https://cdn.phototourl.com/member/2026-10-06-01f6f318-e5fe-4ba7-864d-ad656d94c4a4.png"

# Trophy icon shown in the WINS column header of the standings tables (Overall Standings).
TROPHY_URL = "https://cdn.phototourl.com/member/2026-10-10-16ba40b4-1611-4b5a-8125-e1ff001465a1.png"

# Chicken-dinner (WWCD) icon shown between TEAM and FIN. PTS. in the Per Match Standing rows.
CHICKEN_URL = "https://cdn.phototourl.com/member/2026-10-10-5311a913-1675-46ef-9bb2-589f6491734f.png"

# Navine Demo Semi Condensed is not a web font. Drop a hosted .woff2/.ttf URL
# here (or install the font on the OBS machine) and it is used automatically;
# until then Barlow Semi Condensed (Google Fonts) is the closest stand-in.
NAVINE_FONT_URL = None

# Winner Sans Bold is used only for the WWCD TEAM STATS heading. Same story: not a web font,
# so set a hosted .woff2/.ttf here (or install it on the OBS machine).
WINNER_FONT_URL = None
FONT_STACK = "'Navine Demo Semi Condensed','Navine Demo SemiCondensed','Navine Demo Condensed','Barlow Semi Condensed','Arial Narrow',sans-serif"

OVERLAY_KEYS = [
    "match_round", "zone_timer", "mvp", "overall", "per_match", "wwcd", "map_teams",
]


def _ws_url(session_id: str, base_url: str, overlay: str) -> str:
    ws = base_url.replace("http://", "ws://").replace("https://", "wss://")
    return f"{ws}/ws/{session_id}?overlay={overlay}"


# ---------------------------------------------------------------------------
# Shared page shell
# ---------------------------------------------------------------------------

_BASE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>__TITLE__</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>
__FONTFACE__
:root{--blue:#1E2F8B;--navy:#0B1946;--cream:#F1EEE3;--gold:#F4B51B;--gold-row:#D8A34A;--font:__FONT__;}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;background:transparent;overflow:hidden;font-family:var(--font)}
#root{position:absolute;left:0;top:0;width:1920px;height:1080px}
img{display:block}
.ph{display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.3);color:#cfd3e6;font-weight:700;letter-spacing:1px}
#expired{display:none;position:absolute;inset:0;align-items:center;justify-content:center;background:rgba(5,5,5,.92);color:#4FD1FF;font-size:22px;letter-spacing:2px;z-index:99}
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
let data=__DATA__;
var root=document.getElementById('root');
var setVis=function(v){root.classList.toggle('vis',v)};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function $(id){return document.getElementById(id)}
function imgOr(url,cls,ph){return url?'<img class="'+cls+'" src="'+esc(url)+'" alt="" onerror="this.onerror=null;this.outerHTML=\'<div class=\\x22'+cls+' ph\\x22>'+esc(ph||'')+'</div>\'">':'<div class="'+cls+' ph">'+esc(ph||'')+'</div>'}
// squeeze a text span horizontally if it is wider than maxW (keeps tall condensed look)
function fit(el,maxW,origin){if(!el)return;el.style.transform='';el.style.transformOrigin=origin||'left center';var w=el.scrollWidth;if(w>maxW)el.style.transform='scaleX('+(maxW/w)+')'}
__JS__
function connect(){
  var ws=new WebSocket(WS_URL);
  ws.onopen=function(){setInterval(function(){ws.readyState===1&&ws.send('ping')},30000)};
  ws.onmessage=function(e){
    var msg=JSON.parse(e.data);
    if(msg.event==='session_expired'){$('expired').style.display='flex';ws.close();return}
    if(msg.event==='session_init'){data=msg.data||{};render();setVis(!!data.visible);if(window.onInit)onInit();return}
    if(msg.event==='data_update'){data=msg.data||{};render();if(window.onUpdate)onUpdate();return}
    if(msg.event==='show'){data=msg.data||data;render();setVis(true);return}
    if(msg.event==='hide'){data=msg.data||data;setVis(false);return}
  };
  ws.onclose=function(){setTimeout(connect,3000)};
  ws.onerror=function(){ws.close()};
}
render();setVis(!!data.visible);if(window.onInit)onInit();connect();
if(document.fonts)document.fonts.ready.then(render);
</script>
</body>
</html>
"""


def _page(title, overlay, data, session_id, api_base_url, css, body, js):
    fontface = ""
    if NAVINE_FONT_URL:
        fontface = (
            "@font-face{font-family:'Navine Demo Semi Condensed';"
            f"src:url('{NAVINE_FONT_URL}');font-weight:100 900;}}"
            "@font-face{font-family:'Navine Demo SemiCondensed';"
            f"src:url('{NAVINE_FONT_URL}');font-weight:100 900;}}"
            "@font-face{font-family:'Navine Demo Condensed';"
            f"src:url('{NAVINE_FONT_URL}');font-weight:100 900;}}"
        )
    if WINNER_FONT_URL:
        fontface += (
            "@font-face{font-family:'Winner Sans Bold';"
            f"src:url('{WINNER_FONT_URL}');font-weight:100 900;}}"
            "@font-face{font-family:'Winner Sans';"
            f"src:url('{WINNER_FONT_URL}');font-weight:100 900;}}"
        )
    safe_json = json.dumps(data).replace("</", "<\\/")
    return (
        _BASE.replace("__TITLE__", title)
        .replace("__FONTFACE__", fontface)
        .replace("__FONT__", FONT_STACK)
        .replace("__CSS__", css)
        .replace("__BODY__", body)
        .replace("__JS__", js)
        .replace("__TROPHY_URL__", TROPHY_URL)
        .replace("__CHICKEN_URL__", CHICKEN_URL)
        .replace("__WS__", _ws_url(session_id, api_base_url, overlay))
        .replace("__DATA__", safe_json)
    )


def _merge(defaults: dict, data: dict) -> dict:
    out = {**defaults, **(data or {})}
    return out


# ---------------------------------------------------------------------------
# Shared table (OVERALL STANDINGS + PER MATCH STANDING)
# ---------------------------------------------------------------------------
# Table backgrounds (header + rows) are drawn at 75% opacity so the background
# asset shows through. The #1 gold row stays 100% opaque. Only the background
# colour is translucent: text, logos and icons stay fully opaque.
# Tune it with --tb-bg / --tb-gold in the :root line below.

_TABLE_CSS = r"""
:root{--tb-bg:rgba(11,25,70,.75);--tb-gold:#D8A34A}  /* 75% opacity navy rows/header; the #1 gold row stays 100% opaque */
.tb{position:absolute;width:var(--w)}
.tb-head,.tb-row{display:grid;grid-template-columns:var(--cols);align-items:center}
.tb-head{height:var(--hh);background:var(--tb-bg);color:var(--cream);font-weight:600;font-size:var(--hfs);letter-spacing:.5px;text-transform:uppercase;
  opacity:0;transform:translateX(-30px);transition:opacity .3s ease calc(var(--base) - .15s),transform .45s cubic-bezier(.22,1,.36,1) calc(var(--base) - .15s)}
.vis .tb-head{opacity:1;transform:none}
.tb-head .h-team{grid-column:2/4}
.tb-head span,.tb-row span{padding:0 6px;white-space:nowrap}
.tb-row{height:var(--rh);margin-top:4px;background:var(--tb-bg);color:#fff;font-size:var(--rfs);font-weight:600;letter-spacing:.5px;
  opacity:0;transform:translateX(-60px);clip-path:inset(0 100% 0 0);
  transition:opacity .25s ease calc((8 - var(--i))*22ms),transform .3s ease calc((8 - var(--i))*22ms),clip-path .3s ease calc((8 - var(--i))*22ms)}
.vis .tb-row{opacity:1;transform:none;clip-path:inset(0 0 0 0);
  transition:opacity .3s ease calc(var(--i)*60ms + var(--base)),transform .5s cubic-bezier(.22,1,.36,1) calc(var(--i)*60ms + var(--base)),clip-path .5s cubic-bezier(.22,1,.36,1) calc(var(--i)*60ms + var(--base))}
.tb-row.gold{background:var(--tb-gold);color:var(--navy)}
.tb-row .c-rank,.tb-head .h-rank,.tb-row .c-w,.tb-head .h-w{text-align:center}
.tb-row .c-w{color:var(--gold);font-weight:800}
.tb-row.gold .c-w{color:var(--navy)}
.tb-head .h-w{color:var(--gold);display:flex;align-items:center;justify-content:center;line-height:1;height:100%}
.tb-row .c-n,.tb-head .h-n{text-align:right;font-variant-numeric:tabular-nums}
.tb-row .c-n.t{font-weight:800}
.tb-row .c-team{overflow:hidden;text-overflow:ellipsis;text-transform:uppercase}
.tb-logo{width:var(--lg);height:var(--lg);object-fit:contain;margin:0 auto}
.tb-logo.ph{font-size:calc(var(--lg)*.33)}
/* chicken-dinner (WWCD) column, Per Match Standing only: no header text */
.tb-row .c-wwcd,.tb-head .h-wwcd{display:flex;align-items:center;justify-content:center;padding:0}
.tb-wwcd{height:calc(var(--rh)*.55);width:calc(var(--rh)*.55);object-fit:contain;margin:0 auto;filter:brightness(0) invert(1)}  /* white on dark rows */
.tb-row.gold .tb-wwcd{filter:brightness(0)}                                                                                    /* black on the #1 yellow row */
"""

_TABLE_JS = r"""
function teamRows(){
  var t=(data.teams||[]).map(function(x,i){return Object.assign({},x,{_i:i})});
  while(t.length<16)t.push({name:'',fin:'',pos:'',tot:'',_i:t.length,_blank:true});
  t=t.slice(0,16);
  if(data.auto_sort!==false){t.sort(function(a,b){if(a._blank!==b._blank)return a._blank?1:-1;return (Number(b.tot)||0)-(Number(a.tot)||0)||a._i-b._i})}
  return t;
}
var HAS_CHICKEN=false;   // switched on by the Per Match overlay only
var CHICKEN='__CHICKEN_URL__';
function rowHtml(t,rank,i){
  var gold=rank===1;
  var logo=t._blank?'':imgOr(t.logo_url,'tb-logo',(t.name||'?').slice(0,3).toUpperCase());
  var ck=HAS_CHICKEN?'<span class="c-wwcd">'+(t.chicken?'<img class="tb-wwcd" src="'+CHICKEN+'" alt="">':'')+'</span>':'';
  return '<div class="tb-row'+(gold?' gold':'')+'" style="--i:'+i+'">'+
    '<span class="c-rank">'+rank+'</span><span class="c-logo">'+logo+'</span><span class="c-team">'+esc(t.name)+'</span>'+ck+
    (data.show_wins?'<span class="c-w">'+esc(t.wins==null?'':t.wins)+'</span>':'')+
    '<span class="c-n">'+esc(t.fin)+'</span><span class="c-n">'+esc(t.pos)+'</span><span class="c-n t">'+esc(t.tot)+'</span></div>';
}
function tableHtml(rows,start){
  var h='<div class="tb-head"><span class="h-rank">RANK</span><span class="h-team">TEAM</span>'+(HAS_CHICKEN?'<span class="h-wwcd"></span>':'')+(data.show_wins?'<span class="h-w">'+TROPHY+'</span>':'')+'<span class="h-n">FIN. PTS.</span><span class="h-n">POS. PTS.</span><span class="h-n">TOT. PTS.</span></div>';
  for(var i=0;i<8;i++)h+=rowHtml(rows[start+i],start+i+1,i);
  return h;
}
var TROPHY='<img src="__TROPHY_URL__" alt="" style="height:26px;max-width:100%;width:auto;object-fit:contain;display:block;margin:0 auto">';
function renderTables(){
  ['tb-left','tb-right'].forEach(function(id){$(id).style.setProperty('--cols',data.show_wins?COLS_W:COLS_N)});
  var rows=teamRows();
  $('tb-left').innerHTML=tableHtml(rows,0);
  $('tb-right').innerHTML=tableHtml(rows,8);
  return rows;
}
"""

# ---------------------------------------------------------------------------
# 1. MATCH AND ROUND
# ---------------------------------------------------------------------------

DEFAULT_MATCH_ROUND = {
    "visible": False,
    "event_logo_url": None,
    "label": "GRAND FINALS",
    "title": "MATCH 1",
    "map_name": "ERANGEL",
}

_MR_CSS = r"""
/* Plate is 440 x 160, pinned to the bottom-left of the 1920x1080 canvas.
   --st / --sb : x of the slanted seam at the TOP / BOTTOM of the panels (follows the bolt's lean)
   --bx        : x of the bolt's centre line
   --bh / --bd : bolt height, and how far it is dropped below the plate to cancel the image's transparent padding
                 (raise --bd if the tip still floats above the bottom, lower it if it gets cut off)
   --tx        : left edge of the text column (blue panel, right of the bolt) - label, title and map all centre on it */
.mr{position:absolute;left:0;top:920px;width:440px;height:160px;--st:130px;--sb:106px;--bx:118px;--tx:146px;--bh:190px;--bd:26px}

/* panels are 120px tall, bolt (160px) sticks out 40px above them */
.mr-blue{position:absolute;left:0;top:40px;width:440px;height:120px;background:var(--blue);
  clip-path:polygon(calc(var(--st) - 3px) 0,100% 0,100% 100%,calc(var(--sb) - 3px) 100%);
  display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px 0 0 var(--tx);text-align:center;
  transform:translateX(70px);opacity:0;transition:transform .35s cubic-bezier(.55,0,.8,.3) .15s,opacity .25s ease .2s}
.mr-cream{position:absolute;left:0;top:40px;width:var(--st);height:120px;background:var(--cream);
  clip-path:polygon(0 0,100% 0,var(--sb) 100%,0 100%);
  display:flex;align-items:center;justify-content:center;padding-right:32px;
  transform:translateX(-100%);transition:transform .35s cubic-bezier(.55,0,.8,.3) .15s}
.mr-cream img,.mr-cream .ph{max-width:80px;max-height:80px;object-fit:contain}

.mr-title{font-size:64px;font-weight:700;line-height:.95;color:#fff;text-transform:uppercase;letter-spacing:1px;text-align:center;white-space:nowrap;
  opacity:0;transform:translateY(10px);transition:opacity .15s ease 0s,transform .15s ease 0s}
.mr-map{font-size:32px;font-weight:600;line-height:1;color:var(--gold);text-transform:uppercase;letter-spacing:2px;margin-top:2px;text-align:center;white-space:nowrap;
  opacity:0;transform:translateY(10px);transition:opacity .15s ease 0s,transform .15s ease 0s}

/* label row = same text column as title/map, so the gold box is centred over them */
.mr-labelrow{position:absolute;left:var(--tx);right:0;top:24px;height:30px;display:flex;justify-content:center;z-index:2}
.mr-label{height:30px;padding:0 16px;background:var(--gold);color:#000;font-size:22px;font-weight:700;letter-spacing:1px;text-transform:uppercase;display:flex;align-items:center;white-space:nowrap;
  opacity:0;transform:translateY(12px) scale(.85);transform-origin:center bottom;transition:opacity .15s ease .05s,transform .15s ease .05s}

.mr-bolt{position:absolute;left:var(--bx);bottom:calc(var(--bd) * -1);height:var(--bh);z-index:3;transform:translateX(-50%);clip-path:inset(0 0 100% 0);transition:clip-path .15s ease .1s}

.vis .mr-cream{transform:none;transition:transform .5s cubic-bezier(.22,1,.36,1) 0s}
.vis .mr-blue{transform:none;opacity:1;transition:transform .5s cubic-bezier(.22,1,.36,1) 0s,opacity .3s ease 0s}
.vis .mr-bolt{clip-path:inset(0 0 0 0);transition:clip-path .22s cubic-bezier(.7,0,.3,1) .38s}
.vis .mr-label{opacity:1;transform:none;transition:opacity .2s ease .6s,transform .35s cubic-bezier(.34,1.56,.64,1) .6s}
.vis .mr-title{opacity:1;transform:none;transition:opacity .3s ease .72s,transform .4s cubic-bezier(.22,1,.36,1) .72s}
.vis .mr-map{opacity:1;transform:none;transition:opacity .3s ease .86s,transform .4s cubic-bezier(.22,1,.36,1) .86s}
"""

_MR_BODY = f"""
<div class="mr">
  <div class="mr-blue"><div class="mr-title" id="mr-title"></div><div class="mr-map" id="mr-map"></div></div>
  <div class="mr-cream" id="mr-logo"></div>
  <div class="mr-labelrow"><div class="mr-label" id="mr-label"></div></div>
  <img class="mr-bolt" src="{BOLT_URL}" alt="">
</div>
"""

_MR_JS = r"""
function render(){
  $('mr-logo').innerHTML=imgOr(data.event_logo_url,'mr-logo-img','LOGO');
  $('mr-label').textContent=(data.label||'').toUpperCase();
  $('mr-title').textContent=(data.title||'').toUpperCase();
  $('mr-map').textContent=(data.map_name||'').toUpperCase();
  fit($('mr-title'),270,'center center');
  fit($('mr-map'),270,'center center');
  fit($('mr-label'),280,'center center');
}
"""


def render_match_round(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_MATCH_ROUND, data)
    return _page("Pulsecast — Match and Round", "match_round", d, session_id, api_base_url, _MR_CSS, _MR_BODY, _MR_JS)


# ---------------------------------------------------------------------------
# 2. ZONE CLOSING TIMER
# ---------------------------------------------------------------------------

DEFAULT_ZONE_TIMER = {
    "visible": False,
    "label": "ZONE CLOSING IN",
    "default_duration": 10,
    # {"id": "...", "at": epoch_ms, "duration": 10, "label": "..."}  -> start now
    "run": None,
    # [{"id": "...", "type": "timer"|"alarm", "duration": 10, "label": "",
    #   "fire_at": epoch_ms | None}]  -> overlay fires each at fire_at
    "queue": [],
}

_ZT_CSS = r"""
.zt{position:absolute;left:289px;top:81px;width:1378px;height:45px;overflow:hidden;
  transform:translateY(-170%);opacity:0;transition:transform .45s cubic-bezier(.55,0,.8,.3),opacity .3s ease .1s}
.zt.on{transform:none;opacity:1;transition:transform .55s cubic-bezier(.22,1,.36,1),opacity .2s ease}
.zt-layer{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:600;letter-spacing:6px;text-transform:uppercase;white-space:nowrap;font-variant-numeric:tabular-nums}
.zt-cream{background:var(--cream);color:var(--blue)}
.zt-blue{background:var(--blue);color:#fff;clip-path:inset(0 0 0 0)}
"""

_ZT_BODY = r"""
<div class="zt" id="zt">
  <div class="zt-layer zt-cream"><span id="zt-t2"></span></div>
  <div class="zt-layer zt-blue" id="zt-blue"><span id="zt-t1"></span></div>
</div>
"""

_ZT_JS = r"""
setVis=function(){};   // the timer animates itself; Start/Close is not used
var zt=$('zt'),ztBlue=$('zt-blue'),rafId=0,holdT=0,lastRun=null,sched={};
function pad(n){return String(Math.max(0,n)).padStart(2,'0')}
function setText(label,n){var t=(label||data.label||'ZONE CLOSING IN')+' '+pad(n);$('zt-t1').textContent=t;$('zt-t2').textContent=t}
function startRun(duration,label,elapsed){
  cancelAnimationFrame(rafId);clearTimeout(holdT);
  var total=Math.max(1,duration)*1000,t0=performance.now()-(elapsed||0);
  ztBlue.style.clipPath='inset(0 0 0 0)';setText(label,Math.ceil(total/1000));
  zt.classList.add('on');
  function tick(now){
    var rem=total-(now-t0);
    if(rem<=0){ztBlue.style.clipPath='inset(0 100% 0 0)';setText(label,0);holdT=setTimeout(function(){zt.classList.remove('on')},700);return}
    ztBlue.style.clipPath='inset(0 '+(100-rem/total*100)+'% 0 0)';
    setText(label,Math.ceil(rem/1000));
    rafId=requestAnimationFrame(tick);
  }
  rafId=requestAnimationFrame(tick);
}
function render(){setText(data.label,data.default_duration||10)}
function sync(){
  var r=data.run;
  if(r&&r.id&&r.id!==lastRun){
    lastRun=r.id;var el=Date.now()-(r.at||Date.now());
    if(el<(r.duration||10)*1000)startRun(r.duration||10,r.label,Math.max(0,el));
  }
  var live={};
  (data.queue||[]).forEach(function(q){
    if(!q.fire_at)return;
    live[q.id]=1;
    var cur=sched[q.id];
    if(cur&&cur.at===q.fire_at)return;
    if(cur)clearTimeout(cur.h);
    var dur=q.duration||10,dt=q.fire_at-Date.now();
    if(dt<-dur*1000){sched[q.id]={at:q.fire_at,h:0};return}
    sched[q.id]={at:q.fire_at,h:setTimeout(function(){startRun(dur,q.label,Math.max(0,Date.now()-q.fire_at))},Math.max(0,dt))};
  });
  Object.keys(sched).forEach(function(id){if(!live[id]){clearTimeout(sched[id].h);delete sched[id]}});
}
function onInit(){sync()}
function onUpdate(){sync()}
"""


def render_zone_timer(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_ZONE_TIMER, data)
    return _page("Pulsecast — Zone Closing Timer", "zone_timer", d, session_id, api_base_url, _ZT_CSS, _ZT_BODY, _ZT_JS)


# ---------------------------------------------------------------------------
# 3. MVP STATS
# ---------------------------------------------------------------------------

DEFAULT_MVP = {
    "visible": False,
    "title": "MVP",
    "match_text": "DAY 3 - MATCH 14",
    "player_name": "SOAXSMOKER46",
    "team_name": "SOA ESPORTS",
    "team_logo_url": None,
    "player_image_url": None,
    "finishes": 6,
    "damage": 842,
    "knockouts": 9,
    "headshots": 3,
    "survival": "27:43",
}

_MVP_CSS = r"""
.mv-panel{position:absolute;left:862px;top:0;width:586px;height:1080px;background:#FFCA72;clip-path:inset(100% 0 0 0);transition:clip-path .35s ease .3s}
.mv-player{position:absolute;left:862px;top:30px;width:586px;height:1050px;display:flex;align-items:flex-end;justify-content:center;opacity:0;transform:translateY(140px);transition:opacity .25s ease .05s,transform .3s ease .05s}
.mv-player img{max-height:1050px;max-width:720px;object-fit:contain;object-position:bottom center}
.mv-title{position:absolute;left:90px;top:13px;height:290px;overflow:hidden;font-size:330px;line-height:1;font-weight:800;color:var(--gold);text-transform:uppercase;letter-spacing:-2px;white-space:nowrap;
  clip-path:inset(0 100% 0 0);transition:clip-path .25s ease .1s}
.mv-title span{display:inline-block}
.mv-match{position:absolute;left:97px;top:304px;font-size:44px;font-weight:600;color:#fff;text-transform:uppercase;letter-spacing:2px;white-space:nowrap;opacity:0;transform:translateX(-40px);transition:opacity .15s ease,transform .15s ease}
.mv-logo{position:absolute;left:80px;top:430px;width:140px;height:92px;opacity:0;transform:scale(.7);transition:opacity .15s ease,transform .15s ease}
.mv-logo img,.mv-logo .ph{width:140px;height:92px;object-fit:contain}
.mv-name span{display:inline-block}
.mv-name{position:absolute;left:255px;top:420px;font-size:80px;font-weight:700;line-height:1;color:#fff;text-transform:uppercase;white-space:nowrap;opacity:0;transform:translateX(-50px);transition:opacity .15s ease,transform .15s ease}
.mv-team{position:absolute;left:258px;top:504px;font-size:40px;font-weight:600;line-height:1;color:#fff;text-transform:uppercase;letter-spacing:2px;white-space:nowrap;opacity:0;transform:translateX(-50px);transition:opacity .15s ease,transform .15s ease}
.vis .mv-panel{clip-path:inset(0 0 0 0);transition:clip-path .65s cubic-bezier(.77,0,.18,1) 0s}
.vis .mv-player{opacity:1;transform:none;transition:opacity .4s ease .5s,transform .8s cubic-bezier(.22,1,.36,1) .5s}
.vis .mv-title{clip-path:inset(0 0 0 0);transition:clip-path .6s cubic-bezier(.77,0,.18,1) .4s}
.vis .mv-match{opacity:1;transform:none;transition:opacity .35s ease .75s,transform .5s cubic-bezier(.22,1,.36,1) .75s}
.vis .mv-logo{opacity:1;transform:none;transition:opacity .35s ease .9s,transform .5s cubic-bezier(.34,1.56,.64,1) .9s}
.vis .mv-name{opacity:1;transform:none;transition:opacity .35s ease 1s,transform .5s cubic-bezier(.22,1,.36,1) 1s}
.vis .mv-team{opacity:1;transform:none;transition:opacity .35s ease 1.12s,transform .5s cubic-bezier(.22,1,.36,1) 1.12s}

/* stats panel measured from the reference frame (1920x1080): x 118-1802, y 720-937 */
.mv-stats{position:absolute;left:118px;top:720px;width:1684px;height:217px;display:flex;background:rgba(8,21,48,.6);
  clip-path:inset(0 100% 0 0);transition:clip-path .2s ease}
.mv-stat{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding-top:12px;
  opacity:0;transform:translateY(12px);transition:opacity .15s ease,transform .15s ease}
.mv-lab{display:inline-block;white-space:nowrap;font-size:28px;font-weight:500;letter-spacing:0;line-height:1;color:#F1FAFF;text-transform:uppercase}
.mv-val{display:inline-block;white-space:nowrap;font-size:112px;font-weight:700;line-height:1;color:#EFC37B;font-variant-numeric:tabular-nums}
/* thin, low-opacity column separators in the gaps between columns */
.mv-div{position:absolute;top:0;bottom:0;width:1px;background:#fff;opacity:.14;pointer-events:none}
.vis .mv-stats{clip-path:inset(0 0 0 0);transition:clip-path .6s cubic-bezier(.77,0,.18,1) .95s}
.vis .mv-stat{opacity:1;transform:none;transition:opacity .35s ease calc(1.2s + var(--i)*.08s),transform .5s cubic-bezier(.22,1,.36,1) calc(1.2s + var(--i)*.08s)}
"""

_MVP_BODY = r"""
<div class="mv-panel"></div>
<div class="mv-player" id="mv-player"></div>
<div class="mv-title"><span id="mv-title"></span></div>
<div class="mv-match" id="mv-match"></div>
<div class="mv-logo" id="mv-logo"></div>
<div class="mv-name"><span id="mv-name"></span></div>
<div class="mv-team" id="mv-team"></div>
<div class="mv-stats" id="mv-stats"></div>
"""

_MVP_JS = r"""
function render(){
  $('mv-player').innerHTML=data.player_image_url?'<img src="'+esc(data.player_image_url)+'" alt="">':'';
  $('mv-title').textContent=(data.title||'MVP').toUpperCase();
  $('mv-match').textContent=(data.match_text||'').toUpperCase();
  $('mv-logo').innerHTML=imgOr(data.team_logo_url,'mv-logo-img','LOGO');
  $('mv-name').textContent=(data.player_name||'').toUpperCase();
  $('mv-team').textContent=(data.team_name||'').toUpperCase();
  fit($('mv-title'),440);
  fit($('mv-name'),560);
  buildStats();
  var cells=$('mv-stats').querySelectorAll('.mv-stat');
  MV_STATS.forEach(function(m,i){
    var lab=cells[i].querySelector('.mv-lab'),val=cells[i].querySelector('.mv-val');
    lab.textContent=m[0];
    val.textContent=data[m[1]]==null?'':String(data[m[1]]);
    fit(lab,MV_W[i]*.86,'center center');fit(val,MV_W[i]*.86,'center center');
  });
}
var MV_W=[297, 317, 339, 359, 372];   // column widths in px (sum 1684), from the reference
var MV_STATS=[['FINISHES','finishes'],['DAMAGE','damage'],['KNOCKOUTS','knockouts'],['HEADSHOTS','headshots'],['SURV. TIME','survival']];
// build the five columns + 4 separators once; later renders only update text
function buildStats(){
  var st=$('mv-stats');if(st.children.length)return;
  var h='';
  MV_STATS.forEach(function(m,i){h+='<div class="mv-stat" style="--i:'+i+';flex:'+MV_W[i]+' 1 0"><span class="mv-lab"></span><span class="mv-val"></span></div>'});
  var acc=0;for(var k=0;k<4;k++){acc+=MV_W[k];h+='<div class="mv-div" style="left:'+(acc/1684*100).toFixed(2)+'%"></div>'}
  st.innerHTML=h;
}
"""


def render_mvp(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_MVP, data)
    return _page("Pulsecast — MVP Stats", "mvp", d, session_id, api_base_url, _MVP_CSS, _MVP_BODY, _MVP_JS)


# ---------------------------------------------------------------------------
# Default 16-team table data
# ---------------------------------------------------------------------------

def _t(name, fin, pos):
    return {"name": name, "logo_url": None, "fin": fin, "pos": pos, "tot": fin + pos}


DEFAULT_PER_MATCH_TEAMS = [
    _t("SOA", 7, 10), _t("IQOO RGE", 5, 6), _t("CK", 5, 4), _t("FS", 6, 3),
    _t("VXT", 3, 5), _t("GEN", 5, 2), _t("MDL", 7, 0), _t("HADS", 5, 1),
    _t("GODL", 4, 0), _t("BAE", 3, 0), _t("4ERX", 3, 0), _t("TRS", 1, 1),
    _t("IQOO OG", 2, 0), _t("THW", 2, 0), _t("IQOO SOUL", 1, 0), _t("RVLY", 0, 0),
]

DEFAULT_OVERALL_TEAMS = [
    {"name": "VXT", "logo_url": None, "wins": 3, "fin": 76, "pos": 55, "tot": 131},
    {"name": "IQOO RGE", "logo_url": None, "wins": 1, "fin": 67, "pos": 50, "tot": 117},
    {"name": "GODL", "logo_url": None, "wins": 1, "fin": 91, "pos": 24, "tot": 115},
] + [dict(_t(n, 0, 0), wins=0) for n in ["SOA", "CK", "FS", "GEN", "MDL", "HADS", "BAE", "4ERX",
                           "TRS", "IQOO OG", "THW", "IQOO SOUL", "RVLY"]]

# ---------------------------------------------------------------------------
# 4. OVERALL STANDINGS  (full-screen player profile -> squeeze -> standings)
# ---------------------------------------------------------------------------
# Timeline (show). S = profile hold, default 2.6 s (data["profile_hold"]).
#   0.00  profile card wipes in; rank, name, team, stat boxes, portrait stagger in
#   S     card squeezes (width/height/position, not a scale) into the #1 banner
#         rect while its portrait glides into portrait slot 1; text fades out
#   S+.50 OVERALL STANDINGS heading wipes in
#   S+.80 real banner takes over (rank wipe, portraits 2-4 / logo / label masks)
#   S+.95 table headers, then rows rise + fade, 50 ms stagger
#   S+1.6 #1 row highlight sweep
#   Easing: cubic-bezier(0.22, 1, 0.36, 1) for reveals, a symmetric expo for the squeeze.
#
# Optional data keys (all default from the #1 team / players[0], so nothing is required):
#   profile_hold   seconds the profile stays up before squeezing (default 2.6)
#   show_profile   false = skip the profile stage and play only the standings reveal
#   featured       {"player_name", "team_name", "team_logo_url", "player_image_url",
#                   "rank_text", "stats": [{"label": "KILLS", "value": 12}, ...]}
#
#   session_init : jumps straight to the final standings, no animation
#   data_update  : silent re-render (edits never animate)
#   show         : always replays from the start, even if already visible
#   hide         : quick fade-out

DEFAULT_OVERALL = {
    "visible": False,
    "title": "OVERALL STANDINGS",
    "day_text": "DAY 3",
    "match_text": "MATCH 14",
    "auto_sort": True,
    "show_wins": True,   # small trophy column = chicken dinners
    "show_profile": True,
    "profile_hold": 2.6,
    "featured": {},
    "players": [{"image_url": None} for _ in range(4)],
    "teams": DEFAULT_OVERALL_TEAMS,
}

_OV_CSS = _TABLE_CSS + r"""
:root{--ov-ease:cubic-bezier(0.22,1,0.36,1);--sq:2.6s}

/* ================= STAGE 1+2: full-screen player profile card ================= */
.pf{position:absolute;left:0;top:0;width:1920px;height:1080px;background:var(--navy);overflow:hidden;z-index:6;
  clip-path:inset(0 100% 0 0);opacity:0;transition:clip-path .2s ease,opacity .2s ease}
.pf-in{position:absolute;left:0;top:0;width:1920px;height:1080px}
.pf-rank{position:absolute;left:90px;top:40px;font-size:300px;font-weight:800;line-height:1;color:var(--gold);letter-spacing:-2px;
  opacity:0;transform:translateX(-60px);transition:opacity .15s ease,transform .15s ease}
.pf-name{position:absolute;left:94px;top:400px;font-size:130px;font-weight:800;line-height:1;color:#fff;text-transform:uppercase;white-space:nowrap;
  opacity:0;transform:translateX(-60px);transition:opacity .15s ease,transform .15s ease}
.pf-name span{display:inline-block}
.pf-team{position:absolute;left:94px;top:550px;height:110px;display:flex;align-items:center;gap:26px;
  opacity:0;transform:translateX(-60px);transition:opacity .15s ease,transform .15s ease}
.pf-team img,.pf-team .ph{width:110px;height:110px;object-fit:contain}
.pf-team .ph{font-size:26px}
.pf-team span{font-size:64px;font-weight:600;line-height:1;color:var(--cream);text-transform:uppercase;letter-spacing:2px;white-space:nowrap}
.pf-stats{position:absolute;left:90px;top:720px;width:900px;height:217px;display:flex;gap:12px}
.pf-stat{flex:1;min-width:0;background:rgba(255,255,255,.09);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
  opacity:0;transform:translateY(20px);transition:opacity .15s ease,transform .15s ease}
.pf-lab{font-size:26px;font-weight:500;line-height:1;color:#F1FAFF;text-transform:uppercase;white-space:nowrap;letter-spacing:1px}
.pf-val{font-size:104px;font-weight:700;line-height:1;color:#EFC37B;font-variant-numeric:tabular-nums;white-space:nowrap}
.pf-img{position:absolute;left:1060px;top:0;width:860px;height:1080px;background:#E9B84F;border-left:3px solid var(--navy);overflow:hidden;
  opacity:0;transform:translateX(70px);transition:opacity .15s ease,transform .15s ease}
.pf-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top}

.vis .pf{clip-path:inset(0 0 0 0);opacity:1;transition:clip-path .5s var(--ov-ease) 0s;
  animation:pfSqueeze .9s linear var(--sq) both}
.vis .pf-in{animation:pfOut .28s ease var(--sq) both}
.vis .pf-img{opacity:1;transform:none;transition:opacity .35s ease .12s,transform .6s var(--ov-ease) .12s;
  animation:pfImg .9s linear var(--sq) both}
.vis .pf-rank{opacity:1;transform:none;transition:opacity .3s ease .25s,transform .5s var(--ov-ease) .25s}
.vis .pf-name{opacity:1;transform:none;transition:opacity .3s ease .4s,transform .5s var(--ov-ease) .4s}
.vis .pf-team{opacity:1;transform:none;transition:opacity .3s ease .55s,transform .5s var(--ov-ease) .55s}
.vis .pf-stat{opacity:1;transform:none;transition:opacity .3s ease calc(.65s + var(--i)*.08s),transform .45s var(--ov-ease) calc(.65s + var(--i)*.08s)}

/* the card morphs by width/height/position (layout), so text never gets stretched */
@keyframes pfSqueeze{
  0%{left:0;top:0;width:1920px;height:1080px;background:var(--navy);opacity:1;animation-timing-function:cubic-bezier(.7,0,.2,1)}
  90%{left:40px;top:150px;width:1500px;height:150px;background:var(--gold-row);opacity:1;animation-timing-function:linear}
  100%{left:40px;top:150px;width:1500px;height:150px;background:var(--gold-row);opacity:0}
}
@keyframes pfImg{
  0%{left:1060px;top:0;width:860px;height:1080px;animation-timing-function:cubic-bezier(.7,0,.2,1)}
  90%,100%{left:220px;top:0;width:250px;height:150px}
}
@keyframes pfOut{0%{opacity:1}100%{opacity:0}}

/* profile stage switched off: standings reveal only */
#root.nopf .pf{display:none}
#root.skip .pf{display:none}

/* ================= STAGE 3: standings ================= */
.ov-title{position:absolute;left:40px;top:14px;font-size:118px;font-weight:800;line-height:1;color:var(--cream);text-transform:uppercase;letter-spacing:1px;white-space:nowrap;
  clip-path:inset(0 100% 0 0);opacity:0;transform:translateY(14px);
  transition:clip-path .2s ease,opacity .2s ease,transform .2s ease}
.ov-title span{display:inline-block}

/* day / match badge (the bolt image was removed from this overlay) */
.ov-badge{position:absolute;left:748px;top:36px;width:160px;height:68px;background:#F1C56A;color:#1A1A1A;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:30px;font-weight:700;line-height:1;letter-spacing:1px;text-transform:uppercase;z-index:3;
  opacity:0;transform:scale(.8);transition:opacity .15s ease .1s,transform .15s ease .1s}

.ov-feat{position:absolute;left:40px;top:150px;width:1500px;height:150px;display:flex;
  opacity:0;transition:opacity .2s ease}
.ov-rank{width:220px;height:150px;background:var(--gold-row);color:var(--navy);display:flex;align-items:center;justify-content:center;font-size:130px;font-weight:800;line-height:1;
  clip-path:inset(0 100% 0 0);transition:clip-path .2s ease}
.ov-pl{position:relative;width:250px;height:150px;background:#E9B84F;overflow:hidden;border-left:3px solid var(--navy);
  clip-path:inset(0 0 100% 0);transition:clip-path .2s ease}
.ov-pl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top}
.ov-pl.ph{background:#E9B84F;border-color:var(--navy);color:rgba(11,25,70,.35);font-size:56px}
.ov-logo{width:200px;height:150px;background:#E9B84F;border-left:3px solid var(--navy);display:flex;align-items:center;justify-content:center;
  clip-path:inset(0 0 100% 0);transition:clip-path .2s ease}
.ov-logo img,.ov-logo .ph{max-width:170px;max-height:120px;object-fit:contain}
.ov-vert{width:80px;height:150px;background:var(--cream);color:var(--navy);display:flex;align-items:center;justify-content:center;
  clip-path:inset(0 0 100% 0);transition:clip-path .2s ease}
.ov-vert span{writing-mode:vertical-rl;transform:rotate(180deg);font-size:64px;font-weight:800;line-height:1;text-transform:uppercase;letter-spacing:2px;white-space:nowrap}

.tb-head{opacity:0;transform:translateY(14px);transition:opacity .2s ease,transform .2s ease}
.tb-row{position:relative;overflow:hidden;opacity:0;transform:translateY(14px);clip-path:none;transition:opacity .2s ease,transform .2s ease}
.tb-row.gold::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.5) 50%,transparent 70%);
  transform:translateX(-100%);transition:none}

/* ---- IN (all delays are relative to the profile hold --sq) ---- */
.vis .ov-title{clip-path:inset(0 0 0 0);opacity:1;transform:none;
  transition:clip-path .4s var(--ov-ease) calc(var(--sq) + .5s),opacity .2s ease calc(var(--sq) + .5s),transform .4s var(--ov-ease) calc(var(--sq) + .5s)}
.vis .ov-badge{opacity:1;transform:none;transition:opacity .25s ease calc(var(--sq) + .95s),transform .4s cubic-bezier(.34,1.56,.64,1) calc(var(--sq) + .95s)}
.vis .ov-feat{opacity:1;transition:opacity .01s linear calc(var(--sq) + .8s)}
.vis .ov-rank{clip-path:inset(0 0 0 0);transition:clip-path .35s var(--ov-ease) calc(var(--sq) + .8s)}
.vis .ov-pl{clip-path:inset(0 0 0 0);transition:clip-path .3s var(--ov-ease) calc(var(--sq) + .86s + var(--i)*.1s)}
.vis .ov-pl.first{transition:none}          /* the squeezed card already delivered portrait 1 */
.ov-pl.first{clip-path:inset(0 0 0 0)}
.vis .ov-logo{clip-path:inset(0 0 0 0);transition:clip-path .3s var(--ov-ease) calc(var(--sq) + 1.2s)}
.vis .ov-vert{clip-path:inset(0 0 0 0);transition:clip-path .3s var(--ov-ease) calc(var(--sq) + 1.28s)}
.vis .tb-head{opacity:1;transform:none;
  transition:opacity .3s ease calc(var(--base) - .2s),transform .4s var(--ov-ease) calc(var(--base) - .2s)}
.vis .tb-row{opacity:1;transform:none;clip-path:none;
  transition:opacity .3s ease calc(var(--base) + var(--i)*50ms),transform .45s var(--ov-ease) calc(var(--base) + var(--i)*50ms)}
.vis .tb-row.gold::after{transform:translateX(100%);transition:transform .6s ease-in-out calc(var(--sq) + 1.6s)}

#tb-left{left:40px;top:320px;--w:730px;--cols:60px 56px 1fr 100px 100px 110px;--hh:50px;--rh:76px;--hfs:20px;--rfs:38px;--lg:50px;--base:calc(var(--sq) + 1.15s)}
#tb-right{left:810px;top:320px;--w:730px;--cols:60px 56px 1fr 100px 100px 110px;--hh:50px;--rh:76px;--hfs:20px;--rfs:38px;--lg:50px;--base:calc(var(--sq) + 1.2s)}

/* jump to the final state / reset cleanly */
#root.noanim,#root.noanim *,#root.noanim *::after{transition:none!important;animation:none!important}
"""

_OV_BODY = f"""
<div class="ov-title"><span id="ov-title"></span></div>
<div class="ov-badge" id="ov-badge"><span id="ov-day"></span><span id="ov-match"></span></div>
<div class="ov-feat" id="ov-feat"></div>
<div class="tb" id="tb-left"></div>
<div class="tb" id="tb-right"></div>
<div class="pf" id="pf"></div>
"""

_OV_JS = _TABLE_JS + r"""
var COLS_N='60px 56px 1fr 110px 110px 120px',COLS_W='60px 56px 1fr 64px 100px 100px 110px';
function renderProfile(first){
  var f=data.featured||{};
  var pl0=((data.players||[])[0]||{});
  var name=f.player_name||first.name||'';
  var team=f.team_name||first.name||'';
  var logo=f.team_logo_url||first.logo_url;
  var img=f.player_image_url||pl0.image_url;
  var stats=f.stats;
  if(!stats){
    stats=[{label:'FIN. PTS.',value:first.fin},{label:'POS. PTS.',value:first.pos},{label:'TOT. PTS.',value:first.tot}];
    if(data.show_wins)stats.unshift({label:'WINS',value:first.wins==null?0:first.wins});
  }
  stats=stats.slice(0,5);
  var h='<div class="pf-in">'+
    '<div class="pf-rank">'+esc(f.rank_text||'#1')+'</div>'+
    '<div class="pf-name"><span id="pf-name-t">'+esc(String(name).toUpperCase())+'</span></div>'+
    '<div class="pf-team">'+imgOr(logo,'pf-logo',String(team).slice(0,3).toUpperCase())+'<span>'+esc(String(team).toUpperCase())+'</span></div>'+
    '<div class="pf-stats">'+stats.map(function(s,i){
      return '<div class="pf-stat" style="--i:'+i+'"><span class="pf-lab">'+esc(String(s.label==null?'':s.label).toUpperCase())+'</span><span class="pf-val">'+esc(s.value==null?'':s.value)+'</span></div>';
    }).join('')+'</div></div>'+
    '<div class="pf-img">'+(img?'<img src="'+esc(img)+'" alt="">':'')+'</div>';
  $('pf').innerHTML=h;
  fit($('pf-name-t'),900);
}
function render(){
  var hold=data.profile_hold==null?2.6:Number(data.profile_hold);
  var noPf=data.show_profile===false;
  root.classList.toggle('nopf',noPf);
  root.style.setProperty('--sq',(noPf?-0.4:(isNaN(hold)?2.6:hold))+'s');
  $('ov-title').textContent=(data.title||'OVERALL STANDINGS').toUpperCase();
  $('ov-day').textContent=(data.day_text||'').toUpperCase();
  $('ov-match').textContent=(data.match_text||'').toUpperCase();
  var rows=renderTables();
  var first=rows[0]||{};
  var pl='';
  for(var i=0;i<4;i++){
    var p=(data.players||[])[i]||{};
    var cls='ov-pl'+(i===0?' first':'');
    pl+=p.image_url?'<div class="'+cls+'" style="--i:'+i+'"><img src="'+esc(p.image_url)+'" alt=""></div>':'<div class="'+cls+' ph" style="--i:'+i+'"></div>';
  }
  $('ov-feat').innerHTML='<div class="ov-rank">#1</div>'+pl+
    '<div class="ov-logo">'+imgOr(first.logo_url,'ov-logo-img',(first.name||'').slice(0,3).toUpperCase())+'</div>'+
    '<div class="ov-vert"><span>'+esc((first.name||'').toUpperCase())+'</span></div>';
  renderProfile(first);
  // title keeps its natural width; the day/match badge sits right after it
  var tw=$('ov-title').offsetWidth;
  $('ov-badge').style.left=(40+tw+28)+'px';
}
// show always replays from the start (also when already visible)
var _sv=setVis;
setVis=function(v){
  root.classList.remove('noanim');
  if(!v)root.classList.add('skip');
  if(v){
    root.classList.remove('skip');
    root.classList.add('noanim');root.classList.remove('vis');void root.offsetWidth;
    root.classList.remove('noanim');void root.offsetWidth;
  }
  _sv(v);
};
// session_init / first load: land on the final standings, profile stage skipped
function onInit(){
  if(!root.classList.contains('vis'))return;
  root.classList.add('skip');root.classList.add('noanim');void root.offsetWidth;
  requestAnimationFrame(function(){requestAnimationFrame(function(){root.classList.remove('noanim')})});
}
"""


def render_overall(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_OVERALL, data)
    return _page("Pulsecast — Overall Standings", "overall", d, session_id, api_base_url, _OV_CSS, _OV_BODY, _OV_JS)


# ---------------------------------------------------------------------------
# 5. PER MATCH STANDING ("POINTS STANDINGS")
# ---------------------------------------------------------------------------
# WWCD: the control panel stores `chicken: true` on one team. The renderer shows the
# chicken-dinner icon in a headerless column between TEAM and FIN. PTS. on that team's row
# (white icon on dark rows, black icon on the #1 gold row).

DEFAULT_PER_MATCH = {
    "visible": False,
    "title": "POINTS STANDINGS",
    "day_text": "DAY 3",
    "match_text": "MATCH 14",
    "event_text": "BATTLEGROUNDS MOBILE INDIA SERIES 2025 - GRAND FINALS",
    "auto_sort": True,
    "show_wins": False,
    "teams": DEFAULT_PER_MATCH_TEAMS,
}

_PM_CSS = _TABLE_CSS + r"""
:root{--pts-font:'Chakra Petch',var(--font);--pm-k:1.119}   /* --pts-font = heading only. --pm-k: whole overlay scaled so the two tables span ~1550px (was ~1385) */

/* everything lives in one stage that is scaled up uniformly, so proportions stay exactly as designed */
.pm-stage{position:absolute;left:0;top:0;width:1920px;height:1080px;transform:scale(var(--pm-k));transform-origin:0 0}

/* Timing measured from the reference video (30 fps):
   SHOW  0.00 title fades/slides in -> 0.20 headers -> 0.27 rows wipe in top to bottom, both tables together
         -> 0.50 day/match badge pops -> 1.60 event text fades in
   HIDE  0.00 rows wipe out right-to-left, rank 8 / 16 first, ~0.2 s total -> badge + title fade (~0.2 s)
         -> 0.45 table headers cut out last */
.pm-title{position:absolute;left:55px;top:50px;font-family:var(--pts-font);font-size:112px;font-weight:700;line-height:1;color:var(--cream);text-transform:uppercase;white-space:nowrap;
  opacity:0;transform:translateX(-40px);transition:opacity .2s ease .06s,transform .2s ease .06s}
.pm-title span{display:inline-block}
.pm-badge{position:absolute;left:1290px;top:68px;width:175px;height:75px;background:#F1C56A;color:#1A1A1A;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:32px;font-weight:700;line-height:1;letter-spacing:1px;text-transform:uppercase;z-index:3;
  opacity:0;transform:scale(.8);transition:opacity .12s ease .05s,transform .12s ease .05s}
.pm-event{position:absolute;left:50px;top:872px;font-size:32px;font-weight:600;letter-spacing:2px;color:var(--cream);text-transform:uppercase;white-space:nowrap;
  opacity:0;transform:translateX(-40px);transition:opacity .15s ease,transform .15s ease}
.vis .pm-title{opacity:1;transform:none;transition:opacity .27s ease-out 0s,transform .3s cubic-bezier(.22,1,.36,1) 0s}
.vis .pm-badge{opacity:1;transform:none;transition:opacity .2s ease .5s,transform .35s cubic-bezier(.34,1.56,.64,1) .5s}
.vis .pm-event{opacity:1;transform:none;transition:opacity .3s ease 1.6s,transform .45s cubic-bezier(.22,1,.36,1) 1.6s}

#tb-left{left:60px;top:228px;--w:670px;--cols:62px 56px 1fr 100px 100px 110px;--hh:42px;--rh:63px;--hfs:20px;--rfs:32px;--lg:42px}
#tb-right{left:775px;top:228px;--w:670px;--cols:62px 56px 1fr 100px 100px 110px;--hh:42px;--rh:63px;--hfs:20px;--rfs:32px;--lg:42px}

/* tables: left and right behave identically. Hidden state doubles as the HIDE transition:
   rows wipe right-to-left (clip) while sliding/fading, bottom row first, 14 ms apart; header cuts out last. */
#tb-left .tb-row,#tb-right .tb-row{opacity:0;transform:translateX(-60px);clip-path:inset(0 100% 0 0);
  transition:opacity .14s ease calc((7 - var(--i))*14ms),transform .14s ease calc((7 - var(--i))*14ms),clip-path .14s ease calc((7 - var(--i))*14ms)}
#tb-left .tb-head,#tb-right .tb-head{opacity:0;transform:none;transition:opacity .03s linear .45s}
/* SHOW: after the heading starts, headers fade in, then rows wipe in left-to-right (rank, logo, team, points
   come in with their row), top to bottom, 30 ms apart; left and right tables run at the same time */
.vis #tb-left .tb-row,.vis #tb-right .tb-row{opacity:1;transform:none;clip-path:inset(0 0 0 0);
  transition:opacity .16s ease-out calc(.27s + var(--i)*30ms),transform .2s cubic-bezier(.22,1,.36,1) calc(.27s + var(--i)*30ms),clip-path .2s cubic-bezier(.22,1,.36,1) calc(.27s + var(--i)*30ms)}
.vis #tb-left .tb-head,.vis #tb-right .tb-head{opacity:1;transform:none;transition:opacity .15s ease-out .2s}

/* every number (rank, FIN / POS / TOT) stays in the main Navine font; only the heading uses Chakra Petch */

/* used to jump straight to the final state (session_init) or to reset cleanly */
#root.noanim,#root.noanim *{transition:none!important}
"""

_PM_BODY = r"""
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&display=swap" rel="stylesheet">
<div class="pm-stage">
  <div class="pm-title"><span id="pm-title"></span></div>
  <div class="pm-badge" id="pm-badge"><span id="pm-day"></span><span id="pm-match"></span></div>
  <div class="tb" id="tb-left"></div>
  <div class="tb" id="tb-right"></div>
  <div class="pm-event" id="pm-event"></div>
</div>
"""

_PM_JS = _TABLE_JS + r"""
HAS_CHICKEN=true;   // Per Match shows the WWCD chicken column between TEAM and FIN. PTS.
var COLS_N='62px 56px 1fr 64px 100px 100px 110px',COLS_W='58px 52px 1fr 64px 60px 92px 92px 100px';
function render(){
  $('pm-title').textContent=(data.title||'POINTS STANDINGS').toUpperCase();
  $('pm-day').textContent=(data.day_text||'').toUpperCase();
  $('pm-match').textContent=(data.match_text||'').toUpperCase();
  $('pm-event').textContent=(data.event_text||'').toUpperCase();
  renderTables();
  var t=$('pm-title'),MAXW=1150;fit(t,MAXW);
  // the day/match badge follows the (possibly squeezed) title
  var w=Math.min(t.offsetWidth,MAXW);
  $('pm-badge').style.left=(55+w+28)+'px';
}
// show always replays the full reveal, even if already visible
var _sv=setVis;
setVis=function(v){
  root.classList.remove('noanim');
  if(v){root.classList.add('noanim');root.classList.remove('vis');void root.offsetWidth;root.classList.remove('noanim');void root.offsetWidth}
  _sv(v);
};
// session_init (and first page load) must not animate: land on the final state
function onInit(){
  if(!root.classList.contains('vis'))return;
  root.classList.add('noanim');void root.offsetWidth;
  requestAnimationFrame(function(){requestAnimationFrame(function(){root.classList.remove('noanim')})});
}
"""


def render_per_match(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_PER_MATCH, data)
    return _page("Pulsecast — Points Standings", "per_match", d, session_id, api_base_url, _PM_CSS, _PM_BODY, _PM_JS)


# ---------------------------------------------------------------------------
# 6. WWCD STATS
# ---------------------------------------------------------------------------

def _pl(name, fin, dmg, hs, surv):
    return {"name": name, "image_url": None, "finishes": fin, "damage": dmg, "headshots": hs, "survival": surv}


DEFAULT_WWCD = {
    "visible": False,
    "title": "WWCD TEAM STATS",
    "match_text": "DAY 3 - MATCH 13",
    "title_color": "#1A1A1A",
    "team": {"tag": "MTR", "logo_url": None, "flag_url": None},
    "players": [
        _pl("MTRXPINE", 1, 369, 0, "28:17"),
        _pl("MTRXREX", 3, 211, 1, "28:18"),
        _pl("MTRXITSUQ", 1, 98, 0, "26:22"),
        _pl("MTRXAIBOSAIKYO", 0, 203, 0, "26:00"),
    ],
}

_WW_CSS = r"""
.ww-title{position:absolute;left:295px;top:70px;width:1575px;display:flex;justify-content:flex-end; font-family: 'Chakra Petch', 'Winner Sans ExtraBold', 'Winner Sans Bold', 'WinnerSans-Bold', 'Winner Sans', sans-serif;font-size:150px; font-weight:700;line-height:1;text-transform:uppercase;white-space:nowrap;
  clip-path:inset(0 0 0 100%);transform:translateX(60px);transition:clip-path .2s ease,transform .2s ease}
.ww-title span{display:inline-block}
.ww-match{position:absolute;left:1525px;top:208px;width:300px;text-align:right;font-size:40px;font-weight:600;letter-spacing:2px;text-transform:uppercase;white-space:nowrap;opacity:0;transform:translateX(30px);transition:opacity .15s ease,transform .2s ease}
.ww-team{position:absolute;left:38px;top:372px;width:332px;height:336px;background:#E7EDF2;transform:translateX(-120%);transition:transform .3s cubic-bezier(.55,0,.8,.3) .4s}
.ww-team .logo{position:absolute;left:46px;top:40px;width:240px;height:200px;object-fit:contain}
.ww-team .logo.ph{color:#6b7280;background:transparent;border:1px dashed #9aa3af;font-size:28px}
.ww-strip{position:absolute;left:0;right:0;bottom:0;height:48px;background:#FFCA72;color:#1A1A1A;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:700;letter-spacing:2px;text-transform:uppercase}
.ww-col{position:absolute;top:560px;width:340px;height:500px}
.ww-cut{position:absolute;left:-12px;top:-340px;width:364px;height:380px;display:flex;align-items:flex-end;justify-content:center;clip-path:inset(0 100% 0 0);transition:clip-path .2s ease;will-change:clip-path}
.ww-cut img{max-width:364px;max-height:380px;object-fit:contain;object-position:bottom center}
.ww-bar{position:relative;height:52px;background:#FFCA72;color:#1A1A1A;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:700;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;clip-path:inset(0 100% 0 0);transition:clip-path .2s ease;will-change:clip-path}
.ww-bar span{display:inline-block}
.ww-body{height:448px;background:#292929;clip-path:inset(0 100% 0 0);transition:clip-path .2s ease;will-change:clip-path;display:flex;flex-direction:column}
.ww-row{flex:1;display:flex;align-items:center;justify-content:space-between;padding:0 26px;border-top:2px solid #454545;opacity:0;transition:opacity .1s ease}
.ww-row:first-child{border-top:none}
.ww-lab{font-size:27px;font-weight:600;letter-spacing:1px;color:#F2F2F2;text-transform:uppercase}
.ww-val{font-size:52px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}
.vis .ww-title{clip-path:inset(0 0 0 0);transform:none;transition:clip-path .6s cubic-bezier(.77,0,.18,1) .1s,transform .6s cubic-bezier(.22,1,.36,1) .1s}
.vis .ww-match{opacity:1;transform:none;transition:opacity .35s ease .5s,transform .5s cubic-bezier(.22,1,.36,1) .5s}
.vis .ww-team{transform:none;transition:transform .6s cubic-bezier(.22,1,.36,1) 0s}
.vis .ww-bar{clip-path:inset(0 0 0 0);transition:clip-path .3s cubic-bezier(.22,1,.36,1) calc(var(--i)*.18s + .12s)}
.vis .ww-body{clip-path:inset(0 0 0 0);transition:clip-path .3s cubic-bezier(.22,1,.36,1) calc(var(--i)*.18s + .2s)}
.vis .ww-row{opacity:1;transition:opacity .18s ease calc(var(--i)*.18s + .3s + var(--r)*.04s)}
.vis .ww-cut{clip-path:inset(0 0 0 0);transition:clip-path .3s cubic-bezier(.22,1,.36,1) calc(var(--i)*.18s)}
/* jump to the final state (session_init) or reset cleanly */
#root.noanim,#root.noanim *{transition:none!important}
"""

_WW_BODY = r"""
<div class="ww-title" id="ww-title-wrap"><span id="ww-title"></span></div>
<div class="ww-match" id="ww-match"></div>
<div class="ww-team" id="ww-team"></div>
<div id="ww-cols"></div>
"""

_WW_JS = r"""
function parseTime(s){var m=String(s).match(/^(\d+):(\d{2})$/);return m?(+m[1])*60+(+m[2]):null}
function fmtTime(sec){return Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')}
var wwSig='';
function render(){
  var c=data.title_color||'#1A1A1A';
  $('ww-title').textContent=(data.title||'').toUpperCase();
  $('ww-title-wrap').style.color=c;$('ww-match').style.color=c;
  $('ww-match').textContent=(data.match_text||'').toUpperCase();
  var tm=data.team||{};
  // rebuild the cards only when the lineup changed, so a font-ready re-render or an
  // identical data_update can never restart or flicker the reveal
  var sig=JSON.stringify([tm,data.players]);
  if(sig!==wwSig){
    wwSig=sig;
    $('ww-team').innerHTML=
      imgOr(tm.logo_url,'logo',(tm.tag||'').toUpperCase())+
      '<div class="ww-strip">'+esc((tm.tag||'').toUpperCase())+'</div>';
    var h='';
    for(var i=0;i<4;i++){
      var p=(data.players||[])[i]||{};
      var stats=[['FINISHES',p.finishes,'n'],['DAMAGE',p.damage,'n'],['HEADSHOTS',p.headshots,'n'],['SURVIVAL',p.survival,'t']];
      var rows=stats.map(function(s,r){
        var raw=s[1]==null?'':s[1];
        var tgt=s[2]==='t'?parseTime(raw):Number(raw);
        var attr=(tgt==null||isNaN(tgt))?'':' data-k="'+s[2]+'" data-t="'+tgt+'" data-i="'+i+'" data-r="'+r+'"';
        return '<div class="ww-row" style="--r:'+r+'"><span class="ww-lab">'+s[0]+'</span><span class="ww-val"'+attr+'>'+esc(raw)+'</span></div>';
      }).join('');
      h+='<div class="ww-col" style="left:'+(420+i*370)+'px;--i:'+i+'">'+
        '<div class="ww-cut">'+(p.image_url?'<img src="'+esc(p.image_url)+'" alt="">':'')+'</div>'+
        '<div class="ww-bar"><span>'+esc((p.name||'').toUpperCase())+'</span></div>'+
        '<div class="ww-body">'+rows+'</div></div>';
    }
    $('ww-cols').innerHTML=h;
  }
  fit($('ww-title'),1700,'right center');
  document.querySelectorAll('.ww-bar span').forEach(function(s){fit(s,310,'center center')});
}
// show always replays from the hidden state (also when already visible); a token cancels any running count-up
var _sv=setVis,cuTok=0;
function wwReset(){
  root.classList.add('noanim');root.classList.remove('vis');void root.offsetWidth;
  root.classList.remove('noanim');void root.offsetWidth;
}
setVis=function(v){
  root.classList.remove('noanim');
  if(v)wwReset();
  _sv(v);
  if(v)countUp();else cuTok++;
};
function setFinalValues(){
  document.querySelectorAll('.ww-val[data-t]').forEach(function(el){
    var t=parseFloat(el.dataset.t);el.textContent=el.dataset.k==='t'?fmtTime(t):String(t);
  });
}
// session_init (and first page load) must not animate: jump to the final state
function onInit(){
  if(!root.classList.contains('vis'))return;
  cuTok++;setFinalValues();
  root.classList.add('noanim');void root.offsetWidth;
  requestAnimationFrame(function(){requestAnimationFrame(function(){root.classList.remove('noanim')})});
}
// time-based (frame-rate independent) count-up, timed to land with each card's reveal
function countUp(){
  var tok=++cuTok;
  document.querySelectorAll('.ww-val[data-t]').forEach(function(el){
    var tgt=parseFloat(el.dataset.t),isT=el.dataset.k==='t',i=+el.dataset.i||0,r=+el.dataset.r||0;
    var delay=i*180+300+r*50,dur=550,t0=null;
    el.textContent=isT?'0:00':'0';
    function step(now){
      if(tok!==cuTok)return;
      if(t0===null)t0=now+delay;
      var p=Math.min(1,Math.max(0,(now-t0)/dur));
      var e=1-Math.pow(1-p,3),v=tgt*e;
      el.textContent=isT?fmtTime(v):String(Math.round(v));
      if(p<1)requestAnimationFrame(step);else el.textContent=isT?fmtTime(tgt):String(tgt);
    }
    requestAnimationFrame(step);
  });
}
"""


def render_wwcd(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_WWCD, data)
    return _page("Pulsecast — WWCD Stats", "wwcd", d, session_id, api_base_url, _WW_CSS, _WW_BODY, _WW_JS)


# ---------------------------------------------------------------------------
# 7. MAP PLAYING TEAM (4x4 logo grid)
# ---------------------------------------------------------------------------
# Per-card sequence (card index i = row*4 + col, so it cascades left->right,
# top->bottom, 65 ms apart):
#   1. gold box enters         300 ms   (left->right wipe + slight scale-up)
#   2. team name rises in      250 ms   (starts as the box lands)
#   3. gold cover slides DOWN  450 ms   (inside its own clipping layer, uncovering
#                                        the logo top -> bottom; strip stays put)
#   Final: cream logo area on top, gold name strip at the bottom (same layout
#   as before). Total per card ~1.02 s, whole grid ~2 s.

DEFAULT_MAP_TEAMS = {
    "visible": False,
    "teams": [{"name": "", "logo_url": None} for _ in range(16)],
}

_MT_CSS = r"""
:root{--mt-ease:cubic-bezier(0.22,1,0.36,1);--mt-stagger:65ms}
.mt-grid{position:absolute;left:60px;top:290px;width:700px;height:735px;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:12px}

/* card = the solid gold box. overflow:hidden keeps every layer inside it. */
.mt-card{position:relative;background:var(--gold);overflow:hidden;
  opacity:0;transform:scale(.92);clip-path:inset(0 100% 0 0);
  transition:opacity .25s ease,transform .25s ease,clip-path .25s ease}

/* clipping/masking layer: logo area + the gold cover that slides down inside it */
.mt-reveal{position:absolute;left:0;right:0;top:0;bottom:30px;overflow:hidden;background:var(--cream);display:flex;flex-direction:column}
.mt-logo{flex:1;display:flex;align-items:center;justify-content:center;padding:16px 16px 6px;min-height:0}
.mt-logo img,.mt-logo .ph{max-width:100%;max-height:100%;object-fit:contain}
.mt-logo .ph{width:84px;height:84px;background:rgba(11,25,70,.08);border:1px dashed rgba(11,25,70,.3);color:rgba(11,25,70,.5);font-size:20px}
.mt-cover{position:absolute;inset:0;background:var(--gold);z-index:2;transform:translateY(0);transition:transform .25s ease}

/* name strip: fixed at the bottom, never moves during the cover slide */
.mt-strip{position:absolute;left:0;right:0;bottom:0;height:30px;background:var(--gold);color:#111;z-index:3;overflow:hidden;
  display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;letter-spacing:1px;text-transform:uppercase;white-space:nowrap}
.mt-name{display:inline-block;opacity:0;transform:translateY(14px);transition:opacity .15s ease,transform .15s ease}

/* in: box -> name -> cover slides down */
.vis .mt-card{opacity:1;transform:none;clip-path:inset(0 0 0 0);
  transition:opacity .2s linear calc(var(--i)*var(--mt-stagger)),
             transform .3s var(--mt-ease) calc(var(--i)*var(--mt-stagger)),
             clip-path .3s var(--mt-ease) calc(var(--i)*var(--mt-stagger))}
.vis .mt-name{opacity:1;transform:none;
  transition:opacity .25s ease calc(var(--i)*var(--mt-stagger) + 300ms),
             transform .25s var(--mt-ease) calc(var(--i)*var(--mt-stagger) + 300ms)}
.vis .mt-cover{transform:translateY(101%);
  transition:transform .45s var(--mt-ease) calc(var(--i)*var(--mt-stagger) + 570ms)}

/* used to jump straight to the final state (session_init) or to reset cleanly */
#root.noanim,#root.noanim *{transition:none!important}
"""

_MT_BODY = r"""
<div class="mt-grid" id="mt-grid"></div>
"""

_MT_JS = r"""
var mtSig='';
function render(){
  var t=(data.teams||[]).slice(0,16);while(t.length<16)t.push({});
  // only rebuild the cards when the lineup actually changed, so a font-ready
  // re-render or an identical data_update can never restart or flicker the animation
  var sig=JSON.stringify(t.map(function(x){return[x.name||'',x.logo_url||'']}));
  if(sig===mtSig)return;
  mtSig=sig;
  $('mt-grid').innerHTML=t.map(function(x,i){
    return '<div class="mt-card" style="--i:'+i+'">'+
      '<div class="mt-reveal">'+
        '<div class="mt-logo">'+(x.logo_url?'<img src="'+esc(x.logo_url)+'" alt="">':'<div class="ph">'+(i+1)+'</div>')+'</div>'+
        '<div class="mt-cover"></div>'+
      '</div>'+
      '<div class="mt-strip"><span class="mt-name">'+esc(x.name||'')+'</span></div></div>';
  }).join('');
}
// show always restarts from the solid-gold-box state, so a repeated show
// replays cleanly instead of overlapping a running animation
var _sv=setVis;
function mtReset(){
  root.classList.add('noanim');root.classList.remove('vis');void root.offsetWidth;
  root.classList.remove('noanim');void root.offsetWidth;
}
setVis=function(v){
  root.classList.remove('noanim');
  if(v)mtReset();
  _sv(v);
};
// session_init (and first page load) must not animate: jump to the final state
function onInit(){
  if(!root.classList.contains('vis'))return;
  root.classList.add('noanim');void root.offsetWidth;
  requestAnimationFrame(function(){requestAnimationFrame(function(){root.classList.remove('noanim')})});
}
"""


def render_map_teams(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_MAP_TEAMS, data)
    return _page("Pulsecast — Map Playing Team", "map_teams", d, session_id, api_base_url, _MT_CSS, _MT_BODY, _MT_JS)


# ---------------------------------------------------------------------------
# Dispatcher
# ---------------------------------------------------------------------------

RENDERERS = {
    "match_round": render_match_round,
    "zone_timer": render_zone_timer,
    "mvp": render_mvp,
    "overall": render_overall,
    "per_match": render_per_match,
    "wwcd": render_wwcd,
    "map_teams": render_map_teams,
}

DEFAULTS = {
    "match_round": DEFAULT_MATCH_ROUND,
    "zone_timer": DEFAULT_ZONE_TIMER,
    "mvp": DEFAULT_MVP,
    "overall": DEFAULT_OVERALL,
    "per_match": DEFAULT_PER_MATCH,
    "wwcd": DEFAULT_WWCD,
    "map_teams": DEFAULT_MAP_TEAMS,
}


def merged_slice(overlay: str, data: dict | None) -> dict:
    """A slice merged over that overlay's defaults, so an untouched tab still renders."""
    return _merge(DEFAULTS[overlay], data or {})


def render_match_pack_overlay(overlay: str, session_id: str, data: dict, api_base_url: str) -> str:
    """Single entry point: pick the overlay by its ?overlay=<key> key."""
    fn = RENDERERS.get(overlay)
    if fn is None:
        raise ValueError(f"Unknown match-pack overlay '{overlay}'. Valid: {', '.join(OVERLAY_KEYS)}")
    return fn(session_id, data or {}, api_base_url)
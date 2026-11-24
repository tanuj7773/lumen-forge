"""
JUxKRAFTON Match Pack — teal-theme overlays, batch 1.

    lineup           STARTING TEAM LINEUP   1725x145 strip, 5 portrait boxes + names
    next_matches     UPCOMING MATCHES       1725x145 strip, two matchups + centre title
    agent_selection  AGENT SELECTION        1920x300 strip, 5 + map + 5 cards, glow blink

Registers itself into match_pack_renderer.RENDERERS / DEFAULTS / OVERLAY_KEYS on import,
so ?overlay=lineup | next_matches | agent_selection work through
render_match_pack_overlay() with no other backend change.

Same event model as the other overlays:
  session_init -> full state, no animation | data_update -> silent re-render
  show / hide  -> animated in / out        | show always replays from the start
"""

from urllib.parse import quote

try:
    from .match_pack_renderer import _page, _merge, RENDERERS, DEFAULTS, OVERLAY_KEYS
except ImportError:  # flat (non-package) layout
    from match_pack_renderer import _page, _merge, RENDERERS, DEFAULTS, OVERLAY_KEYS

# ---------------------------------------------------------------------------
# Shared teal theme
# ---------------------------------------------------------------------------

_FONTS = (
    '<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700'
    '&family=Montserrat:wght@500;600;700&display=swap" rel="stylesheet">'
)

# Tiling angular texture (teal-on-teal). Drawn at ~10% opacity by .tl-panel::before.
_TEX_SVG = (
    "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64' "
    "fill='none' stroke='#16B6BC' stroke-width='1'>"
    "<path d='M0 32L32 0L64 32L32 64Z'/><path d='M16 32L32 16L48 32L32 48Z'/>"
    "<path d='M0 0L16 16M64 0L48 16M0 64L16 48M64 64L48 48'/>"
    "<path d='M32 0V16M32 64V48M0 32H16M64 32H48'/></svg>"
)
_TEX_URI = "data:image/svg+xml," + quote(_TEX_SVG)

_TEAL_CSS = r"""
:root{--tl-bg:#123C3E;--tl-line:#228387;--tl-cyan:#16B6BC;--tl-dark:#0D3032;--tl-mid:#1B5153;
  --tl-head:'Chakra Petch','Barlow Semi Condensed',sans-serif;--tl-body:'Montserrat','Arial',sans-serif}
.tl-panel{position:absolute;background:var(--tl-bg);overflow:hidden}
.tl-panel::before{content:"";position:absolute;inset:0;background-image:url("__TEX__");background-size:64px 64px;opacity:.1;pointer-events:none}
.tl-emb{display:flex;align-items:center;justify-content:center;width:100%;height:100%}
#root.noanim,#root.noanim *{transition:none!important}
""".replace("__TEX__", _TEX_URI)

_TEAL_JS = r"""
var EMBLEM='<div class="tl-emb"><svg viewBox="0 0 64 64" width="52" height="52" fill="none" stroke="#16B6BC" stroke-width="1.2" opacity=".25"><path d="M32 4L60 32L32 60L4 32Z"/><path d="M32 18L46 32L32 46L18 32Z"/></svg></div>';
// show always replays from the start; session_init / first load jumps to the final state
var _sv=setVis;
function tlReset(){root.classList.add('noanim');root.classList.remove('vis');void root.offsetWidth;root.classList.remove('noanim');void root.offsetWidth}
setVis=function(v){root.classList.remove('noanim');if(v)tlReset();_sv(v)};
function onInit(){
  if(!root.classList.contains('vis'))return;
  root.classList.add('noanim');void root.offsetWidth;
  requestAnimationFrame(function(){requestAnimationFrame(function(){root.classList.remove('noanim')})});
}
"""

# ---------------------------------------------------------------------------
# 8. STARTING TEAM LINEUP  (X 100-1825, Y 860-1005)
# ---------------------------------------------------------------------------

DEFAULT_LINEUP = {
    "visible": False,
    "title_1": "STARTING TEAM",
    "title_2": "LINEUP",
    "players": [{"name": f"PLAYER {i + 1}", "image_url": None} for i in range(5)],
}

_LU_CSS = _TEAL_CSS + r"""
.lu{left:100px;top:860px;width:1725px;height:145px;opacity:0;transform:translateY(12px);transition:opacity .25s ease,transform .25s ease}
.vis .lu{opacity:1;transform:none;transition:opacity .4s ease,transform .4s cubic-bezier(.22,1,.36,1)}
.lu-head{position:absolute;left:30px;top:0;width:300px;height:145px;display:flex;flex-direction:column;justify-content:center;
  font-family:var(--tl-head);font-weight:700;color:#fff;text-transform:uppercase;white-space:nowrap;line-height:.94}
#lu-h1{font-size:33px}#lu-h2{font-size:38px}
.lu-slots{position:absolute;left:350px;right:30px;top:0;height:145px;display:grid;grid-template-columns:repeat(5,1fr);align-items:center}
.lu-slot{display:flex;align-items:center;gap:14px;min-width:0;opacity:0;transform:translateX(-16px);transition:opacity .2s ease,transform .2s ease}
.vis .lu-slot{opacity:1;transform:none;transition:opacity .35s ease calc(.15s + var(--i)*70ms),transform .45s cubic-bezier(.22,1,.36,1) calc(.15s + var(--i)*70ms)}
.lu-box{width:90px;height:96px;flex:none;border:1px solid var(--tl-line);box-sizing:border-box;overflow:hidden;background:rgba(13,48,50,.45)}
.lu-box img{width:100%;height:100%;object-fit:cover;display:block}
.lu-name{min-width:0;font-family:var(--tl-body);font-weight:500;font-size:21px;color:#fff;text-transform:uppercase;letter-spacing:.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
"""

_LU_BODY = _FONTS + r"""
<div class="tl-panel lu">
  <div class="lu-head"><span id="lu-h1"></span><span id="lu-h2"></span></div>
  <div class="lu-slots" id="lu-slots"></div>
</div>
"""

_LU_JS = _TEAL_JS + r"""
var luSig='';
function render(){
  $('lu-h1').textContent=(data.title_1||'STARTING TEAM').toUpperCase();
  $('lu-h2').textContent=(data.title_2||'LINEUP').toUpperCase();
  var p=(data.players||[]).slice(0,5);while(p.length<5)p.push({});
  // rebuild only when a name / image changed, so identical updates never flicker
  var sig=JSON.stringify(p.map(function(x){return[x.name||'',x.image_url||'']}));
  if(sig===luSig)return;luSig=sig;
  $('lu-slots').innerHTML=p.map(function(x,i){
    return '<div class="lu-slot" style="--i:'+i+'"><div class="lu-box">'+(x.image_url?'<img src="'+esc(x.image_url)+'" alt="">':EMBLEM)+'</div>'+
      '<div class="lu-name">'+esc((x.name||'').toUpperCase())+'</div></div>';
  }).join('');
}
"""


def render_lineup(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_LINEUP, data)
    return _page("Pulsecast — Starting Team Lineup", "lineup", d, session_id, api_base_url, _LU_CSS, _LU_BODY, _LU_JS)


# ---------------------------------------------------------------------------
# 9. UPCOMING MATCHES  (X 100-1825, Y 860-1005)
# ---------------------------------------------------------------------------

DEFAULT_NEXT_MATCHES = {
    "visible": False,
    "title_1": "UPCOMING",
    "title_2": "MATCHES",
    "games": [
        {"label": "GAME 1", "team_a": {"name": "NSE", "logo_url": None}, "team_b": {"name": "GODL", "logo_url": None}},
        {"label": "GAME 2", "team_a": {"name": "NSE", "logo_url": None}, "team_b": {"name": "GODL", "logo_url": None}},
    ],
}

_NM_CSS = _TEAL_CSS + r"""
.nm{left:100px;top:860px;width:1725px;height:145px;opacity:0;transition:opacity .25s ease}
.vis .nm{opacity:1;transition:opacity .35s ease}
.nm-side{position:absolute;top:0;width:710px;height:145px;display:flex;align-items:center;justify-content:center;gap:14px;opacity:0;transition:opacity .2s ease,transform .2s ease}
.nm-side.l{left:0;transform:translateX(-40px)}.nm-side.r{right:0;transform:translateX(40px)}
.vis .nm-side{opacity:1;transform:none;transition:opacity .4s ease .1s,transform .45s cubic-bezier(.22,1,.36,1) .1s}
.nm-name{width:190px;flex:none;overflow:hidden;font-family:var(--tl-body);font-weight:700;font-size:29px;color:#fff;text-transform:uppercase;white-space:nowrap}
.nm-name.a{text-align:right}.nm-name.b{text-align:left}
.nm-name span{display:inline-block}
.nm-logo{width:54px;height:52px;flex:none;box-sizing:border-box;border:1px solid var(--tl-line);background:linear-gradient(180deg,var(--tl-dark),var(--tl-mid));display:flex;align-items:center;justify-content:center}
.nm-logo img{max-width:46px;max-height:44px;object-fit:contain}
.nm-vscol{position:relative;width:84px;height:145px;flex:none;display:flex;align-items:center;justify-content:center}
.nm-gl{position:absolute;top:20px;left:0;right:0;text-align:center;font-family:var(--tl-head);font-weight:700;font-size:19px;letter-spacing:1px;color:#fff;text-transform:uppercase;white-space:nowrap}
.nm-vs{position:relative;width:52px;height:30px;display:flex;align-items:center;justify-content:center;font-family:var(--tl-head);font-weight:700;font-size:13px;color:#fff}
.nm-vs i{position:absolute;width:8px;height:8px;border:0 solid #fff}
.nm-vs i:nth-child(1){top:0;left:0;border-top-width:1px;border-left-width:1px}
.nm-vs i:nth-child(2){top:0;right:0;border-top-width:1px;border-right-width:1px}
.nm-vs i:nth-child(3){bottom:0;left:0;border-bottom-width:1px;border-left-width:1px}
.nm-vs i:nth-child(4){bottom:0;right:0;border-bottom-width:1px;border-right-width:1px}
.nm-title{position:absolute;left:710px;top:0;width:305px;height:145px;display:flex;flex-direction:column;align-items:center;justify-content:center;
  font-family:var(--tl-head);font-weight:700;text-transform:uppercase;line-height:.95;text-align:center;opacity:0;transition:opacity .15s ease}
.vis .nm-title{opacity:1;transition:opacity .4s ease .2s}
#nm-t1{font-size:23px;color:#fff}#nm-t2{font-size:44px;color:var(--tl-cyan)}
"""

_NM_BODY = _FONTS + r"""
<div class="tl-panel nm">
  <div id="nm-wrap"></div>
  <div class="nm-title"><span id="nm-t1"></span><span id="nm-t2"></span></div>
</div>
"""

_NM_JS = _TEAL_JS + r"""
var nmSig='';
function nmLogo(t){var u=(t||{}).logo_url;return '<div class="nm-logo">'+(u?'<img src="'+esc(u)+'" alt="">':'')+'</div>'}
function nmName(t,c){return '<div class="nm-name '+c+'"><span>'+esc(((t||{}).name||'').toUpperCase())+'</span></div>'}
function nmSide(g,cls){
  g=g||{};
  return '<div class="nm-side '+cls+'">'+nmName(g.team_a,'a')+nmLogo(g.team_a)+
    '<div class="nm-vscol"><div class="nm-gl">'+esc((g.label||'').toUpperCase())+'</div><div class="nm-vs"><i></i><i></i><i></i><i></i><span>VS</span></div></div>'+
    nmLogo(g.team_b)+nmName(g.team_b,'b')+'</div>';
}
function render(){
  $('nm-t1').textContent=(data.title_1||'UPCOMING').toUpperCase();
  $('nm-t2').textContent=(data.title_2||'MATCHES').toUpperCase();
  var g=data.games||[];
  var sig=JSON.stringify(g);
  if(sig!==nmSig){nmSig=sig;$('nm-wrap').innerHTML=nmSide(g[0],'l')+nmSide(g[1],'r')}
  // long names are squeezed to their 190px column instead of colliding with the logos / title
  document.querySelectorAll('.nm-name span').forEach(function(s){fit(s,190,s.parentNode.classList.contains('a')?'right center':'left center')});
}
"""


def render_next_matches(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_NEXT_MATCHES, data)
    return _page("Pulsecast — Upcoming Matches", "next_matches", d, session_id, api_base_url, _NM_CSS, _NM_BODY, _NM_JS)


# ---------------------------------------------------------------------------
# 10. AGENT SELECTION  (1920 x 300 strip, Y 760-1060)
# ---------------------------------------------------------------------------
# 11 cards: 5 left agents | map | 5 right agents. Header: team / event / team.
#
# Light-blink (priority feature). Only cards with  glow:true  animate; by default
# just left card #1, so the effect can be judged on its own. Tunables live in
# data["glow"] (all ms except intensity):
#   intensity  0-1.5  brightness of edge + sweep       (default 1)
#   fade_in    300    edge fades up
#   peak       200    edge held at full brightness
#   fade_out   450    edge fades back to the normal border
#   pause      2000   rest between blinks
#   sweep      950    duration of the light band travelling down the artwork
# Keyframes are generated from these and only re-written when a value changes,
# so live data updates never restart the loop.

def _card(agent="", glow=False):
    return {"agent": agent, "player": "", "image_url": None, "glow": glow}


DEFAULT_AGENT_SELECTION = {
    "visible": False,
    "event_logo_url": None,
    "event_text": "VALORANT CHAMPIONS",
    "left": {"team_name": "100T", "logo_url": None, "side": "DEF", "score": 0},
    "right": {"team_name": "NRG", "logo_url": None, "side": "ATK", "score": 0},
    "map": {"name": "HAVEN", "image_url": None, "glow": False},
    "left_cards": [_card("OMEN", True), _card("CYPHER"), _card("NEON"), _card("PHOENIX"), _card("CHAMBER")],
    "right_cards": [_card("SOVA"), _card(), _card(), _card(), _card()],
    "glow": {"intensity": 1, "fade_in": 300, "peak": 200, "fade_out": 450, "pause": 2000, "sweep": 950},
}

_AG_CSS = _TEAL_CSS + r"""
.ag{left:0;top:760px;width:1920px;height:300px;opacity:0;transform:translateY(10px);transition:opacity .25s ease,transform .25s ease}
.vis .ag{opacity:1;transform:none;transition:opacity .45s ease,transform .45s cubic-bezier(.22,1,.36,1)}
.ag-hd{position:absolute;left:0;right:0;top:0;height:75px}
.ag-team{position:absolute;top:0;height:75px;display:flex;align-items:center;gap:12px;font-family:var(--tl-head);color:#fff}
.ag-team.l{left:19px}.ag-team.r{right:19px}
.ag-tlogo{width:50px;height:50px;object-fit:contain}
.ag-tname{font-size:40px;font-weight:700;line-height:1;text-transform:uppercase;white-space:nowrap;max-width:300px;overflow:hidden;text-overflow:ellipsis}
.ag-dots{display:flex;gap:5px}
.ag-dots i{width:9px;height:9px;border-radius:50%;border:1px solid var(--tl-line);box-sizing:border-box}
.ag-dots i.on{background:var(--tl-cyan);border-color:var(--tl-cyan)}
.ag-side{font-size:15px;font-weight:700;letter-spacing:2px;color:var(--tl-cyan)}
.ag-ev{position:absolute;left:50%;top:0;height:75px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;font-family:var(--tl-head);font-weight:700;font-size:20px;letter-spacing:2px;color:#fff;text-transform:uppercase;white-space:nowrap}
.ag-ev img{height:54px;max-width:140px;object-fit:contain}

.ag-row{position:absolute;left:19px;top:75px;height:222px;display:flex;gap:10px}
.ag-card{position:relative;width:162px;height:222px;flex:none;box-sizing:border-box;overflow:hidden;background:var(--tl-dark);border:1px solid var(--tl-line);
  opacity:0;transform:translateY(10px);transition:opacity .2s ease,transform .2s ease}
.vis .ag-card{opacity:1;transform:none;transition:opacity .35s ease calc(.15s + var(--i)*45ms),transform .45s cubic-bezier(.22,1,.36,1) calc(.15s + var(--i)*45ms)}
.ag-card.map{border-color:#2aa6ab}
.ag-art{position:absolute;inset:0}
.ag-art img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block;animation:agFade .4s ease both}
@keyframes agFade{from{opacity:0}to{opacity:1}}
.ag-lab{position:absolute;left:0;right:0;bottom:0;padding:28px 6px 10px;text-align:center;background:linear-gradient(to top,rgba(8,28,30,.92) 25%,rgba(8,28,30,0))}
.ag-an{font-family:var(--tl-head);font-weight:700;font-size:16px;letter-spacing:1px;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ag-pn{font-family:var(--tl-body);font-weight:600;font-size:11px;color:var(--tl-cyan);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:13px}
.ag-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--tl-line);opacity:.5}
.ag-card.on .ag-bar{background:var(--tl-cyan);opacity:1}

/* light blink: edge highlight + a band of light travelling down the artwork */
.ag-edge{position:absolute;inset:0;border:1px solid var(--tl-cyan);box-shadow:inset 0 0 12px rgba(22,182,188,.55),0 0 8px rgba(22,182,188,.4);opacity:0;pointer-events:none}
.ag-sweep{position:absolute;left:0;right:0;top:0;height:45%;opacity:0;pointer-events:none;mix-blend-mode:screen;
  background:linear-gradient(to bottom,rgba(22,182,188,0),rgba(22,182,188,.22),rgba(22,182,188,0))}
.vis .ag-card.glow .ag-edge{animation:glEdge var(--gl-total,3000ms) ease-in-out infinite}
.vis .ag-card.glow .ag-sweep{animation:glSweep var(--gl-total,3000ms) linear infinite}
/* one-off flash when an agent / map is picked or changed */
@keyframes agPick{0%{opacity:0}30%{opacity:1}100%{opacity:0}}
.vis .ag-card.pick .ag-edge{animation:agPick .9s ease-out 1!important}
"""

_AG_BODY = _FONTS + r"""
<div class="tl-panel ag">
  <div class="ag-hd" id="ag-hd"></div>
  <div class="ag-row" id="ag-row"></div>
</div>
"""

_AG_JS = _TEAL_JS + r"""
var agBuilt=false,hdSig='',glSig='';
function buildAg(){
  if(agBuilt)return;agBuilt=true;
  var h='';
  for(var i=0;i<11;i++){
    h+='<div class="ag-card'+(i===5?' map':'')+'" data-k="'+i+'" style="--i:'+i+'"><div class="ag-art"></div><div class="ag-sweep"></div>'+
      '<div class="ag-lab"><div class="ag-an"></div><div class="ag-pn"></div></div><div class="ag-bar"></div><div class="ag-edge"></div></div>';
  }
  $('ag-row').innerHTML=h;
}
function setCard(el,name,player,url,glow){
  var art=el.querySelector('.ag-art'),u=url||'',n=(name||'').toUpperCase();
  var seen=el.dataset.seen==='1',changed=seen&&(u!==(el.dataset.u||'')||n!==(el.dataset.n||''));
  if(!seen||u!==(el.dataset.u||'')){art.innerHTML=u?'<img src="'+esc(u)+'" alt="">':EMBLEM}
  el.dataset.u=u;el.dataset.n=n;el.dataset.seen='1';
  el.querySelector('.ag-an').textContent=n;
  el.querySelector('.ag-pn').textContent=(player||'').toUpperCase();
  el.classList.toggle('on',!!(u||n));
  el.classList.toggle('glow',!!glow);
  if(changed){el.classList.remove('pick');void el.offsetWidth;el.classList.add('pick');setTimeout(function(){el.classList.remove('pick')},950)}
}
function teamHtml(t,cls){
  t=t||{};
  var logo=t.logo_url?'<img class="ag-tlogo" src="'+esc(t.logo_url)+'" alt="">':'';
  var sc=Math.max(0,Math.min(3,Number(t.score)||0));
  var dots='<span class="ag-dots">'+[0,1,2].map(function(i){return '<i'+(i<sc?' class="on"':'')+'></i>'}).join('')+'</span>';
  var name='<span class="ag-tname">'+esc((t.team_name||'').toUpperCase())+'</span>';
  var side='<span class="ag-side">'+esc((t.side||'').toUpperCase())+'</span>';
  return cls==='l'?'<div class="ag-team l">'+logo+name+dots+side+'</div>':'<div class="ag-team r">'+side+dots+logo+name+'</div>';
}
function glowCss(){
  var g=data.glow||{};
  var I=Math.max(0,Math.min(1.5,g.intensity==null?1:+g.intensity));
  var fi=+g.fade_in||300,pk=+g.peak||200,fo=+g.fade_out||450,ps=g.pause==null?2000:+g.pause,sw=+g.sweep||(fi+pk+fo);
  var tot=Math.max(500,fi+pk+fo+ps,sw+ps);
  var sig=[I,fi,pk,fo,ps,sw].join('|');
  if(sig===glSig)return;glSig=sig;
  function p(ms){return Math.min(100,ms/tot*100).toFixed(2)+'%'}
  var edge=Math.min(1,I),soft=Math.min(1,.55*I),band=Math.min(1,.95*I);
  var css='@keyframes glEdge{0%{opacity:0}'+p(fi)+'{opacity:'+soft+'}'+p(fi+pk)+'{opacity:'+edge+'}'+p(fi+pk+fo)+'{opacity:0}100%{opacity:0}}'+
    '@keyframes glSweep{0%{opacity:0;transform:translateY(-110%)}'+p(Math.min(fi,sw))+'{opacity:'+band+'}'+p(sw)+'{opacity:0;transform:translateY(230%)}100%{opacity:0;transform:translateY(230%)}}';
  var st=$('gl-style');if(!st){st=document.createElement('style');st.id='gl-style';document.head.appendChild(st)}
  st.textContent=css;
  root.style.setProperty('--gl-total',tot+'ms');
}
function render(){
  buildAg();glowCss();
  var L=(data.left_cards||[]),R=(data.right_cards||[]),m=data.map||{};
  var cards=document.querySelectorAll('#ag-row .ag-card');
  for(var i=0;i<5;i++){var c=L[i]||{};setCard(cards[i],c.agent,c.player,c.image_url,c.glow)}
  setCard(cards[5],m.name,'',m.image_url,m.glow);
  for(var j=0;j<5;j++){var d=R[j]||{};setCard(cards[6+j],d.agent,d.player,d.image_url,d.glow)}
  // header is rebuilt only when it actually changed
  var ev=(data.event_logo_url?'<img src="'+esc(data.event_logo_url)+'" alt="">':'')+(data.event_text?'<span>'+esc(data.event_text)+'</span>':'');
  var hd=teamHtml(data.left,'l')+'<div class="ag-ev">'+ev+'</div>'+teamHtml(data.right,'r');
  if(hd!==hdSig){hdSig=hd;$('ag-hd').innerHTML=hd}
}
"""


def render_agent_selection(session_id: str, data: dict, api_base_url: str) -> str:
    d = _merge(DEFAULT_AGENT_SELECTION, data)
    return _page("Pulsecast — Agent Selection", "agent_selection", d, session_id, api_base_url, _AG_CSS, _AG_BODY, _AG_JS)


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------

_NEW = {
    "lineup": (render_lineup, DEFAULT_LINEUP),
    "next_matches": (render_next_matches, DEFAULT_NEXT_MATCHES),
    "agent_selection": (render_agent_selection, DEFAULT_AGENT_SELECTION),
}
for _key, (_fn, _default) in _NEW.items():
    RENDERERS[_key] = _fn
    DEFAULTS[_key] = _default
    if _key not in OVERLAY_KEYS:
        OVERLAY_KEYS.append(_key)
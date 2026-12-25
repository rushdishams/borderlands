// Screens, drawing and touch. The island, rules and computer player live in island.js, the device link in online.js.
const $=i=>document.getElementById(i),VER=2;
const COL={Red:'#cc3431',Blue:'#2c64c8',Gold:'#e8a01c',Purple:'#7d3fae',Green:'#2f8a4c',Pink:'#e0609a'};
const OPT={rule:[['main','Borderlands'],['reverse','Reverse']],mode:[['two','Same device'],['cpu','Computer'],['net','Two devices']],level:[['easy','Easy'],['medium','Medium'],['hard','Hard']],size:[['small','Small'],['medium','Medium'],['large','Large']]};
const disk={get(n){try{return JSON.parse(localStorage.getItem(n))}catch{return null}},set(n,v){try{localStorage.setItem(n,JSON.stringify(v))}catch{}}};
const okCol=c=>Array.isArray(c)&&c.length===2&&c.every(x=>Object.hasOwn(COL,x))&&c[0]!==c[1],okOpt=(k,v)=>OPT[k].some(o=>o[0]===v);

/* ---------- state ----------
   pref: what this player last chose. G: the game on screen. On two devices the host's G is the true one:
   the host is player 0, the guest is player 1. Whose turn it is and who owns what follow from first + hist. */
const pref={rule:'main',mode:'two',level:'easy',size:'medium',col:['Red','Blue'],hint:true,snd:true};
{const p=disk.get('borderlands-pref')||{};for(const k in OPT)if(okOpt(k,p[k]))pref[k]=p[k];if(okCol(p.col))pref.col=p.col;for(const k of['hint','snd'])if(typeof p[k]==='boolean')pref[k]=p[k]}
let G={r:1,phase:'setup',mode:pref.mode,rule:pref.rule,size:pref.size,col:[...pref.col],isle:null,hist:[],first:0,wins:[0,0]};
let own=[],turn=0,art=null,els=[],marks=[],timer=0,note='',tossKey='',leaveAt=0,busy=false,oops='';
const rev=()=>G.rule==='reverse',cpu=()=>!Online.on&&G.mode==='cpu',me=()=>Online.host?0:1,name=p=>G.col[p];
const savePref=()=>disk.set('borderlands-pref',pref);
const masks=()=>openMasks(G.isle.adj,own,rev());
const derive=()=>{own=G.isle.cells.map(()=>-1);G.hist.forEach((i,n)=>own[i]=(G.first+n)%2);turn=(G.first+G.hist.length)%2};
const myTurn=()=>G.phase==='play'&&(Online.on?turn===me():!(cpu()&&turn===1));
// one shared description of a game, for the other device and for storage
const pack=()=>({r:G.r,phase:G.phase,mode:G.mode,rule:G.rule,size:G.size,col:G.col,isle:G.isle,hist:G.hist,first:G.first,wins:G.wins});
function read(x){
  if(!x||typeof x!=='object'||!Number.isInteger(x.r)||!['lobby','toss','play','over'].includes(x.phase)||!okOpt('rule',x.rule)||!okOpt('size',x.size)||!okOpt('mode',x.mode)||!okCol(x.col)||![0,1].includes(x.first)||!Array.isArray(x.hist)||!Array.isArray(x.wins))return null;
  const isle=readIsland(x.isle);if(!isle)return null;
  const o=isle.cells.map(()=>-1);let t=x.first;
  for(const i of x.hist){if(!Number.isInteger(i)||i<0||i>=o.length||!(openMasks(isle.adj,o,x.rule==='reverse')[t]>>>i&1))return null;o[i]=t;t=1-t}
  return{r:x.r,phase:x.phase,mode:x.mode,rule:x.rule,size:x.size,col:[...x.col],isle,hist:[...x.hist],first:x.first,wins:[0,1].map(i=>Math.max(0,Math.min(999,x.wins[i]|0)))};
}
const legal=(s,i)=>{const o=s.isle.cells.map(()=>-1);s.hist.forEach((c,n)=>o[c]=(s.first+n)%2);return openMasks(s.isle.adj,o,s.rule==='reverse')[(s.first+s.hist.length)%2]>>>i&1};
const settle=s=>{const o=s.isle.cells.map(()=>-1);s.hist.forEach((c,n)=>o[c]=(s.first+n)%2);const t=(s.first+s.hist.length)%2;if(s.phase==='play'&&!openMasks(s.isle.adj,o,s.rule==='reverse')[t]){s.phase='over';s.wins[1-t]++}};

/* ---------- sound ---------- */
let ac;
function sound(fs,gap=.1){
  if(!pref.snd)return;
  try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume();
  fs.forEach((f,i)=>[1,2].forEach(h=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*gap;o.type='triangle';o.frequency.value=f*h;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(h>1?.04:.16,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.5);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.55)}))}catch{}
}

/* ---------- drawing ---------- */
// player 0 builds castles, player 1 pitches tents, so nobody has to rely on colour alone
const BADGE=['<path d="M-12 11V-7h5v4h4v-4h6v4h4v-4h5V11H4V5a4 4 0 0 0-8 0v6Z"/>','<path d="M0-6L13 11H4L0 3L-4 11H-13Z"/><path d="M0-6V-14L8-11L0-8"/>'];
const WILD=['<path d="M-13 8L-4-9L2 2L6-4L13 8Z"/><path d="M-7-3L-4-9L-1-3"/>','<path d="M-7 1a5 6 0 1 1 5 0Zm3 0V8M4 4a5 6 0 1 1 5 0Zm3 0V10"/>','<path d="M-13 6Q-6-7 1 6M-2 1Q5-9 13 6"/>','<path d="M-9 7V0L-4-5L1 0V7ZM4 7V2L8-2L12 2V7Z"/>'];
const token=p=>`<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="45" fill="var(--p${p})" stroke="#2f2216" stroke-width="6"/><circle r="36" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.5"/><g class="badge" transform="scale(1.75)">${BADGE[p]}</g></svg>`;
const LAND=['#f3e3b8','#ecd9a6','#f6e9c6','#e8d9ae'];

function newIsland(){G.isle=makeIsland(G.size);G.hist=[];G.r++;note='';build()}
function build(){
  art=drawIsland(G.isle);document.querySelectorAll('.coast').forEach(e=>e.setAttribute('d',art.out));
  $('lands').innerHTML=art.cells.map((c,i)=>`<g><path class="land" data-i="${i}" d="${c.d}" role="button"/><g class="mark" transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) scale(${c.s.toFixed(2)})"></g></g>`).join('');
  els=[...document.querySelectorAll('.land')];marks=[...document.querySelectorAll('.mark')];$('hl').setAttribute('d','');derive();
}
const who=p=>Online.on?(p===me()?' (you)':' (friend)'):cpu()?(p?' (computer)':' (you)'):'';
const seg=(k)=>{$('o-'+k).innerHTML=OPT[k].map(([v,t])=>`<button type="button" id="${k}-${v}" data-v="${v}" aria-pressed="${(k==='level'?pref.level:G[k])===v}">${t}</button>`).join('')};

function draw(){
  const m=masks(),on=Online.on,view=on?me():cpu()?0:turn,mine=myTurn();
  const screen=on&&!Online.ready?'wait':G.phase==='setup'||G.phase==='lobby'?'setup':G.phase==='over'?'play':G.phase;
  document.body.dataset.screen=screen;
  [0,1].forEach(p=>document.documentElement.style.setProperty('--p'+p,COL[name(p)]));
  els.forEach((e,i)=>{
    const o=own[i],can=m[view]>>>i&1,dead=!((m[0]|m[1])>>>i&1),dim=o<0&&(G.phase==='over'||G.phase==='play'&&pref.hint&&!can);
    const f=o>=0?`var(--p${o})`:dim?(dead?'#97876a':'#bda97e'):LAND[(i*7+3)%4];if(e.style.fill!==f)e.style.fill=f;
    const k=o>=0?'b'+o:'w'+i%4,g=marks[i];if(g.dataset.k!==k){g.dataset.k=k;g.innerHTML=o>=0?`<g class="badge pop">${BADGE[o]}</g>`:`<g class="wild">${WILD[i%4]}</g>`}
    g.style.opacity=dim?.35:'';
    const play=mine&&o<0;e.classList.toggle('off',!play||!can);if(play)e.setAttribute('tabindex','0');else e.removeAttribute('tabindex');
    e.setAttribute('aria-label',`Land ${i+1}, `+(o>=0?name(o):can||G.phase!=='play'?'free':`blocked for ${name(view)}`));
  });
  const l=G.hist.at(-1);$('last').setAttribute('d',l!=null&&G.phase==='play'?art.cells[l].d:'');if(!mine)$('hl').setAttribute('d','');
  document.querySelectorAll('.ship').forEach((e,p)=>e.classList.toggle('on',G.phase==='play'&&turn===p));
  for(const s of['setup','wait','toss','play'])$(s).hidden=s!==screen;
  $('name').textContent=rev()?'Reverse Borderlands':'Borderlands';

  if(screen==='setup'){
    const net=G.mode==='net',guest=on&&!Online.host;for(const k in OPT)seg(k);
    $('rules').textContent=rev()?"Take turns claiming one land. You may settle beside your rival, but two of your own lands may never share a border. Touching at a corner is fine. If you have no land left to claim on your turn, you lose.":"Take turns claiming one land. Your lands may join up, but they may never share a border with your rival's. Touching at a corner is fine. If you have no land left to claim on your turn, you lose.";
    $('f-rule').hidden=$('f-size').hidden=guest;$('f-mode').hidden=on;$('f-level').hidden=on||!cpu();
    [0,1].forEach(p=>{const free=on?p===me():p===0||!net,box=$('c'+p);$('f-c'+p).hidden=!free;if(!free)return;
      $('l'+p).textContent=(on||net?'Your colour: ':cpu()?(p?'Computer: ':'You: '):`Player ${p+1}: `)+name(p);
      box.innerHTML=Object.keys(COL).map(c=>`<button type="button" id="c${p}-${c}" data-c="${c}" style="--c:${COL[c]}" aria-label="${c}" title="${c}" aria-pressed="${name(p)===c}" ${name(1-p)===c&&(on||!net)?'disabled':''}></button>`).join('')});
    $('go').hidden=guest;$('shuf').hidden=guest;$('go').disabled=busy;
    $('go').textContent=busy?'Making your game…':net&&!on?'Create a game':'Toss the coin';
    $('join').hidden=on||!net;$('resume').hidden=on||!net||busy||!Online.saved();$('quit0').hidden=!on;
  }
  if(screen==='wait'){
    $('mine').hidden=$('share').hidden=!Online.host;$('code').textContent=Online.code;
    $('wsay').textContent=Online.status||(Online.host?'Send this to your friend. You can start when they join. Keep this page open.':'Looking for the game…');
  }
  if(screen==='play'){
    const over=G.phase==='over',w=1-turn;
    $('turn').textContent=over?(on?(w===me()?'You win!':'Your friend wins!'):cpu()?(w?'The computer wins':'You win!'):name(w)+' wins!'):on?(mine?'Your turn':"Your friend's turn"):cpu()?(turn?'Computer is thinking':'Your turn'):name(turn)+"'s turn";
    $('who').innerHTML=[0,1].map(p=>`<div class="pl ${(over?w:turn)===p?'on':''}">${token(p)}<b>${name(p)}${who(p)}</b><span>${G.wins[p]} ${G.wins[p]===1?'win':'wins'}</span><small>${bits(m[p])} ${bits(m[p])===1?'land':'lands'} left to claim</small></div>`).join('');
    const you=on||cpu();
    $('msg').textContent=over?`${name(turn)} had no land left to claim.`:note||(!mine?'':rev()?`Tap a land that doesn't share a border with ${you?'your own':name(turn)}.`:`Tap a land that doesn't share a border with ${name(1-turn)}.`);
    $('again').hidden=!over;$('chg').hidden=!over||on&&!Online.host;
    $('undo').hidden=on||over;$('undo').disabled=!mine||!G.hist.some((_,i)=>!cpu()||(G.first+i)%2===0);
    $('quit').hidden=over&&!on;$('hint').checked=pref.hint;$('snd').checked=pref.snd;
  }
  $('quit').textContent=on?(Date.now()-leaveAt<4000?'Tap again to leave':'Leave game'):'New game';
  // lines about the link sit where every screen can show them
  const say=oops||(on&&Online.ready?Online.status||(Online.friend?(G.phase==='lobby'&&!Online.host?'You are in! Your friend will toss the coin.':G.phase==='lobby'?'Your friend is here. Toss the coin when you are both ready.':''):Online.host?'Your friend is away. Waiting for them to come back…':'Your friend is away. Waiting for them to come back…'):'');
  if($('link').textContent!==say)$('link').textContent=say;$('link').hidden=!say;
}

/* ---------- playing ---------- */
const changed=()=>{derive();draw();if(Online.on)Online.push();else disk.set('borderlands-game',G.phase==='play'?{...pack(),level:pref.level}:null);bot()};
function bot(){clearTimeout(timer);if(G.phase!=='play'||!cpu()||turn!==1)return;const g=G;
  timer=setTimeout(()=>{if(G!==g||Online.on||turn!==1)return;const m=masks();claim(think(G.isle.adj,m[1],m[0],pref.level,450,rev()))},1100)}
const drum=p=>sound([p?294:220]),fanfare=()=>sound([262,330,392,523],.16);
function claim(i){drum(turn);G.hist.push(i);note='';settle(G);if(G.phase==='over')fanfare();changed()}
function tap(i){
  if(!myTurn()||own[i]>=0)return;
  if(masks()[turn]>>>i&1){
    if(Online.on&&!Online.host){const m={t:'mv',r:G.r,n:G.hist.length,i};drum(turn);G.hist.push(i);note='';settle(G);if(G.phase==='over')fanfare();derive();draw();return Online.ask(m)}
    return claim(i)}
  const foe=rev()?turn:1-turn,bad=list(G.isle.adj[i]).filter(j=>own[j]===foe),you=Online.on||cpu();
  $('bad').innerHTML=bad.map(j=>`<path d="${art.cells[j].d}"/>`).join('');setTimeout(()=>$('bad').innerHTML='',1300);
  note=rev()?`That land shares a border with ${you?'your own':'another'} ${name(turn)} land, so ${you?'you':name(turn)} can't claim it.`:`That land shares a border with ${name(1-turn)}, so ${you?'you':name(turn)} can't claim it.`;sound([130]);draw();
}
function toss(){G.first=Math.random()<.5?0:1;G.phase='toss';spin();changed()}
function spin(){
  tossKey=G.r+'';const c=$('coin');c.innerHTML=token(0)+token(1);c.style.transition='none';c.style.transform='rotateY(0deg)';
  $('tossT').textContent='Tossing…';$('tossP').textContent='';$('start').style.visibility='hidden';
  c.getBoundingClientRect();requestAnimationFrame(()=>{c.style.transition='';c.style.transform=`rotateY(${1800+G.first*180}deg)`});sound([440,494,440,494],.2);
  clearTimeout(spin.t);const r=G.r;spin.t=setTimeout(()=>{if(G.phase!=='toss'||G.r!==r)return;
    $('tossT').textContent=Online.on?(G.first===me()?'You go first':'Your friend goes first'):cpu()?(G.first?'The computer goes first':'You go first'):name(G.first)+' goes first';
    $('tossP').textContent=`The coin landed on ${name(G.first).toLowerCase()}.`;$('start').style.visibility=''},matchMedia('(prefers-reduced-motion:reduce)').matches?60:2100);
}
const begin=()=>{G.phase='play';changed()},rematch=()=>{newIsland();toss()};
function leave(){clearTimeout(timer);if(Online.on)Online.leave();leaveAt=0;note='';const r=G.r;G={r,phase:'setup',mode:pref.mode,rule:pref.rule,size:pref.size,col:[...pref.col],isle:null,hist:[],first:0,wins:[0,0]};newIsland();draw()}

/* ---------- two devices ---------- */
Online.pack=pack;Online.read=read;Online.liked=()=>pref.col[0];
Online.joined=c=>{if(G.phase==='lobby'&&Object.hasOwn(COL,c)&&c!==G.col[0])G.col[1]=c;sound([392,523])};
Online.asked=m=>{ // the host decides
  if(m.t==='col'){if(G.phase!=='lobby'||!Object.hasOwn(COL,m.c)||m.c===G.col[0])return false;G.col[1]=m.c;return changed(),true}
  if(m.r!==G.r)return false;
  if(m.t==='start'&&G.phase==='toss')return begin(),true;
  if(m.t==='again'&&G.phase==='over')return rematch(),true;
  if(m.t==='mv'&&G.phase==='play'&&turn===1&&m.n===G.hist.length&&Number.isInteger(m.i)&&m.i>=0&&m.i<own.length&&legal(G,m.i))return claim(m.i),true;
  return false};
Online.merge=(s,p)=>{
  if(p.t==='col'){if(s.phase!=='lobby'||s.col[1]===p.c||s.col[0]===p.c)return false;s.col[1]=p.c;return true}
  if(s.r!==p.r)return false;
  if(p.t==='start')return s.phase==='toss';
  if(p.t==='again')return s.phase==='over';
  if(s.phase!=='play'||s.hist.length!==p.n||!legal(s,p.i))return false;s.hist.push(p.i);settle(s);return true};
let shown='';
Online.apply=s=>{
  const j=JSON.stringify(s),was=G;if(j===shown&&JSON.stringify(pack())===j)return draw();shown=j;
  const fresh=was.r!==s.r||!was.isle||JSON.stringify(was.isle)!==JSON.stringify(s.isle);G=s;
  if(fresh)build();else derive();
  if(s.phase!==was.phase||fresh)note='';
  if(s.phase==='toss'&&(was.phase!=='toss'||fresh))spin();
  else if(s.phase==='over'&&was.phase==='play')fanfare();
  else if(s.phase==='play'&&!fresh&&s.hist.length>was.hist.length)drum(1-turn);
  draw()};
Online.onChange=draw;
Online.onClosed=t=>{oops=t;pref.mode='net';leave()};
const joinGame=c=>{oops='';note='';G.mode='net';Online.join(c)};

/* ---------- buttons ---------- */
for(const k in OPT)$('o-'+k).onclick=e=>{const b=e.target.closest('button');if(!b||G[k]===b.dataset.v&&k!=='level')return;oops='';pref[k]=b.dataset.v;savePref();if(k!=='level')G[k]=b.dataset.v;
  if(k==='rule'||k==='mode')G.wins=[0,0];if(k==='size')newIsland();changed();$(b.id)?.focus()};
[0,1].forEach(p=>$('c'+p).onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const c=b.dataset.c;
  if(Online.on&&!Online.host){G.col[1]=c;draw();return Online.ask({t:'col',c})}
  if(name(1-p)===c)G.col[1-p]=name(p);G.col[p]=c;pref.col=[...G.col];savePref();changed();$(b.id)?.focus()});
$('shuf').onclick=()=>{newIsland();changed()};
$('go').onclick=async()=>{oops='';if(G.mode!=='net'||Online.on)return toss();
  busy=true;draw();G.phase='lobby';G.wins=[0,0];
  try{await Online.create()}catch(e){busy=false;return Online.onClosed(e.message)}busy=false;draw()};
$('start').onclick=()=>Online.on&&!Online.host?Online.ask({t:'start',r:G.r}):begin();
$('again').onclick=()=>Online.on&&!Online.host?Online.ask({t:'again',r:G.r}):rematch();
$('chg').onclick=()=>{G.phase=Online.on?'lobby':'setup';newIsland();changed()};
$('undo').onclick=()=>{do{G.hist.pop();derive()}while(cpu()&&turn===1&&G.hist.length);note='';changed()};
$('quit').onclick=()=>{if(Online.on&&G.phase!=='over'&&Date.now()-leaveAt>4000){leaveAt=Date.now();draw();return setTimeout(draw,4100)}
  if(Online.on)return leave();G.phase='setup';newIsland();changed()};
$('quit0').onclick=$('cancel').onclick=leave;
$('hint').onchange=e=>{pref.hint=e.target.checked;savePref();draw()};
$('snd').onchange=e=>{pref.snd=e.target.checked;savePref()};
$('join').onsubmit=e=>{e.preventDefault();joinGame($('jcode').value)};
$('resume').onclick=async()=>{oops='';try{await Online.resume()}catch(e){Online.leave(true);Online.onClosed(e.message)}};
$('share').onclick=async()=>{const url=`${location.origin}${location.pathname}?v=${VER}#${Online.code}`,b=$('share');
  try{if(navigator.share)return await navigator.share({title:'Borderlands',text:`Play Borderlands with me! Code: ${Online.code}`,url});await navigator.clipboard.writeText(url);b.textContent='Link copied'}
  catch(e){if(e.name==='AbortError')return;b.textContent=`Tell them the code: ${Online.code}`}setTimeout(()=>b.textContent='Send invite link',3000)};
{const P=$('lands'),free=i=>myTurn()&&own[i]<0&&masks()[turn]>>>i&1,clear=()=>$('hl').setAttribute('d','');
P.addEventListener('click',e=>{const t=e.target.closest('.land');if(t)tap(+t.dataset.i)});
P.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const t=e.target.closest('.land');$('hl').setAttribute('d',t&&free(+t.dataset.i)?art.cells[+t.dataset.i].d:'')});
P.addEventListener('pointerleave',clear);P.addEventListener('focusout',clear);
P.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))$('hl').setAttribute('d',art.cells[+e.target.dataset.i].d)});
P.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap(+e.target.dataset.i)}})}

/* ---------- opening the page ---------- */
{const s=disk.get('borderlands-game'),g=read(s),invite=Online.tidy(location.hash);
newIsland();
if(invite)history.replaceState(null,'',location.pathname+location.search);
if(invite&&!Online.mine(invite))joinGame(invite); // a host who opens their own link just carries on hosting
else if(!Online.back()&&g&&g.phase==='play'&&g.mode!=='net'&&g.hist.length){G=g;if(okOpt('level',s.level))pref.level=s.level;build();bot()}
draw()}
addEventListener('hashchange',()=>{if(Online.tidy(location.hash))location.reload()});

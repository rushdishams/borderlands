// Playing on two devices. Messages travel through free public MQTT relays over secure web sockets, so it works across
// different networks. They are scrambled with a key made from the game code. The device that creates the game keeps the
// true state and sends all of it every time, so a lost or repeated message does no harm.
const Online=(()=>{
const RELAYS=window.RELAYS||['wss://mqtt.eclipseprojects.io:443/mqtt',['wss://public.cloud.shiftr.io:443',{username:'public',password:'public'}],'wss://test.mosquitto.org:443/mqtt','wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const BEAT=2500,AWAY=12000,ROOM='borderlands-room',LIVE='borderlands-live',ME='borderlands-me';
const WORDS=['TIGER','PANDA','LION','CAMEL','ZEBRA','KOALA','OTTER','EAGLE','WHALE','LLAMA','HIPPO','GECKO','ROBIN','BISON','MOOSE','SEAL','CRANE','TURTLE','RABBIT','DOLPHIN'];
// game.js fills these in:  pack() the state to send;  read(x) a checked copy of a state, or null;  apply(s) show the host's state;
// merge(s,p) add the guest's unconfirmed action p to s, false once it is settled;  asked(m) an action from the guest;  joined(c) a new guest who likes colour c
const o={on:false,host:false,code:'',ready:false,friend:false,status:'',onChange(){},onClosed(){}};
let me='',guest='',friendAt=0,relays=[],key=null,topic='',seen=new Set(),session=0,openedAt=0,k=0,lastK=0,pend=null,beat=null,clash=false,hiddenAt=0,lock=null;
let out=Promise.resolve(),inbox=Promise.resolve();
const rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>(x%36).toString(36)).join('');
const box=s=>({get(n){try{return window[s].getItem(n)||''}catch(e){return ''}},set(n,v){try{v?window[s].setItem(n,v):window[s].removeItem(n)}catch(e){}}});
const tab=box('sessionStorage'),disk=box('localStorage');
const tidy=c=>{const m=String(c).toUpperCase().match(/([A-Z]{3,8})[^A-Z0-9]*(\d{3})/);return m?m[1]+'-'+m[2]:''};
const status=t=>{if(t!==o.status){o.status=t;o.onChange()}};
const up=()=>relays.filter(r=>r.connected).length;
const awake=async()=>{try{if(o.on&&document.visibilityState==='visible')lock=await navigator.wakeLock.request('screen')}catch(e){}};
let lib=null;const load=()=>lib=lib||(window.mqtt?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='mqtt.min.js?v=1';s.onload=ok;s.onerror=()=>{lib=null;no(Error('Could not load the game link. Check your internet and try again.'))};document.head.append(s)}));

// ---------- relays ----------
async function keys(code){const e=new TextEncoder(),b=await crypto.subtle.importKey('raw',e.encode(code),'PBKDF2',false,['deriveBits']);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:e.encode('borderlands-v1'),iterations:150000},b,384));
  key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);topic='borderlands1/'+[...bits.slice(32)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const hangUp=l=>l.forEach(r=>{try{r.end(true)}catch(e){}});
function connect(){hangUp(relays);const my=session,T=topic;openedAt=Date.now();
  relays=RELAYS.map(x=>{const [u,more]=Array.isArray(x)?x:[x,{}],r=mqtt.connect(u,{...more,clientId:'bland-'+rnd(12),clean:true,keepalive:25,reconnectPeriod:2500,connectTimeout:9000,queueQoSZero:false});
    r.on('connect',()=>r.subscribe(o.host?[T+'/g',T+'/h']:[T+'/h'],()=>{if(my!==session)return;if(!o.host)hello();else send()}));
    r.on('message',(t,p)=>{if(my===session&&p.length)take(new Uint8Array(p),t.endsWith('/h'))});r.on('error',()=>{});return r})}
function post(m,to='',keep=false){const K=key,T=topic+(o.host?'/h':'/g'),Rs=relays,text=JSON.stringify({i:rnd(12),f:me,to,m});
  out=out.then(async()=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},K,new TextEncoder().encode(text))),d=new Uint8Array(12+c.length);d.set(iv);d.set(c,12);
    Rs.forEach(r=>{if(r.connected)r.publish(T,d,{retain:keep})})}).catch(()=>{})}
function take(d,fromH){const my=session,K=key;inbox=inbox.then(async()=>{let b;try{b=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12)},K,d.slice(12))))}catch(e){return}
  if(my!==session||!b||!b.m||typeof b.m!=='object'||typeof b.f!=='string'||b.f===me||b.to&&b.to!==me||seen.has(b.i))return;
  seen.add(b.i);if(seen.size>3000)seen=new Set([...seen].slice(-1000));
  if(o.host){if(fromH)clash=true;else fromGuest(b.f.slice(0,40),b.m)}else fromHost(b.m)}).catch(()=>{})}
const ready=ms=>new Promise(r=>{const t0=Date.now(),t=setInterval(()=>{if(up()||Date.now()-t0>ms){clearInterval(t);r(up()>0)}},100)});
async function begin(host,code,id){await load();const my=++session;Object.assign(o,{on:true,host,code});me=id;seen=new Set();clash=false;await keys(code);if(my!==session)return false;connect();awake();return true}

// ---------- the device that created the game ----------
const store=()=>disk.set(ROOM,JSON.stringify({code:o.code,me,guest,ready:o.ready,game:o.pack(),at:Date.now()}));
const send=()=>{k=Math.max(k+1,Date.now());post({t:'s',g:o.pack(),guest,k},'',true)};
o.push=()=>{if(o.on&&o.host){store();send()}};
const tell=()=>{o.push();o.onChange()};
function fromGuest(id,m){
  if(id!==guest){if(m.t!=='hi')return;if(guest&&o.friend)return post({t:'no'},id);guest=id;friendAt=Date.now();o.friend=o.ready=true;o.joined(m.c);return tell()}
  if(m.t==='bye'){guest='';o.friend=false;return tell()}
  friendAt=Date.now();if(!o.friend){o.friend=true;tell()}
  if(m.t!=='hi'&&!o.asked(m))send()} // it did not fit: show the guest how things stand
const hostBeat=()=>{clearInterval(beat);beat=setInterval(()=>{if(o.friend&&Date.now()-friendAt>AWAY){o.friend=false;o.onChange()}send();status(up()?'':'Lost the internet. Trying again...')},BEAT)};
o.create=async()=>{o.leave();for(let i=0;i<4;i++){
    const code=WORDS[Math.floor(Math.random()*WORDS.length)]+'-'+(100+Math.floor(Math.random()*900));
    if(!await begin(true,code,'h'+rnd(16)))return;const my=session;
    if(!await ready(12000)){if(my!==session)return;o.leave();throw Error('Could not reach the game relays. Check your internet and try again.')}
    await new Promise(r=>setTimeout(r,900));if(my!==session)return;if(!clash)break} // someone else is on this code: pick another
  guest='';o.friend=o.ready=false;tab.set(LIVE,'host');hostBeat();tell()};
o.saved=()=>{try{const r=JSON.parse(disk.get(ROOM)),g=o.read(r.game);return g&&tidy(r.code)&&Date.now()-r.at<864e5?{...r,game:g}:null}catch(e){return null}};
o.resume=async()=>{const r=o.saved();if(!r)return;o.leave(true);guest=r.guest;Object.assign(o,{on:true,host:true,code:r.code,friend:false,ready:!!r.ready});o.apply(r.game);tab.set(LIVE,'host');if(await begin(true,r.code,r.me)){hostBeat();tell()}};

// ---------- the device that joined ----------
const hello=()=>post({t:'hi',c:o.liked()});
const fail=why=>{o.leave();o.onClosed(why)};
function fromHost(m){
  if(m.t==='gone')return fail('Your friend closed the game.');
  if(m.t==='no')return fail('That game already has two players.');
  if(m.t!=='s'||!(m.k>lastK))return;const g=o.read(m.g);if(!g)return;
  if(m.guest!==me){if(!m.guest||!o.ready)hello();return}
  if(Date.now()-m.k<AWAY||lastK)friendAt=Date.now();lastK=m.k;o.friend=friendAt>0;
  if(pend&&!o.merge(g,pend))pend=null; // keep showing our own move until the other device confirms it
  o.ready=true;o.status='';o.apply(g)}
o.join=async code=>{code=tidy(code);if(!code)return o.onClosed('A code looks like TIGER-427.');o.leave();
  const id=disk.get(ME)||'g'+rnd(16);disk.set(ME,id);lastK=friendAt=0;pend=null;o.on=true;o.code=code;tab.set(LIVE,code);status('Looking for the game...');
  try{if(!await begin(false,code,id))return}catch(e){return fail(e.message)}
  clearInterval(beat);beat=setInterval(()=>{hello();if(pend)post(pend);const age=Date.now()-openedAt;
    if(!up()){if(age>9000)status(o.ready?'Lost the internet. Trying again...':'Trying to reach the internet...')}
    else if(!o.ready)status(age>9000?'Still looking. Check the code, and ask your friend to keep the game open.':'Looking for the game...');
    else if(Date.now()-friendAt>AWAY){if(o.friend){o.friend=false;o.onChange()}}
    else status('')},BEAT)};

// ---------- both ----------
o.ask=m=>{pend=m;post(m)}; // guest only; repeated until the host's state shows it was heard
o.leave=keep=>{if(o.on&&key&&!keep){if(o.host){post({t:'gone'});const Rs=relays,T=topic;out=out.then(()=>Rs.forEach(r=>{if(r.connected)r.publish(T+'/h','',{retain:true})}));disk.set(ROOM,'')}else post({t:'bye'})}
  if(!keep)tab.set(LIVE,'');const old=relays;relays=[];session++;out.then(()=>setTimeout(()=>hangUp(old),700));clearInterval(beat);
  Object.assign(o,{on:false,host:false,code:'',ready:false,friend:false,status:''});key=null;guest='';pend=null;try{lock&&lock.release()}catch(e){}lock=null};
// phones pause a page while another app is open: link up again on return
const back=()=>{if(!o.on||!key)return;const gone=hiddenAt?Date.now()-hiddenAt:0;hiddenAt=0;awake();if(gone<3000&&up())return;friendAt=friendAt&&Date.now();connect()};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')hiddenAt=Date.now();else back()});
addEventListener('pageshow',e=>{if(e.persisted)back()});addEventListener('online',back);
// after a reload in the same tab, go straight back in
o.back=()=>{const v=tab.get(LIVE);if(v==='host'&&o.saved())return o.resume(),true;if(tidy(v))return o.join(v),true;return false};
o.mine=c=>{const r=tab.get(LIVE)==='host'&&o.saved();return !!r&&r.code===c};
o.tidy=tidy;return o})();

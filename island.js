// The island maker, the rules and the computer player.
// An island is a rounded shape cut by random lines, then bent so the coast and borders look hand drawn.
const area=p=>{let a=0;for(let i=0,n=p.length;i<n;i++){const q=p[(i+1)%n];a+=p[i][0]*q[1]-q[0]*p[i][1]}return Math.abs(a/2)};
const perim=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+Math.hypot(a[0]-b[0],a[1]-b[1])},0);
function outline([rx,ry,e]){ // a superellipse; always bulges outwards, so straight cuts stay simple
  const o=[];for(let i=0;i<52;i++){const t=i/52*2*Math.PI,c=Math.cos(t),s=Math.sin(t),g=v=>Math.sign(v)*Math.abs(v)**(2/e);o.push([200-rx*g(c),280-ry*g(s)])}return o}
function cut(p,L){ // L=[nx,ny,c]
  const A=[],B=[],n=p.length;let x=0;
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n],da=a[0]*L[0]+a[1]*L[1]-L[2],db=b[0]*L[0]+b[1]*L[1]-L[2];
    if(da>=0)A.push(a);else B.push(a);
    if((da>=0)!==(db>=0)){const t=da/(da-db),q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];A.push(q);B.push(q);x++}
  }
  return x===2?[A,B]:null;
}
const sharp=p=>Math.min(...p.map((b,i)=>{const a=p.at(i-1),c=p[(i+1)%p.length],u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]];return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)||1))))}));
function shared(p,q){ // length of border two lands have in common
  let s=0;
  for(let i=0;i<p.length;i++)for(let j=0;j<q.length;j++){
    let a=p[i],b=p[(i+1)%p.length],c=q[j],d=q[(j+1)%q.length];
    let l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.hypot(d[0]-c[0],d[1]-c[1]);
    if(l<m){[a,b,c,d]=[c,d,a,b];l=m}
    if(l<1e-6)continue;
    const ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l,off=r=>Math.abs((r[0]-a[0])*uy-(r[1]-a[1])*ux),at=r=>(r[0]-a[0])*ux+(r[1]-a[1])*uy;
    if(off(c)>.02||off(d)>.02)continue;
    const u=at(c),v=at(d);s+=Math.max(0,Math.min(l,Math.max(u,v))-Math.max(0,Math.min(u,v)));
  }
  return s;
}
const EDGE=17; // a common border shorter than this would be hard to see, so it is never allowed
function tryIsland(target){
  const base=[Math.round(178+Math.random()*22),Math.round(238+Math.random()*36),Math.round(20+Math.random()*6)/10],out=outline(base);
  const minA=area(out)/target*.3;let cells=[out],angs=[];
  for(let k=0;k<400&&cells.length<target;k++){
    const th=Math.random()*Math.PI;
    if(k<200&&angs.slice(-3).some(a=>{const d=Math.abs(a-th);return Math.min(d,Math.PI-d)<.35}))continue;
    // aim through the largest land so the sizes stay even
    const big=[...cells].sort((a,b)=>area(b)-area(a))[Math.random()*Math.min(3,cells.length)|0];
    const w=big.map(()=>Math.random()),sw=w.reduce((a,b)=>a+b);
    const c=[0,1].map(i=>big.reduce((s,p,j)=>s+p[i]*w[j],0)/sw);
    const L=[Math.cos(th),Math.sin(th),c[0]*Math.cos(th)+c[1]*Math.sin(th)],next=[];
    for(const p of cells){
      const r=cut(p,L);
      if(r&&r.every(h=>area(h)>minA&&4*Math.PI*area(h)/perim(h)**2>.4&&sharp(h)>.55))next.push(...r);else next.push(p);
    }
    if(next.length===cells.length||next.length>target)continue;
    let ok=true;
    for(let i=0;i<next.length&&ok;i++)for(let j=0;j<i;j++){const s=shared(next[i],next[j]);if(s>.3&&s<EDGE){ok=false;break}}
    if(ok){cells=next;angs.push(th)}
  }
  return{base,cells};
}
// What is stored and sent to the other device: plain numbers only.
// {base:[rx,ry,e], cells:[[x,y,x,y...]...], adj:[bit mask of neighbours...], f:[bend numbers]}
function makeIsland(size){
  const target={small:13,medium:21,large:30}[size];let w;
  for(let i=0;i<40;i++){const t=tryIsland(target);if(!w||t.cells.length>w.cells.length)w=t;if(w.cells.length>=target-1)break}
  const adj=w.cells.map((p,i)=>w.cells.reduce((m,q,j)=>i!==j&&shared(p,q)>1?m|1<<j:m,0));
  return{base:w.base,adj,cells:w.cells.map(p=>p.flat().map(v=>Math.round(v*10)/10)),f:Array.from({length:12},()=>Math.round(Math.random()*628)/100)};
}
function readIsland(x){ // check an island that came from storage or another device
  const num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b;
  if(!x||!Array.isArray(x.base)||x.base.length!==3||!num(x.base[0],100,200)||!num(x.base[1],100,280)||!num(x.base[2],2,3))return null;
  const n=Array.isArray(x.cells)?x.cells.length:0;
  if(n<3||n>31||!Array.isArray(x.adj)||x.adj.length!==n||!Array.isArray(x.f)||x.f.length!==12||!x.f.every(v=>num(v,0,7)))return null;
  if(!x.cells.every(c=>Array.isArray(c)&&c.length>=6&&c.length<=240&&c.length%2===0&&c.every(v=>num(v,-1,561))))return null;
  if(!x.adj.every((m,i)=>Number.isInteger(m)&&m>=0&&m<2**n&&!(m>>>i&1)&&x.adj.every((k,j)=>(m>>>j&1)===(k>>>i&1))))return null;
  return{base:[...x.base],adj:[...x.adj],cells:x.cells.map(c=>[...c]),f:[...x.f]};
}
function drawIsland(w){ // numbers -> smooth outlines
  const out=outline(w.base),f=w.f,S=Math.sin;
  const rim=p=>{let d=1e9;for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length],l=(b[0]-a[0])**2+(b[1]-a[1])**2;const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/l)):0;d=Math.min(d,Math.hypot(p[0]-a[0]-t*(b[0]-a[0]),p[1]-a[1]-t*(b[1]-a[1])))}return d};
  const bend=([x,y])=>{
    const dx=x-200,dy=y-280,t=Math.atan2(dy,dx),r=Math.hypot(dx,dy)||1;let k=Math.max(0,1-rim([x,y])/85);k*=k;
    const c=k*(9*S(3*t+f[0])+7*S(5*t+f[1])+5*S(8*t+f[2])+3.5*S(13*t+f[3])+2.2*S(21*t+f[4])+1.4*S(34*t+f[5])-5); // bays and headlands
    return[x+dx/r*c+13*S(y/62+f[6])+4*S(x/50+f[7])+1.5*S(y/9+x/23+f[10]),y+dy/r*c+13*S(x/62+f[8])+4*S(y/50+f[9])+1.5*S(x/9-y/23+f[11])]};
  const path=p=>'M'+p.map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z';
  const fine=(p,s)=>p.flatMap((a,i)=>{const b=p[(i+1)%p.length],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/s));return Array.from({length:n},(_,k)=>bend([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]))});
  return{out:path(fine(out,5)),cells:w.cells.map(c=>{
    const p=[];for(let i=0;i<c.length;i+=2)p.push([c[i],c[i+1]]);
    const d=fine(p,5);let A=0,x=0,y=0;d.forEach((a,i)=>{const b=d[(i+1)%d.length],v=a[0]*b[1]-b[0]*a[1];A+=v;x+=(a[0]+b[0])*v;y+=(a[1]+b[1])*v});
    return{d:path(d),x:x/(3*A),y:y/(3*A),s:Math.max(.62,Math.min(1.15,Math.sqrt(Math.abs(A/2))/62))};
  })};
}
/* ---------- Rules. A position is just two masks: the lands each side may still use ---------- */
const bits=m=>{m-=m>>>1&0x55555555;m=(m&0x33333333)+(m>>>2&0x33333333);return((m+(m>>>4)&0xf0f0f0f)*0x1010101)>>>24};
const list=m=>{const r=[];while(m){const b=m&-m;r.push(31-Math.clz32(b));m^=b}return r};
// rev=false: never sharing a border with the rival. rev=true (Reverse): never sharing a border with yourself.
function openMasks(adj,own,rev){const o=[0,0];own.forEach((c,i)=>{if(c>=0)return;for(const p of[0,1])if(!own.some((d,j)=>d===(rev?p:1-p)&&adj[i]>>>j&1))o[p]|=1<<i});return o}
/* ---------- Computer player ---------- */
// most lands one side can still fill when none of them may touch (Reverse endgame)
function fit(adj,m){let c=0;while(m){let bi=-1,bd=-1;for(let k=m;k;){const b=k&-k;k^=b;const i=31-Math.clz32(b),d=bits(adj[i]&m);if(d<2){bi=i;bd=-1;break}if(d>bd){bd=d;bi=i}}
  const b=1<<bi;if(bd<0){c++;m&=~(b|adj[bi])}else return c+Math.max(1+fit(adj,m&~(b|adj[bi])),fit(adj,m&~b))}return c}
const guess=(me,op)=>{const s=me&op;return 10*(bits(me&~s)-bits(op&~s))};
function think(adj,me,op,level,ms=450,rev=false){
  const opA=(op,i)=>op&~(rev?1<<i:1<<i|adj[i]),meA=(me,i)=>me&~(rev?1<<i|adj[i]:1<<i); // masks after colouring land i
  const mv=list(me);if(!mv.length)return-1;
  const rnd=()=>Math.random();
  if(level==='easy'&&rnd()<.75)return mv[rnd()*mv.length|0];
  const greedy=mv.map(i=>({i,s:-guess(opA(op,i),meA(me,i))+rnd()*(level==='hard'?1:34)})).sort((a,b)=>b.s-a.s);
  if(level!=='hard')return greedy[0].i;
  const N=1<<17,tm=new Int32Array(N),to=new Int32Array(N),tv=new Int16Array(N),td=new Int8Array(N).fill(-1),tf=new Int8Array(N),tb=new Int8Array(N);
  const end=Date.now()+ms;let n=0,stop=false;
  function go(me,op,dep,a,b){
    if(rev){if(!(me&op)){const d=fit(adj,me)-fit(adj,op);return d>0?1000+d:-1000+d}}
    else{let near=0;for(let m=me;m;){const b=m&-m;m^=b;near|=b|adj[31-Math.clz32(b)]}
    if(!(near&op)){const d=bits(me)-bits(op);return d>0?1000+d:-1000+d}} // nobody can block anybody any more: just count
    if(dep<=0)return guess(me,op)+5;
    if(!(++n&1023)&&Date.now()>end){stop=true;return 0}
    const h=(Math.imul(me,0x9e3779b1)^Math.imul(op,0x85ebca6b));const k=(h^h>>>15)&N-1;let first=-1;
    if(td[k]>=0&&tm[k]===me&&to[k]===op){first=tb[k];const v=tv[k];if(td[k]>=dep||Math.abs(v)>900){if(tf[k]===0||tf[k]===1&&v>=b||tf[k]===2&&v<=a)return v}}
    const ms=[];let quiet=false;
    for(let m=me;m;){const bit=m&-m;m^=bit;const i=31-Math.clz32(bit),o2=opA(op,i),m2=meA(me,i);
      if(o2===op&&m2===(me&~bit)){if(quiet)continue;quiet=true} // moves that change nothing else are all alike
      ms.push([i,i===first?1e4:-guess(o2,m2)])}
    ms.sort((x,y)=>y[1]-x[1]);
    let best=-9999,bi=-1,a0=a;
    for(const[i]of ms){const v=-go(opA(op,i),meA(me,i),dep-1,-b,-a);if(stop)return 0;if(v>best){best=v;bi=i}if(v>a)a=v;if(a>=b)break}
    tm[k]=me;to[k]=op;tv[k]=best;td[k]=dep;tb[k]=bi;tf[k]=best>=b?1:best<=a0?2:0;return best;
  }
  let pick=greedy[0].i,order=greedy.map(g=>g.i);
  for(let dep=1;dep<32&&!stop;dep++){
    let a=-9999,bi=-1;
    for(const i of order){const v=-go(opA(op,i),meA(me,i),dep-1,-9999,-a);if(stop)break;if(v>a){a=v;bi=i}}
    if(!stop){pick=bi;order=[bi,...order.filter(i=>i!==bi)];if(Math.abs(a)>900)break}
  }
  return pick;
}

import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---- painted textures, drawn once ----
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function grain(g, x, y, w, h, base, dark, light, vertical) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = base; g.fillRect(x, y, w, h);
  const L = vertical ? h : w, S = vertical ? w : h;
  for (let i = 0; i < S * 0.9; i++) { const s = rnd(0, S), a = rnd(0.03, 0.17), amp = rnd(1, 7), ph = rnd(0, 6), f = rnd(0.004, 0.012); g.strokeStyle = Math.random() < 0.62 ? dark : light; g.globalAlpha = a; g.lineWidth = rnd(0.6, 2.6); g.beginPath(); for (let l = 0; l <= L; l += 12) { const o = s + Math.sin(l * f + ph) * amp; vertical ? g.lineTo(x + o, y + l) : g.lineTo(x + l, y + o); } g.stroke(); }
  g.restore(); g.globalAlpha = 1;
}
function tableTex() { return canvasTex(1536, 1536, (g, W, H) => { const n = 6, ph = H / n; for (let i = 0; i < n; i++) { const b = ['#4a3627', '#524030', '#443224', '#55412f', '#483426', '#4e3b2b'][i]; grain(g, 0, i * ph, W, ph, b, '#1a110b', '#8d7052', false); const s = g.createLinearGradient(0, i * ph, 0, (i + 1) * ph); s.addColorStop(0, 'rgba(255,222,180,.16)'); s.addColorStop(0.05, 'rgba(0,0,0,0)'); s.addColorStop(0.93, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = s; g.fillRect(0, i * ph, W, ph); g.fillStyle = '#140b06'; g.fillRect(0, (i + 1) * ph - 5, W, 5); const jx = [430, 1120, 760, 260, 1290, 620][i]; g.fillRect(jx, i * ph, 4, ph); for (const q of [-26, 30]) for (const r of [0.22, 0.78]) { g.fillStyle = '#17110d'; g.beginPath(); g.arc(jx + q, (i + r) * ph, 7, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,220,170,.35)'; g.beginPath(); g.arc(jx + q - 2, (i + r) * ph - 2, 2.4, 0, TAU); g.fill(); } } 

  // Worn oak. The grain bends around knots, with scoring marks cut through the finish.
  for(let i=0;i<1950;i++){
    const y=rnd(460,1080), x=rnd(280,1130), span=rnd(30,480);
    g.beginPath();
    for(let j=0;j<32;j++){
      const u=x+j*span/32;
      let drift=1.9*Math.sin(.04*u+y*.27)+2*Math.sin(.013*u+y*.053);
      for(const [a,b] of [[583,839],[978,666],[782,962]]){
        const dy=y-b;drift+=dy*1.7*Math.exp(-(((u-a)/74)**2+(dy/27)**2));
      }
      g.lineTo(u,y+drift);
    }
    g.strokeStyle=i%3?'rgba(19,6,2,.18)':'rgba(250,182,104,.13)';
    g.lineWidth=rnd(.4,1.9);g.stroke();
  }
  function cut(x,y,dx,dy,w){
    for(const offset of [1.6,0]){
      g.fillStyle=offset?'#dda06492':'#160905e0';g.beginPath();
      g.moveTo(x,y+offset);g.lineTo(x+dx*.54+w,y+dy*.52+offset+w*.4);
      g.lineTo(x+dx,y+dy+offset);g.lineTo(x+dx*.47-w,y+dy*.48+offset-w*.4);g.fill();
    }
  }
  for(let i=0;i<200;i++)cut(rnd(380,1160),rnd(490,1090),rnd(-36,56),rnd(-15,20),rnd(.1,.75));
  g.save();g.translate(544,672);g.rotate(-.18);
  for(let i=0;i<4;i++)cut(i*12,rnd(-4,2),rnd(-6,4),rnd(42,54),2.1);
  cut(-13,40,69,-36,2.3);g.restore();
  for(const [x,y] of [[964,862],[579,603]]){
    for(let i=0;i<35;i++){
      g.strokeStyle='rgba(21,5,1,.064)';g.lineWidth=rnd(1,6);g.beginPath();
      const a=rnd(0,TAU);g.arc(x,y,rnd(70,81),a,a+rnd(.3,2.6));g.stroke();
    }
  }

}); }
function staveTex() { return canvasTex(2048, 512, (g, W, H) => { const n = 14, w = W / n; for (let i = 0; i < n; i++) { grain(g, i * w, 0, w, H, ['#7d5633', '#6f4b2c', '#875f38', '#744f2e'][i % 4], '#2f1a0c', '#d79a55', true); const s = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); s.addColorStop(0, 'rgba(0,0,0,.62)'); s.addColorStop(0.09, 'rgba(255,210,150,.22)'); s.addColorStop(0.2, 'rgba(0,0,0,0)'); s.addColorStop(0.86, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = s; g.fillRect(i * w, 0, w, H); } }); }
function plainWood(rx, ry) { const t = canvasTex(512, 512, (g, W, H) => grain(g, 0, 0, W, H, '#75502f', '#2f1a0c', '#ab7d4b', false)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; }
function ironTex() { return canvasTex(512, 128, (g, W, H) => { g.fillStyle = '#6c6a68'; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(20,18,17,.16)' : 'rgba(215,205,195,.10)'; g.beginPath(); g.arc(rnd(0, W), rnd(0, H), rnd(1, 7), 0, TAU); g.fill(); } }); }
function boneTex() { return canvasTex(512, 512, (g, W, H) => { g.fillStyle = '#e2cfa4'; g.fillRect(0, 0, W, H); for (let i = 0; i < 420; i++) { g.fillStyle = Math.random() < 0.6 ? 'rgba(140,98,48,.055)' : 'rgba(255,248,225,.10)'; g.beginPath(); g.ellipse(rnd(0, W), rnd(0, H), rnd(4, 46), rnd(2, 16), rnd(0, 3), 0, TAU); g.fill(); } g.strokeStyle = 'rgba(96,62,28,.20)'; for (let i = 0; i < 16; i++) { g.lineWidth = rnd(0.6, 1.8); g.beginPath(); let x = rnd(0, W), y = rnd(0, H); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-40, 40); y += rnd(-40, 40); g.lineTo(x, y); } g.stroke(); } }); }
const numCache = {};
let numCount = 0;
function numTex(n, kind, light = false) { const k = n + kind + light; if (numCache[k]) return numCache[k]; if (n > 10 && ++numCount > 400) { for (const q in numCache) if (parseInt(q, 10) > 10) { numCache[q].dispose(); delete numCache[q]; } numCount = 0; } return numCache[k] = canvasTex(256, 256, (g) => { if (kind === 'coin') {
    mint(g, 120, false);
    g.translate(128, 128); g.scale(0.62, 0.62); g.translate(-128, -128);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; const s = n >= 1000 && n < 10000 ? n.toLocaleString('en-US') : String(n), one = n === 1; g.font = `900 ${[0, 208, 158, 128, 104, 92, 72, 62, 54][Math.min(8, s.length)]}px Cinzel, Georgia, serif`; g.lineWidth = 7; const y = 136; g.lineJoin = 'round';
  g.fillStyle = light ? '#150d16' : 'rgba(255,250,230,.75)'; g.fillText(s, 131, y + 5); // lit lower lip of the engraving
  g.fillStyle = one ? '#4d0605' : kind === 'coin' ? '#4a2c06' : '#2b1608'; g.fillText(s, 126, y - 3);
  const f = g.createLinearGradient(0, 50, 0, 210); one ? (f.addColorStop(0, light?'#ffb185':'#8c1210'), f.addColorStop(1, light?'#ff5946':'#d3271d')) : kind === 'coin' ? (f.addColorStop(0, '#3a2104'), f.addColorStop(1, '#6b4310')) : (f.addColorStop(0, light?'#ffffeb':'#2a1407'), f.addColorStop(1, light?'#ffdc91':'#5c3010')); g.strokeStyle = g.fillStyle = f; g.strokeText(s, 128, y); g.fillText(s, 128, y);
  if (s === '6' || s === '9') { g.fillRect(88, 222, 80, 10); } }); }

// A shared maker's mark, burned into the mug and struck around the coin.
function mint(g, radius, brand) {
  g.save();
  g.translate(128, 128);
  g.scale(radius / 100, radius / 100);
  function strike(ink, dy) {
    g.save();
    g.translate(0, dy);
    g.fillStyle = g.strokeStyle = ink;
    g.lineWidth = 2.5;
    for (const r of [81, 98]) {
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      g.rotate(TAU / 40);
      if (i % 5) g.fillRect(-1.6, 86, 3.2, 6);
      else {
        g.beginPath(); g.moveTo(0, 82); g.lineTo(5, 89);
        g.lineTo(0, 97); g.lineTo(-5, 89); g.fill();
      }
    }
    if (brand) {
      // Faceted skull inside a twenty-sided die.
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.stroke(new Path2D('M0 -70 L61 -35 V35 L0 70 L-61 35 V-35 Z M0 -70 L-48 30 H48 Z M-61 -35 L-26 -32 M61 -35 L26 -32 M0 70 V30'));
      g.fill(new Path2D('M-21 9 Q-25 -16 0 -16 Q25 -16 21 9 L13 14 V22 H-13 V14 Z M-16 0 L-4 4 Q-14 15 -16 0 M16 0 L4 4 Q14 15 16 0 M0 9 L-3 15 H3 Z'), 'evenodd');
    }
    g.restore();
  }
  strike(brand ? '#be874d' : '#fff1ae', 2);
  strike(brand ? '#250f06' : '#804409', 0);
  g.restore();
}

// ---- dice: hull of slightly shrunken faces, which bevels every edge ----
function faces(kind) {
  if (kind === 'd6') { const F = []; for (const ax of [0, 1, 2]) for (const s of [1, -1]) { const f = []; for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = s; p[(ax + 1) % 3] = a; p[(ax + 2) % 3] = b; f.push(V(...p)); } F.push(f); } return { F, r: 0.8, shrink: 0.86, num: 1.12 }; }
  if (kind === 'd8') { const F = []; for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) F.push([V(x, 0, 0), V(0, y, 0), V(0, 0, z)]); return { F, r: 1.5, shrink: 0.88, num: 0.8 }; }
  if (kind === 'd20') { const p = (1 + Math.sqrt(5)) / 2, v = []; for (const a of [1, -1]) for (const b of [p, -p]) { v.push(V(0, a, b), V(a, b, 0), V(b, 0, a)); } v.forEach((x) => x.normalize()); const F = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (v[i].distanceTo(v[j]) < 1.1 && v[j].distanceTo(v[k]) < 1.1 && v[i].distanceTo(v[k]) < 1.1) F.push([v[i], v[j], v[k]]); return { F, r: 1.62, shrink: 0.91, num: 0.6 }; }
  const top = V(0, 0, 1.06), bot = V(0, 0, -1.06), ring = [], h = 0.112; for (let i = 0; i < 10; i++) ring.push(V(Math.cos(i * TAU / 10), Math.sin(i * TAU / 10), i % 2 ? -h : h)); const F = [];
  for (let i = 0; i < 10; i += 2) F.push([top, ring[i], ring[(i + 1) % 10], ring[(i + 2) % 10]]); for (let i = 1; i < 10; i += 2) F.push([bot, ring[i], ring[(i + 1) % 10], ring[(i + 2) % 10]]); return { F, r: 1.3, shrink: 0.89, num: 0.72 };
}

// Surface textures are generated only for the equipped pair. Keep their random
// stream separate so switching a finish never consumes a gameplay roll.
function stream(seed) {
  return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
}
const gems = {
  garnet: ['#47091c','#bb2a37','#f79150','#ffc17a'],
  rime: ['#64b3dc','#d3f6ff','#ffffff','#6c9fb9'],
  jade: ['#03352b','#168463','#a0e1a3','#e7b857'],
  cinder: ['#14121b','#39353f','#ff6b18','#9e4930'],
  regent: ['#0a0e29','#312469','#9779eb','#ffcd62']
};
function gemstone(id) {
  const [dark,mid,high]=gems[id], random=stream(8923);
  return canvasTex(512,512,g=>{
    const bg=g.createLinearGradient(0,0,500,360);
    [dark,mid,dark,mid,dark].forEach((c,i)=>bg.addColorStop(i/4,c));
    g.fillStyle=bg; g.fillRect(0,0,512,512);
    if (id==='jade' || id==='garnet') {
      // Polished agate bands. Jade wraps around concentric eyes.
      for(let i=-180;i<740;i+=2) {
        g.beginPath();
        for(let x=0;x<=512;x+=5) {
          const y=i+38*Math.sin(x*.018+i*.013)+13*Math.cos(x*.04-i*.017)+2*Math.cos(x*.1);
          g.lineTo(x,y);
        }
        g.strokeStyle=i%46===0?high+'94':i%10?dark+'45':mid+'ad';
        g.lineWidth=i%46===0?1.5:3;g.stroke();
      }
      if(id==='jade')for(let i=0;i<14;i++){
        const x=random()*512,y=random()*512;
        for(let r=18+random()*50;r>1;r-=4){
          g.strokeStyle=random()>.6?high+'75':dark+'89';g.lineWidth=2;
          g.beginPath();g.ellipse(x,y,r,r*.64,.55,0,TAU);g.stroke();
        }
      }
    } else if(id==='regent'){
      for(let i=0;i<1150;i++){
        const x=random()*512,y=random()*512,r=random()**5*2+.35;
        g.fillStyle=i%6?'#d4d9ffb0':'#ffcf69';
        g.fillRect(x,y,r,r);
        if(i%29===0){g.fillRect(x-4,y,9,1);g.fillRect(x,y-5,1,11);}
      }
    } else {
      for(let i=0;i<160;i++){
        const x=random()*512,y=random()*512;
        g.fillStyle=(i%2?dark:mid)+'4f';
        g.beginPath();g.moveTo(x,y);g.lineTo(x+random()*135,y-55);g.lineTo(x-30,y+random()*130);g.fill();
      }
      g.shadowColor=high;g.shadowBlur=id==='cinder'?8:1;
      for(let i=0;i<26;i++){
        let x=random()*512,y=random()*512;
        g.beginPath();g.moveTo(x,y);
        for(let j=0;j<5;j++){x+=random()*68-34;y+=random()*44;g.lineTo(x,y);}
        g.lineWidth=random()*2.5+.5;g.strokeStyle=high+'c0';g.stroke();
      }
    }
  });
}
function surface(id) {
  if (id==='oak') return tableTex();
  const random=stream(245);
  const texture=canvasTex(1536,1536,g=>{
    g.translate(768,768);
    const path=(p,c,w=1)=>{g.lineWidth=w;g.strokeStyle=c;g.stroke(new Path2D(p));};
    const ring=(x,y,r,c,w)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.lineWidth=w;g.strokeStyle=c;g.stroke();};
    const grad=g.createRadialGradient(0,0,62,0,0,720);
    const colors={felt:['#215948','#071c18'],chart:['#bc925f','#604329'],hide:['#833729','#260d12'],slate:['#455565','#101622'],royal:['#332436','#0d0b17']}[id];
    grad.addColorStop(0,colors[0]);grad.addColorStop(1,colors[1]);g.fillStyle=grad;g.fillRect(-768,-768,1536,1536);
    const img=g.getImageData(0,0,1536,1536),data=img.data;
    for(let i=0;i<data.length;i+=4){
      const grit=(random()-.5)*(id==='felt'?35:21);
      data[i]+=grit;data[i+1]+=grit;data[i+2]+=grit;
    }
    g.putImageData(img,0,0);
    const brass='#d7a75a';
    if(id==='felt'||id==='hide'){
      for(let i=0;i<11000;i++){
        g.fillStyle=i%2?'#0d0b0950':'#fff5c127';
        g.fillRect(random()*1536-768,random()*1536-768,id==='felt'?1:3,id==='felt'?4:2);
      }
      for(const sign of [-1,1]){
        g.save();g.scale(sign,1);
        const border='M335 -770 V-220 Q335 -152 410 -152 H780 M335 770 V220 Q335 152 410 152 H780';
        if(id==='felt'){
          path(border,'#271a18',52);path(border,'#73472a',42);
          g.setLineDash([8,7]);path(border,'#eacb93',2.6);g.setLineDash([]);
          for(let i=-1;i<2;i++){
            const y=i*56;
            path('M382 '+(y-20)+'l14 20 -14 20 -14 -20Z','#cda866',3);
            path('M382 '+(y-10)+'l6 10 -6 10 -6 -10Z','#dabb77',2);
          }
        }else{
          for(const dx of [0,12,54]){ring(0,0,367+dx,'#2b1110',6);ring(0,0,369+dx,'#d69152',2);}
          for(let i=0;i<48;i++){
            g.rotate(TAU/48);
            path('M381 0 Q401 -36 418 0 Q401 36 381 0Z','#3a1211',6);
            path('M382 0 Q402 -36 419 0 Q402 36 382 0Z','#e1a45a',2);
            ring(400,0,4,brass,3);
          }
        }
        g.restore();if(id==='hide')break;
      }
    } else if(id==='chart'){
      g.rotate(-.25);
      for(let i=-10;i<=10;i++){
        path('M'+i*80+' -768v1536 M-768 '+i*80+'h1536','#49250f51',1.5);
      }
      for(const sign of [-1,1]){
        g.save();g.scale(sign,sign);
        g.beginPath();g.moveTo(780,-760);
        for(let y=-760;y<=760;y+=7)g.lineTo(389+66*Math.cos(y*.017)+34*Math.sin(y*.044)+random()*25,y);
        g.lineTo(780,760);g.fillStyle='#305b5999';g.fill();g.strokeStyle='#502e1d';g.lineWidth=4;g.stroke();g.restore();
      }
      for(const [cx,cy] of [[255,-131],[-285,150],[-203,-222]]){
        for(let i=0;i<7;i++){
          const x=cx+random()*95-42, y=cy+random()*56-27;
          g.save();g.translate(x,y);
          path('M-15 7L0 -13L14 7M0 -13L5 4M-3 -7L3 -5','#593316ad',2);
          g.restore();
        }
      }
      for(let i=0;i<125;i++){
        const x=(445+random()*220)*(i%2?1:-1), y=random()*850-425;
        path('M'+x+' '+y+'q6 7 12 0q6 7 12 0','#212d274f',1.8);
      }
      g.save();g.translate(-311,-155);
      for(const r of [53,64,70])ring(0,0,r,'#512e1e',2);
      for(let j=0;j<8;j++){
        g.rotate(TAU/8);const h=j%2?96:58;
        g.fillStyle='#4b2619';g.fill(new Path2D('M0 0L-14 14L0 '+h+'Z'));
        path('M0 0L14 14L0 '+h+'Z','#4b2619',2);
      }
      g.restore();g.setLineDash([10,9]);path('M-570 55 Q-316 265 -66 180 T299 126','#6c2316',4);g.setLineDash([]);
      path('M280 106l38 40 M318 106l-38 40','#7f231a',8);
    } else if(id==='slate'){
      for(let i=0;i<52;i++){
        let x=random()*1536-768,y=random()*1536-768;
        g.beginPath();g.moveTo(x,y);
        for(let j=0;j<15;j++){x+=random()*55-4;y+=random()*70-25;g.lineTo(x,y);}
        g.strokeStyle='#0c182b8a';g.lineWidth=5;g.stroke();g.translate(0,2);
        g.strokeStyle=i%6?'#85c6dc6f':'#d8f6ffdb';g.lineWidth=1.5;g.stroke();g.translate(0,-2);
      }
      for(const sign of [-1,1]){
        g.save();g.scale(sign,sign);g.translate(370,-50);
        for(let j=0;j<6;j++){g.rotate(TAU/6);path('M0 0V-79 M-21 -68L0 -47L21 -68 M-15 -44L0 -29L15 -44','#bde9fe91',4);}
        g.restore();
      }
    } else {
      for(let i=0;i<24;i++){
        g.rotate(TAU/24);
        g.fillStyle=i%2?'#95593236':'#00000035';
        g.fill(new Path2D('M0 0L800 -105V105Z'));
        path('M240 0L380 -41L470 0L380 41Z',brass,3);
        path('M310 0L380 -22L426 0L380 22Z','#edc57e',2);
        g.fillStyle=i%2?'#bb8646':'#7e4e3c';g.fill(new Path2D('M337 0L380 -11L411 0L380 11Z'));
      }
      for(const r of [238,245,475,482])ring(0,0,r,brass,2);
    }
  });
  texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;
  texture.repeat.set(1.78,1.78); texture.offset.set(-.39,-.39);
  return texture;
}

function makeDie(kind, bone) {
  const g = new THREE.Group(); g.sides = [];
  if (kind === 'coin') {
    const gold = new THREE.MeshStandardMaterial({ color: '#e8b040', metalness: 0.42, roughness: 0.36 }), rim = new THREE.MeshStandardMaterial({ color: '#c98f2a', metalness: 0.5, roughness: 0.4 });
    const prof = [[0, 0.09], [0.8, 0.09], [0.84, 0.13], [0.98, 0.13], [1.02, 0.08], [1.02, -0.08], [0.98, -0.13], [0.84, -0.13], [0.8, -0.09], [0, -0.09]].reverse().map(([x, y]) => new THREE.Vector2(x, y)); const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), gold); body.castShadow = body.receiveShadow = true; g.add(body);
    for (let i = 0; i < 60; i++) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.035), rim); const a = i * TAU / 60; n.position.set(Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02); n.rotation.y = -a; g.add(n); }
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.04), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = s * 0.134; m.rotation.x = -s * Math.PI / 2; g.add(m); g.sides.push({ n: V(0, s, 0), up: V(0, 0, -s), m }); } g.rest = 0.13; return g;
  }
  const { F, r, shrink, num } = faces(kind), pts = []; g.sides = F.map((f) => { const c = f.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(f.length); const n = V(0, 0, 0).crossVectors(f[1].clone().sub(f[0]), f[2].clone().sub(f[0])).normalize(); if (n.dot(c) < 0) n.negate(); f.forEach((p) => pts.push(c.clone().lerp(p, shrink).multiplyScalar(r))); const up = f[0].clone().sub(c); up.addScaledVector(n, -up.dot(n)).normalize(); if (kind === 'd6') up.copy(f[0].clone().add(f[1]).multiplyScalar(0.5).sub(c).normalize()); return { n, up, c: c.multiplyScalar(r) }; });
  g.vertices=pts;
  const geo = new ConvexGeometry(pts); const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2), nn = geo.attributes.normal; for (let i = 0; i < pos.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i)); const [a, b] = ax > ay && ax > az ? [pos.getY(i), pos.getZ(i)] : ay > az ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)]; uv[i * 2] = a * 0.3 + 0.5; uv[i * 2 + 1] = b * 0.3 + 0.5; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // Batch the bevel triangles separately so brass catches the light during a spin.
  const ivory = [], edges = [], normal = V(0, 0, 0);
  for (let i = 0; i < pos.count; i += 3) {
    normal.fromBufferAttribute(nn, i);
    const face = g.sides.some(s => normal.dot(s.n) > 0.9999);
    (face ? ivory : edges).push(i, i + 1, i + 2);
  }
  geo.setIndex(ivory.concat(edges));
  geo.addGroup(0, ivory.length, 0);
  geo.addGroup(ivory.length, edges.length, 1);
  const body = new THREE.Mesh(geo, [
    new THREE.MeshPhysicalMaterial({ map: bone, roughness: 0.45, clearcoat: 0.22, clearcoatRoughness: 0.35 }),
    new THREE.MeshStandardMaterial({ map: bone, color:'#c1a077', metalness: 0, roughness:.55 })
  ]); g.shell=body.material; body.castShadow = body.receiveShadow = true; g.add(body);
  g.sides.forEach((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(num * r, num * r), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); const z = s.n, x = V(0, 0, 0).crossVectors(s.up, z).normalize(), y = V(0, 0, 0).crossVectors(z, x); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(s.c).addScaledVector(z, 0.006); if (kind === 'd10') m.position.addScaledVector(s.up, -0.06 * r); g.add(m); s.m = m; });
  g.rest = g.sides[0].c.dot(g.sides[0].n); return g;
}
function makeMug() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ map: staveTex(), color:'#bf8b68', roughness: 0.66 }), iron = new THREE.MeshStandardMaterial({ map: ironTex(), metalness: 0.55, roughness: 0.5, color: '#cfc9c2' }), dark = new THREE.MeshStandardMaterial({ color: '#1a0f08', roughness: 1, side: THREE.BackSide });
  const rimW = new THREE.MeshStandardMaterial({ map: plainWood(1, 0.3), roughness: 0.7 }), hand = new THREE.MeshStandardMaterial({ map: plainWood(1, 0.5), roughness: 0.66 });
  const R0 = 1.62, R1 = 1.3, H = 2.7, at = (y) => lerp(R0, R1, y / H), add = (m) => { m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const side = add(new THREE.Mesh(new THREE.CylinderGeometry(R1, R0, H, 14 * 4, 1, true), wood)); side.position.y = H / 2;
  const inn = new THREE.Mesh(new THREE.CylinderGeometry(R1 - 0.12, R0 - 0.12, H - 0.15, 40, 1, true), dark); inn.position.y = H / 2 - 0.05; g.add(inn);
  const lip = add(new THREE.Mesh(new THREE.TorusGeometry(R0 - 0.06, 0.075, 12, 64), rimW)); lip.rotation.x = Math.PI / 2; lip.position.y = 0.06;
  const cap = add(new THREE.Mesh(new THREE.CylinderGeometry(R1 - 0.02, R1 - 0.02, 0.08, 56), new THREE.MeshStandardMaterial({ map: tableTex(), roughness: 0.8, color: '#d9b48c' }))); cap.position.y = H - 0.02; const cr = add(new THREE.Mesh(new THREE.TorusGeometry(R1 - 0.03, 0.065, 12, 64), rimW)); cr.rotation.x = Math.PI / 2; cr.position.y = H;
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(2.28, 2.28),
    new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, g => mint(g, 124, true)), transparent: true }));
  stamp.rotation.x = -Math.PI / 2;
  stamp.position.y = H + 0.024;
  g.add(stamp); stamp.rotation.z=.5;
  for (const y of [0.48, 2.12]) { const b = add(new THREE.Mesh(new THREE.CylinderGeometry(at(y + 0.17) + 0.045, at(y - 0.17) + 0.045, 0.34, 64, 1, true), iron)); b.position.y = y; for (const e of [-0.17, 0.17]) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(at(y + e) + 0.03, 0.03, 8, 64), iron)); t.rotation.x = Math.PI / 2; t.position.y = y + e; } for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.2, s = add(new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), iron)); s.position.set(Math.cos(a) * (at(y) + 0.05), y, Math.sin(a) * (at(y) + 0.05)); } }
  const path = new THREE.CatmullRomCurve3([V(at(2.1) - 0.05, 2.1, 0), V(at(2.1) + 0.5, 2.16, 0), V(at(1.3) + 0.82, 1.35, 0), V(at(0.5) + 0.5, 0.5, 0), V(at(0.5) - 0.05, 0.52, 0)]); add(new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.155, 16), hand)); const outer = new THREE.Group(); g.rotation.y = -0.5; outer.add(g); return outer;
}

export function createRoller(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: !!opts.still }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0805'); scene.fog = new THREE.Fog('#0d0805', 13, 22);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); const look = V(0, 0.7, 0); const camHome = V(0, 9.3, 6.6), camHigh = V(0, 11.4, 2.5);
  // small warm environment so metal has something to reflect
  { const env = new THREE.Scene(); env.background = new THREE.Color('#1a100a'); const pl = (c, i, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); env.add(m); }; pl('#ffb25a', 14, -5, 5, 3, 1.5); pl('#ff8a3a', 7, 6, 3, -3, 1.2); pl('#7f93c8', 1.8, 2, 7, 7, 2.2); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.06).texture; scene.environmentIntensity = 0.8; pm.dispose(); }
  const table = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshStandardMaterial({ map: tableTex(), roughness: 0.78 })); table.rotation.x = -Math.PI / 2; table.rotation.z = 0.1; table.receiveShadow = true; scene.add(table);
  const key = new THREE.SpotLight('#ffd6a3', 400, 30, 0.62, 0.75, 1.8); key.position.set(-4.6, 9.5, 2.6); key.target.position.set(0, 0, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; scene.add(key, key.target);
  const rimL = new THREE.PointLight('#ff8a45', 22, 16, 1.8); rimL.position.set(5.4, 2.6, -4); const fill = new THREE.HemisphereLight('#8f9cc4', '#3a2010', 0.42); const doom = new THREE.DirectionalLight('#889bcf', 0); doom.position.set(1.5, 3.2, 6); scene.add(rimL, fill, doom);
  const bone = boneTex(), dice = {}; ['d6', 'd8', 'd10', 'd20', 'coin'].forEach((k) => { dice[k] = makeDie(k, bone); dice[k].visible = false; scene.add(dice[k]); }); const mug = makeMug(); mug.visible = false; scene.add(mug);
  // Ground the moving piece with a penumbra that softens as it lifts.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, g => {
      const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      fade.addColorStop(0, '#100600'); fade.addColorStop(0.5, '#100600ad'); fade.addColorStop(1, '#10060000');
      g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    }), transparent: true, depthWrite: false
  }));
  shade.rotation.x = -Math.PI / 2;
  shade.renderOrder = -1;
  scene.add(shade);

  const identity=new THREE.Quaternion(), across=V(.2,0,1).normalize(), down=V(0,0,0), inverse=new THREE.Quaternion();
  function support(d){
    down.set(0,-1,0).applyQuaternion(inverse.copy(d.quaternion).invert());
    let h=0;
    for(const p of d.vertices)h=Math.max(h,p.dot(down));
    return h;
  }

  let finishId='bone', boardId='oak', paint=bone;
  const bright=()=>finishId!=='bone' && finishId!=='rime';
  function setLook(die='bone', board='oak') {
    if(board!==boardId) {
      const previous=table.material.map;
      table.material.map=surface(board);previous.dispose();boardId=board;
      table.rotation.z=board==='oak'? .10:0;
      table.material.roughness=board==='royal'? .39:board==='hide'? .55:.78;
    }
    if(die===finishId)return;
    if(paint!==bone)paint.dispose();
    finishId=die;paint=die==='bone'?bone:gemstone(die);
    for(const d of Object.values(dice)){
      if(!d.shell)continue;
      const [face,edge]=d.shell;
      face.map=paint;face.roughness=die==='bone'? .45:.31;
      face.clearcoat=die==='bone'? .22:.58;
      edge.map=die==='bone'?bone:null;
      edge.color.set(die==='bone'?'#c1a077':gems[die][3]);
      edge.metalness=die==='bone'?0:.52;
      edge.roughness=die==='bone'? .55:.32;edge.needsUpdate=true;
      for(const side of d.sides)if(side.pip!=null){
        side.m.material.map=numTex(side.pip,'die',bright());
      }
    }
  }
  const dustN = 24, dp = new Float32Array(dustN * 3), dv = []; const dustG = new THREE.BufferGeometry(); dustG.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const dustM = new THREE.PointsMaterial({ size: 0.105, map: canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,226,180,1)'); r.addColorStop(0.24, '#ffe3a5'); r.addColorStop(1, 'rgba(255,142,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, opacity: 0 }); const dust = new THREE.Points(dustG, dustM); dust.frustumCulled = false; scene.add(dust);
  const puff = (x, z, r, pow) => {
    if (calm) return;
    const edge = S.kind === 'd20' ? 1.32 : 0.97;
    for (let i = 0; i < dustN; i++) {
      const a = rnd(0, TAU), radius = Math.max(edge, r) * rnd(0.84, 1.14);
      const speed = rnd(0.6, 3.8) * pow;
      dp[i * 3] = x + Math.cos(a) * radius;
      dp[i * 3 + 1] = 0.05;
      dp[i * 3 + 2] = z + Math.sin(a) * radius;
      dv[i] = V(Math.cos(a) * speed, rnd(0.3, 2.1) * pow, Math.sin(a) * speed);
    }
    dustM.opacity = Math.min(1, pow * 1.4);
  };
  const S = { mode: 'idle', n: 10, kind: 'd10', value: 1, t: 0, held: 0, lift: 0, liftTo: 0, shake: 0, red: 0, redTo: 0, done: null, knocks: [] };
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const useMug = () => S.n <= 3, kindFor = (n) => (n <= 2 ? 'coin' : n <= 6 ? 'd6' : n <= 8 ? 'd8' : n <= 10 ? 'd10' : 'd20');
  function label(d, n, v) { const top = d.top = Math.floor(Math.random() * d.sides.length); const bag = []; if (n > 20) while (bag.length < d.sides.length * 2) bag.push(2 + Math.floor(Math.random() * (Math.min(n, 999) - 1))); else while (bag.length < d.sides.length * 2) for (let i = 1; i <= n; i++) bag.push(i); const rest = bag.filter((x) => n <= 3 || x !== v).sort(() => Math.random() - 0.5); d.sides.forEach((s, i) => { const val = d.kindCoin ? 0 : i === top ? v : rest.pop() || 1; s.pip = val; s.m.material.map = numTex(S.kind === 'coin' ? (i === top ? v : 3 - v) : val, S.kind === 'coin' ? 'coin' : 'die', S.kind !== 'coin' && bright()); s.m.material.needsUpdate = true; }); }
  function restQuat(d, yaw) { const s = d.sides[d.top]; const x = V(0, 0, 0).crossVectors(s.up, s.n).normalize(), up = V(0, 0, 0).crossVectors(s.n, x); const m = new THREE.Matrix4().makeBasis(x, up, s.n).invert(); const q = new THREE.Quaternion().setFromRotationMatrix(m); const flat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2); return new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).multiply(flat).multiply(q); }
  function setCeiling(n) { S.done = null; dustM.opacity = 0; S.lethal = false; S.n = n; S.kind = kindFor(n); Object.entries(dice).forEach(([k, d]) => { d.visible = k === S.kind; }); mug.visible = useMug(); S.mode = 'ready'; S.held = 0; S.lift = S.liftTo = 0; S.auto = null; S.redTo = 0; const d = dice[S.kind]; label(d, n, n); d.q1 = restQuat(d, 0.16); d.quaternion.copy(d.q1); d.position.set(0, d.rest, 0); if (useMug()) { mug.position.set(0, 0, 0); mug.rotation.set(0, 0, 0); d.visible = false; } }
  function hold() { if (S.mode !== 'ready') return; S.mode = 'shake'; S.t = 0; S.held = 0; S.red = S.redTo = 0; }
  // value is decided by the game before anything moves; this only performs it
  function release(value, vx = 0, vy = -1, quick = false, lethal = value === 1) { S.lethal = lethal; if (S.mode !== 'shake' && S.mode !== 'ready') return Promise.resolve(); S.quick = quick; S.red = S.redTo = 0; S.knocks = []; const d = dice[S.kind]; S.value = value; label(d, S.n, value); S.t = 0; S.p0 = (useMug() ? mug : d).position.clone(); if (useMug()) { S.mode = 'slam'; d.q1 = restQuat(d, rnd(-0.3, 0.3)); d.quaternion.copy(d.q1); d.position.set(0, d.rest, 0); d.visible = false; } else { S.mode = 'throw'; const sp = clamp(Math.hypot(vx, vy), 0.6, 2.2); S.dur = quick ? (S.n > 10 ? 0.42 : 0.52) : 1.05 + sp * 0.28; d.q1 = restQuat(d, rnd(-0.28, 0.28)); const dir = clamp(vx, -1.2, 1.2); S.path = { x: rnd(-0.35, 0.35), z: rnd(-0.1, 0.3), wall: dir }; S.axis = V(-1, rnd(-0.25, 0.25), -dir * 0.9 + rnd(-0.2, 0.2)).normalize(); S.spin = quick ? 3.2 * Math.PI : (5.5 + sp * 2.6) * Math.PI;
      S.floor0=support(d);
      S.bank=clamp(dir+(dir<0?-.48:.48),-1.07,1.07);
      S.turn=new THREE.Quaternion().setFromAxisAngle(S.axis,S.spin).multiply(d.q1);
      S.correction=d.quaternion.clone().multiply(S.turn.invert());
      S.fix=new THREE.Quaternion(); } return new Promise((r) => { S.done = r; }); }
  function peek(f) { if (S.mode === 'peek' && (S.auto === null || S.auto === undefined)) S.liftTo = clamp(f, 0, 1); }
  function whip() { if (S.mode === 'peek') { S.auto = S.lift; } } // a tap pulls the mug straight off
  const bounceY = (t) => { const b = [[0, 0.34, 2.5], [0.34, 0.58, 0.95], [0.58, 0.74, 0.36], [0.74, 0.84, 0.1]]; for (const [a, e, h] of b) if (t < e) { const u = (t - a) / (e - a); return a === 0 ? null : h * 4 * u * (1 - u); } return 0; };
  const hits = [0.34, 0.58, 0.74, 0.84];
  function step(dt) {
    S.t += dt; const d = dice[S.kind], T = performance.now() / 1000;
    key.intensity = 265 * (1 + 0.035 * Math.sin(T * 9.1) + 0.03 * Math.sin(T * 5.3 + 1)) * lerp(1, 0.38, S.red); rimL.intensity = 9 * (1 + 0.1 * Math.sin(T * 7.7)); S.red += (S.redTo - S.red) * Math.min(1, dt * 7); doom.intensity = .55 * S.red; { d.sides.forEach((s) => { s.m.material.emissiveIntensity = 0; }); const m = d.sides[d.top || 0].m.material; m.emissive.set('#f43918'); m.emissiveIntensity = S.lethal && S.mode === 'shown' ? S.red * .34 : 0; m.emissiveMap = m.map; }
    if (S.mode === 'shake') { S.held += dt; const a = Math.min(1, S.held * 3), o = useMug() ? mug : d; const jx = Math.sin(T * 41) * 0.11 + Math.sin(T * 27) * 0.08, jz = Math.cos(T * 36) * 0.09; o.position.set(jx * a, lerp(o === mug ? 0 : d.rest, o === mug ? 0.85 : 1.9, a) + Math.sin(T * 33) * 0.12 * a, (o === mug ? 0 : 0.9 * a) + jz * a); if (o === mug) mug.rotation.set(Math.sin(T * 38) * 0.11 * a, 0, Math.cos(T * 31) * 0.13 * a); else { d.rotateX(dt * 9 * a); d.rotateY(dt * 7 * a); } if (opts.onRattle && Math.random() < dt * 16) opts.onRattle(); }
    if (S.mode === 'throw') { 
      // Each strike spends some spin and redirects the next hop. Keep the
      // original normalized strike times and the game's chosen final face.
      const t = Math.min(1, S.t / S.dur), p = S.path;
      const u = Math.min(1,t/.34), bank = S.bank;
      const arc = (a,b) => Math.sin(Math.PI*clamp((t-a)/(b-a),0,1));
      const swing = arc(0,.58), skip = arc(.34,.84);
      const go = 1 - (1-t)**2;
      let y = bounceY(t);
      if (y === null) y = (S.p0.y - S.floor0)*(1-u) + (S.quick ? 4.6 : 3.1)*u*(1-u);
      const amp = calm ? .2 : S.quick ? .68 : 1;
      const x = lerp(S.p0.x,p.x,go) + amp*bank*(1.02*swing - .51*skip);
      const z = lerp(S.p0.z,p.z,go) - amp*(1.02*arc(0,.64) - .31*arc(.34,.84));
      const leftover = (end) => Math.max(0,1-t/end);
      const phase = .39*leftover(.34) + .30*leftover(.58) + .22*leftover(.74) + .09*leftover(.84);
      const tip = clamp((t-.74)/.26,0,1);
      const rock = .24*Math.sin(tip*Math.PI*3)*(1-tip);
      d.quaternion.setFromAxisAngle(S.axis,S.spin*phase).multiply(d.q1);
      S.fix.copy(S.correction).slerp(identity,u*u*(3-2*u));
      d.quaternion.premultiply(S.fix);
      S.turn.setFromAxisAngle(across,bank*(1.4*swing-1.04*skip+.37*arc(.58,.84))+rock);
      d.quaternion.premultiply(S.turn);
      // Pivot on the lowest corner instead of letting the hull pass through the wood.
      const floor = support(d);
      d.position.set(x+rock*.41, floor + Math.max(0,y),z+rock*.22);
      hits.forEach((h, i) => { if (t >= h && !S.knocks[i]) { S.knocks[i] = 1; const pw = [1, 0.55, 0.3, 0.15][i]; puff(d.position.x, d.position.z, 0.6, pw); S.shake = Math.max(S.shake, pw * 0.12); opts.onKnock && opts.onKnock(pw); } }); if (t >= 1) { S.mode = 'shown'; S.knocks = []; finish(); } }
    if (S.mode === 'slam') { const t = Math.min(1, S.t / (S.quick ? 0.07 : 0.17)); mug.position.lerpVectors(S.p0, V(0, 0, 0), t * t); mug.rotation.set(mug.rotation.x * (1 - t), 0, mug.rotation.z * (1 - t)); if (t >= 1) { S.mode = 'peek'; S.lift = S.liftTo = 0; d.visible = true; puff(0, 0, 1.7, 1.3); S.shake = 0.2; opts.onKnock && opts.onKnock(1.3); S.auto = S.quick ? 0 : null; opts.onPeek && opts.onPeek(); } }
    if (S.mode === 'peek' || S.mode === 'shown') { if (useMug()) { if (S.auto !== null && S.auto !== undefined) { S.auto += dt / 0.42; S.liftTo = S.lift = Math.min(1, S.auto); } else S.lift += (S.liftTo - S.lift) * Math.min(1, dt * (S.mode === 'shown' ? 6 : 16)); const l = S.lift, th = Math.min(1, l / 0.7) * 1.12, up = Math.max(0, l - 0.66) / 0.34, R = 1.62; const twist=.62*Math.sin(l*2.6);
      mug.position.set(.45*l+up*up*1.35, R*Math.sin(th)+up*up*4.5, -R+R*Math.cos(th)-up*4.2);
      mug.rotation.set(-th,-twist,-.26*l,'YXZ'); if (S.mode === 'peek' && S.lift > 0.68) { S.mode = 'shown'; S.liftTo = 1; finish(); } } }
    if (dustM.opacity > 0) { for (let i = 0; i < dustN; i++) if (dv[i]) { dp[i * 3] += dv[i].x * dt; dp[i * 3 + 1] += dv[i].y * dt; dp[i * 3 + 2] += dv[i].z * dt; dv[i].multiplyScalar(1 - 2.6 * dt); } dustG.attributes.position.needsUpdate = true; dustM.opacity = Math.max(0, dustM.opacity - dt * 1.1); }
    const covered = useMug() && (!d.visible || S.lift < 0.35);
    const piece = covered ? mug : d;
    const height = Math.max(0, piece.position.y - (covered ? 0 : d.rest));
    shade.position.set(piece.position.x, 0.008, piece.position.z);
    shade.scale.setScalar((covered ? 5 : S.kind === 'd20' ? 4 : 3.3) + height);
    shade.material.opacity = 0.84 / (1 + height * 2);
    // Fade the surrounding ink only once the result is face up.
    const focus = S.mode === 'shown' ? clamp((1 - (S.z || 1)) / 0.07, 0, 1) : 0;
    d.sides.forEach((side, i) => {
      side.m.material.opacity = i === d.top ? 1 : 1 - focus * 0.5;
    });
    S.shake = calm ? 0 : S.shake * Math.pow(0.0008, dt); S.tilt = lerp(S.tilt === undefined ? (S.n > 10 ? 1 : 0) : S.tilt, S.n > 10 ? 1 : 0, Math.min(1, dt * 3)); cam.position.copy(camHome).lerp(camHigh, S.tilt).add(V(rnd(-1, 1) * S.shake, rnd(-1, 1) * S.shake, 0)); const zoom = S.mode === 'shown' ? 0.93 : 1; S.z = lerp(S.z || 1, zoom, Math.min(1, dt * 4)); cam.position.multiplyScalar(S.z); cam.lookAt(look);
  }
  function finish() { if (S.lethal) S.redTo = 1; opts.onLand && opts.onLand(S.value); const f = S.done; S.done = null; f && setTimeout(() => f(S.value), 0); }
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h > 1.25 ? 30 : 36; cam.updateProjectionMatrix(); }
  let last = performance.now(), raf = 0, slow = 0, frames = 0, prev = 0; const busy = () => !['ready', 'idle'].includes(S.mode) && !(S.mode === 'shown' && Math.abs(S.red - S.redTo) < 0.02 && dustM.opacity <= 0 && (!useMug() || S.lift > 0.995));
  const loop = (now) => { raf = requestAnimationFrame(loop); if (document.hidden || !canvas.offsetParent) { last = now; prev = 0; return; } const b = busy(); if (!b && now - last < 48) { prev = 0; return; } const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); renderer.render(scene, cam); if (b) { if (prev) { frames++; slow += now - prev; if (frames >= 30) { if (slow / frames > 95 && opts.onSlow) opts.onSlow(); frames = slow = 0; } } prev = now; } else prev = 0; };
  size(); const observer=new ResizeObserver(size); observer.observe(canvas); if (!opts.manual) raf = requestAnimationFrame(loop);
  return { setLook, destroy(){cancelAnimationFrame(raf);observer.disconnect();renderer.dispose();renderer.forceContextLoss();}, setCeiling, hold, release, peek, whip, state: S, usesMug: useMug, tick: (dt) => { step(dt); renderer.render(scene, cam); }, stop: () => cancelAnimationFrame(raf) };
}

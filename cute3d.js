// 내비서 웹앱 - 귀여운 모양의 3D 블록 디오라마 (플래너에서 가져옴). 귀여운 모양일 때만 three.js 를 불러 그린다
'use strict';
const Cute3D = (() => {
  const PS = () => Planner.state();
  let THREE = null, renderer = null, canvas = null, G = null, loading = null, wantScene = null, stageEl = null;
  function load() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (!loading) loading = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'; s.async = true;
      s.onload = () => ok(window.THREE); s.onerror = () => { loading = null; no(new Error('3D 를 불러오지 못했습니다')); }; document.head.appendChild(s);
    });
    return loading;
  }
  function init() {
    THREE = window.THREE;
    canvas = document.createElement('canvas'); canvas.id = 'cute3d'; canvas.setAttribute('aria-hidden', 'true'); document.body.appendChild(canvas);
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { canvas.remove(); canvas = null; return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const SH = innerWidth < 700 ? 1024 : 2048;
const BOX=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D(),col=new THREE.Color();
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const mat=o=>new THREE.MeshLambertMaterial(o||{});
const solid=mat(),glow=mat({emissive:0xffb52e,emissiveIntensity:0}),lampGlow=mat({emissive:0xffd45a,emissiveIntensity:0});
function Vox(){const L=[];
  const v={L,
    add(x,y,z,c,s){L.push([x,y,z,c,s||1]);return v},
    box(x,y,z,w,h,d,c){for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<d;k++)if(!i||!j||!k||i===w-1||j===h-1||k===d-1)v.add(x+i,y+j,z+k,c);return v},
    ball(cx,cy,cz,r,c,s){s=s||1;const n=Math.ceil(r/s);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(let k=-n;k<=n;k++){const d=Math.hypot(i,j,k)*s;if(d<=r&&d>r-s*1.5)v.add(cx+i*s,cy+j*s,cz+k*s,c,s)}return v},
    mesh(m,opt){const im=new THREE.InstancedMesh(BOX,m||solid,Math.max(1,L.length));im.count=L.length;
      L.forEach(([x,y,z,c,s],i)=>{dummy.position.set(x,y,z);dummy.scale.setScalar(s);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);col.setHex(c).offsetHSL(0,0,(rnd()-.5)*.07);im.setColorAt(i,col)});
      if(!opt||!opt.noShadow){im.castShadow=true;im.receiveShadow=true}
      im.userData.L=L;im.frustumCulled=false;return im}};
  return v}
const scenes={};
function makeScene(name){
  const scene=new THREE.Scene(),root=new THREE.Group(),cam=new THREE.OrthographicCamera(-1,1,1,-1,1,600);
  cam.position.set(0,62,100);cam.lookAt(0,4,0);scene.add(cam,root);
  const hemi=new THREE.HemisphereLight(0xffffff,0xb7c9a8,.72),sun=new THREE.DirectionalLight(0xfff3dd,.62);
  sun.position.set(-30,60,35);sun.castShadow=true;sun.shadow.mapSize.set(SH,SH);
  Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:180});sun.shadow.bias=-.0008;sun.shadow.radius=4;
  scene.add(hemi,sun);
  const clouds=[];
  for(let i=0;i<5;i++){const v=Vox();for(const[x,y,r]of[[0,0,2.2],[2.6,-.3,1.7],[-2.6,-.4,1.6],[1,1,1.5]])v.ball(x,y,0,r,0xffffff,.75);
    const c=v.mesh(mat({emissive:0x8899aa,emissiveIntensity:.35,transparent:true,opacity:.95}),{noShadow:true});cam.add(c);clouds.push(c)}
  return scenes[name]={scene,root,cam,hemi,sun,clouds,tick:[],frame:null};
}
function lamp(v,g,x,y,z){for(let i=0;i<5;i++)v.add(x,y+i,z,0x3d4a63,.7);g.add(x,y+5.2,z,0xfff1b0,1.6);v.add(x,y+6.3,z,0x3d4a63,1.9)}
function house(v,win,x,y,z,w,d,h,wall,roof){
  v.box(x,y,z,w,h,d,wall);
  const half=Math.ceil((w+2)/2);
  for(let r=0;r<half;r++){const x0=x-1+r,x1=x+w-r;for(let k=-1;k<=d;k++){v.add(x0,y+h+r,z+k,roof);if(x1!==x0)v.add(x1,y+h+r,z+k,roof)}
    for(let i=x0+1;i<x1;i++){v.add(i,y+h+r,z,wall);v.add(i,y+h+r,z+d-1,wall)}}
  const cx=x+Math.floor(w/2);
  for(let j=0;j<3;j++)v.add(cx,y+j,z+d-.35,0x8a5636);
  for(const wx of[x+1,x+w-2]){win.add(wx,y+2,z+d-.4,0xcfeaff);v.add(wx,y+1.15,z+d,0xffffff,.7)}
  win.add(x+w-.6,y+2,z+Math.floor(d/2),0xcfeaff);win.add(x-.4,y+2,z+Math.floor(d/2),0xcfeaff);
  const chim=[x+w-2,y+h+half+1,z+1];for(let j=y+h;j<chim[1];j++)v.add(chim[0],j,chim[2],0xa45b4a);
  v.add(chim[0],chim[1],chim[2],0x6d3d33,1.3);
  return chim;
}
function fir(v,x,y,z,n){v.add(x,y,z,0x7a5236);for(let l=0;l<n;l++){const r=(n-l)*.62+.2;for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++)if(Math.hypot(i,k)<=r)v.add(x+i*.85,y+1+l*1.1,z+k*.85,Math.hypot(i,k)>r-1&&rnd()<.35?0xffffff:0x2f7d5b,.95)}v.add(x,y+1+n*1.1,z,0xffffff)}

/* 오늘: 하늘섬 */
const trees=[],petals=[];
{
  const s=makeScene('today'),v=Vox(),win=Vox(),lg=Vox(),water=Vox(),R=17;
  const POND=[7,6],inPond=(x,z)=>Math.hypot(x-POND[0],(z-POND[1])*1.2);
  for(let x=-R;x<=R;x++)for(let z=-R;z<=R;z++){
    const d=Math.hypot(x,z);if(d>R)continue;const edge=d>R-1.6;
    if(inPond(x,z)<4.3){water.add(x,-.3,z,0x5cc4ee);v.add(x,-1,z,0x8a6a48)}
    else v.add(x,0,z,rnd()<.12?0xa8e063:0x97d957);
    if(edge)for(let y=1;y<=5;y++)v.add(x,-y,z,y<3?0x9a6b43:0x855a38);
    const depth=6+Math.floor((1-d/R)*9);for(let y=6;y<=depth;y++)if(d>R-(y-3)*1.55-1.6&&d<=R-(y-5)*1.55)v.add(x,-y,z,y>10?0x8d8f99:0x855a38);
    if(d<R-(5*1.55))v.add(x,-depth,z,0x8d8f99);
  }
  for(let a=0;a<Math.PI*2;a+=.19){const x=POND[0]+Math.cos(a)*4.7,z=POND[1]+Math.sin(a)*4;v.add(x,.55,z,0xb9bfc9,1.15)}
  for(const[x,z]of[[6,5],[8.5,7]]){v.add(x,.25,z,0x4caf50,1.3);v.add(x,1,z,0xff9ec4,.6)}
  const chim=house(v,win,-9,1,-9,8,7,5,0xfff0d8,0xe5484d);
  const path=[];for(let i=0;i<14;i++){const x=-5+Math.sin(i*.4)*1.8+i*.12,z=-1+i*1.3;path.push([x,z]);v.add(x,.55,z,0xcfd3da,1.2);v.add(x+1.25,.55,z+.4,0xbfc4cf,1)}
  for(let a=0;a<Math.PI*2;a+=.082){const x=Math.cos(a)*(R-.8),z=Math.sin(a)*(R-.8);if(z>13&&x>-6&&x<3)continue;const i=Math.round(a/.082);
    v.add(x,1,z,0xffffff,.55);if(i%2===0){v.add(x,1.55,z,0xffffff,.55);v.add(x,2.1,z,0xffffff,.55)}else v.add(x,1.45,z,0xffffff,.5)}
  lamp(v,lg,-8,1,4);lamp(v,lg,2,1,-3);
  const spots=[[10,-7],[-13,2],[2,-12],[13,3]];
  const blocked=(x,z)=>inPond(x,z)<5.8||(x>-11&&x<1&&z>-11&&z<0)||path.some(p=>Math.hypot(p[0]+.6-x,p[1]-z)<1.8)||spots.some(p=>Math.hypot(p[0]-x,p[1]-z)<2.2);
  const FC=[0xff6f91,0xffd23f,0xffffff,0xb98cff,0xff9642,0x6fb7ff];
  for(let i=0,n=0;i<900&&n<170;i++){const x=(rnd()-.5)*30,z=(rnd()-.5)*30;if(Math.hypot(x,z)>R-2.2||blocked(x,z))continue;n++;v.add(x,.8,z,0x55a845,.35);v.add(x,1.15,z,FC[n%6],.62)}
  for(const[x,z]of[[-13,-4],[-12,-7],[13,0],[12,2],[5,-7],[-2,13],[-13,7],[8,-11],[1,3],[12,11]]){v.ball(x,1.2,z,1.5,0x4fb257,.65);v.add(x+.5,2.6,z+.4,0xff6f91,.45)}
  s.root.add(v.mesh(),win.mesh(glow),lg.mesh(lampGlow),water.mesh(mat({transparent:true,opacity:.9})));
  spots.forEach(([x,z],i)=>{
    const g=new THREE.Group();g.position.set(x,.5,z);
    const trunk=Vox();for(let y=0;y<5;y++)trunk.add(0,y,0,0x8b5a3c,1.1);
    const leaf=(cs)=>{const l=Vox();l.ball(0,6.4,0,3,cs[0],.8);l.ball(.9,7.6,.4,1.9,cs[1],.8);return l.mesh()};
    const green=leaf([0x5ec04f,0x7ed866]),pink=leaf([0xffb0cc,0xffd1e2]);
    g.add(trunk.mesh(),green,pink);g.visible=false;s.root.add(g);trees.push({g,green,pink,k:0,on:false});
  });
  const pm=mat({color:0xffb7d0});for(let i=0;i<110;i++){const p=new THREE.Mesh(BOX,pm);p.scale.set(.45,.15,.45);p.userData={x:(rnd()-.5)*34,z:(rnd()-.5)*30,o:rnd()*16};p.visible=false;s.root.add(p);petals.push(p)}
  s.tick.push((t,dt)=>{
    trees.forEach(tr=>{tr.k+=((tr.on?1:0)-tr.k)*Math.min(1,dt*7);tr.g.visible=tr.k>.02;const b=tr.on?1+Math.sin(tr.k*Math.PI)*.25:1;tr.g.scale.set(tr.k,tr.k*b,tr.k)});
    petals.forEach(p=>{const u=p.userData,y=16-((t*2+u.o)%16);p.position.set(u.x+Math.sin(t+u.o)*1.5,y,u.z);p.rotation.set(t+u.o,t*.7,0)});
  });
}
/* 건강: 유리컵 */
const drops=[];
{
  const s=makeScene('health'),v=Vox(),W=8;
  for(let x=-15;x<=15;x++)for(let z=-15;z<=15;z++){const d=Math.hypot(x,z);if(d<=15){v.add(x,0,z,0xead7ae);if(d>13.5){v.add(x,-1,z,0xd9c08f);v.add(x,-2,z,0xd9c08f)}}}
  /* 화분 */
  for(let y=1;y<=4;y++){const r=2+y*.22;for(let a=0;a<6.28;a+=.33)v.add(-10.5+Math.cos(a)*r,y,-2+Math.sin(a)*r,y===4?0xe08b5e:0xc9704a,.95)}
  for(const[x,y,z,r]of[[0,7,0,2.6],[-1.6,9,.4,1.8],[1.5,9.6,-.3,1.6],[.2,11,0,1.3]])v.ball(-10.5+x,y,-2+z,r,0x4cae55,.7);
  const fruit=(x,z,r,c)=>{v.ball(x,1+r,z,r,c,.55);v.add(x,1.3+r*2,z,0x6b4a2e,.45);v.add(x+.5,1.5+r*2,z,0x55b04c,.6)};
  fruit(9.5,2,2.2,0xe8453c);fruit(11.5,-3,1.7,0xffd93b);fruit(8,7,1.6,0xff922e);fruit(11.5,4.5,1.2,0xff922e);
  for(const z of[-1,1]){const bx=-7+z*2.2;for(let i=0;i<5;i++)v.add(bx+i*.8,1.3,9,0x8d97ab,.6);for(const e of[0,3.2])v.ball(bx+e,1.6,9,1,0x3f7fe0,.45)}
  for(let i=0;i<7;i++)for(let k=0;k<4;k++)v.add(2+i*.9,.8,9+k*.9,(i%3)?0x8fd3ff:0xffffff,.9);
  for(const[x,z]of[[-6,-11],[0,-12.5],[6,-10.5],[-12,6],[13,0]]){v.ball(x,1.6,z,1.6,0x6cc05a,.6);v.add(x+.5,3,z+.5,0xff9fc0,.5)}
  for(let i=0;i<300;i++){const a=rnd()*6.28,r=7.6+rnd()*6,x=Math.cos(a)*r,z=Math.sin(a)*r;if((x>6&&z>-5&&z<9)||(x<-7&&z<2&&z>-6))continue;
    if(i%3){v.add(x,.8,z,0x7fc560,.6);v.add(x,1.3,z,[0xffffff,0xff9fc0,0xffd84d][i%3],.55)}else v.add(x,.85,z,0xc9b48c,.9)}
  s.root.add(v.mesh());
  const glass=new THREE.Mesh(new THREE.CylinderGeometry(6.4,5.8,18,48,1,true),new THREE.MeshPhongMaterial({color:0xdff4ff,transparent:true,opacity:.2,shininess:120,specular:0xffffff,side:THREE.DoubleSide,depthWrite:false}));
  glass.position.y=9.6;glass.renderOrder=3;
  const white=mat({color:0xffffff,emissive:0x555555});
  const ring=(r,y,t)=>{const m=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,64),white);m.rotation.x=Math.PI/2;m.position.y=y;return m};
  s.root.add(glass,ring(6.4,18.6,.28),ring(5.8,.7,.22));
  for(let i=1;i<=8;i++){const y=.8+i*2.05,r=5.8+(y-.6)/18*.6+.05;const m=new THREE.Mesh(new THREE.TorusGeometry(r,.08,4,24,i%4?.34:.62),white);m.rotation.x=Math.PI/2;m.rotation.z=Math.PI/2-(i%4?.17:.31);m.position.y=y;s.root.add(m)}
  const cells=[];for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++)if(Math.hypot(x,z)<=5.1)cells.push([x,z]);
  const per=cells.length*2,wm=mat({color:0xffffff,transparent:true,opacity:.82});
  const water=new THREE.InstancedMesh(BOX,wm,per*W);water.frustumCulled=false;water.renderOrder=2;
  let n=0;for(let l=0;l<W*2;l++)cells.forEach(([x,z])=>{drops[n]={x,z,to:1.25+l*1.02,y:30,on:false,v:0,delay:0};water.setColorAt(n,col.setHex(0x3fa9f5).offsetHSL(0,0,(rnd()-.5)*.1));n++});
  s.root.add(water);
  s.tick.push((t,dt)=>{drops.forEach((d,i)=>{
    if(d.on){if(d.delay>0)d.delay-=dt;else if(d.y>d.to){d.v+=70*dt;d.y=Math.max(d.to,d.y-d.v*dt)}}
    dummy.position.set(d.x,d.y,d.z);dummy.scale.setScalar(d.on&&d.delay<=0?.98:0);dummy.updateMatrix();water.setMatrixAt(i,dummy.matrix)});water.instanceMatrix.needsUpdate=true});
  s.per=per;
  s.extra=[[0,21,0]];
}
/* 돈: 돼지 저금통 */
const coins=[];
{
  const s=makeScene('money'),v=Vox(),body=Vox(),skin=Vox(),G1=0x8fd35c;
  for(let x=-19;x<=19;x++)for(let z=-13;z<=13;z++){const d=Math.hypot(x/19,z/13);if(d<=1){v.add(x,0,z,G1);if(d>.86){v.add(x,-1,z,0x9a6b43);v.add(x,-2,z,0x855a38)}}}
  const cy=11.5,A=11,B=8,C=8,inside=(x,y,z)=>(x/A)**2+(y/B)**2+(z/C)**2<=1;
  for(let x=-A;x<=A;x++)for(let y=-B;y<=B;y++)for(let z=-C;z<=C;z++)
    if(inside(x,y,z)&&!(inside(x+1,y,z)&&inside(x-1,y,z)&&inside(x,y+1,z)&&inside(x,y-1,z)&&inside(x,y,z+1)&&inside(x,y,z-1)))body.add(x,cy+y,z,0xff9fbd);
  /* 다리, 코, 귀, 눈, 꼬리, 동전 구멍 */
  for(const lx of[-6,5])for(const lz of[-5,3])for(let i=0;i<3;i++)for(let k=0;k<3;k++)for(let y=1;y<=4;y++)skin.add(lx+i,y,lz+k,y===1?0xe56f95:0xff8fb2);
  for(let x=10;x<=13;x++)for(let y=-3;y<=2;y++)for(let z=-3;z<=3;z++)if((y/3.1)**2+(z/3.6)**2<=1)skin.add(x,cy+y,z,x===13?0xff7ea6:0xff8fb2);
  for(const z of[-1.3,1.3])for(const y of[-.8,.2])skin.add(13.6,cy+y,z,0xb8446a,.8);
  for(const z of[-4.6,4.6]){skin.add(8.3,cy+3.4,z,0x3a2b38,1.5);skin.add(8.9,cy+3.9,z+(z>0?.3:-.3),0xffffff,.55)}
  for(const z of[-5,5])for(let r=0;r<4;r++)for(let i=0;i<4-r;i++)for(let k=0;k<2;k++)skin.add(5+i+r*.5,cy+5.2+r,z*.85+k-.5,r>1?0xff7ea6:0xff8fb2);
  for(const[x,y]of[[-11,1],[-12,1],[-13,2],[-13,3],[-12,4],[-11,3]])skin.add(x,cy+y,0,0xff7ea6);
  for(let x=-3;x<=3;x++)skin.add(x,cy+B+.3,0,0x8d3b5a,1.05);
  for(const[px,pz,h]of[[-13,7,4],[-10,9,6],[-7,8,3],[12,8,5],[15,5,3],[9,10,2],[-15,3,2]])for(let j=0;j<h;j++){for(const[i,k]of[[0,0],[1,0],[0,1],[1,1]])v.add(px+i*.8,.8+j*.55,pz+k*.8,j%2?0xffc83d:0xf2ae1c,.75)}
  for(let i=0;i<130;i++){const x=(rnd()-.5)*36,z=(rnd()-.5)*24;if(Math.hypot(x/19,z/13)>.92||(Math.abs(x)<12&&Math.abs(z)<7))continue;
    if(i%4){v.add(x,.75,z,0x57a843,.5);v.add(x,1.2,z,[0xffffff,0xff9fc0,0xffd84d,0xb98cff][i%4],.55)}else v.ball(x,1,z,1.1,0x4fae4f,.55)}
  for(const[x,z]of[[-15,-6],[15,-5]]){for(let y=1;y<5;y++)v.add(x,y,z,0x8b5a3c);v.ball(x,6.5,z,2.8,0x63bd52,.8)}
  const shell=body.mesh(mat({transparent:true,opacity:.42,depthWrite:false}),{noShadow:true});shell.renderOrder=3;shell.castShadow=true;
  const pig=new THREE.Group();pig.add(shell,skin.mesh());pig.rotation.y=-.42;s.root.add(v.mesh(),pig);
  const slots=[];for(let y=-B+1;y<=B-2;y+=.75){const layer=[];for(let x=-A+1;x<=A-1;x+=1.25)for(let z=-C+1;z<=C-1;z+=1.25)if((x/(A-1))**2+(y/(B-.7))**2+(z/(C-1))**2<=1)layer.push([x,cy+y,z,rnd()]);layer.sort((a,b)=>a[3]-b[3]);slots.push(...layer)}
  const cm=new THREE.InstancedMesh(BOX,mat({emissive:0x6b4a00,emissiveIntensity:.35}),slots.length);cm.frustumCulled=false;
  slots.forEach((p,i)=>{coins[i]={x:p[0],z:p[2],to:p[1],y:p[1],v:0,delay:0,on:false};cm.setColorAt(i,col.setHex(i%3?0xffc83d:0xffb000).offsetHSL(0,0,(rnd()-.5)*.1))});
  pig.add(cm);
  s.tick.push((t,dt)=>{coins.forEach((d,i)=>{
    if(d.on){if(d.delay>0)d.delay-=dt;else if(d.y>d.to){d.v+=55*dt;d.y=Math.max(d.to,d.y-d.v*dt)}}
    dummy.position.set(d.x,d.y,d.z);const k=d.on&&d.delay<=0?1:0;dummy.scale.set(1.15*k,.6*k,1.15*k);dummy.updateMatrix();cm.setMatrixAt(i,dummy.matrix)});cm.instanceMatrix.needsUpdate=true});
}
/* 사람: 눈 마을 */
const village=makeScene('people');let houses=[],vGroup=null,vKey='';
const hearts=[];
{
  const hm_=mat({color:0xff5c8a,emissive:0x8a1038,emissiveIntensity:.5});
  const hv=Vox();['01010','11111','11111','01110','00100'].forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='1')hv.add((i-2)*.45,(2-j)*.45,0,0xff5c8a,.45)}));
  for(let i=0;i<60;i++){const h=hv.mesh(hm_,{noShadow:true});h.visible=false;village.root.add(h);hearts.push({m:h,life:0,x:0,y:0,z:0,o:0})}
  const snow=[],sm=mat({color:0xffffff,emissive:0x777788});for(let i=0;i<90;i++){const p=new THREE.Mesh(BOX,sm);p.scale.setScalar(.28);village.root.add(p);snow.push([p,(rnd()-.5)*40,(rnd()-.5)*28,rnd()*22])}
  let next=0;
  village.tick.push((t,dt)=>{
    snow.forEach(([p,x,z,o])=>p.position.set(x+Math.sin(t*.6+o),22-((t*1.3+o)%22),z));
    next-=dt;if(next<0){next=.45;houses.forEach(h=>{if(h.lit)spawn(h,1)})}
    hearts.forEach(h=>{if(h.life<=0){h.m.visible=false;return}h.life-=dt;h.m.visible=true;h.y+=dt*2.4;h.m.position.set(h.x+Math.sin(t*3+h.o)*.6,h.y,h.z);h.m.scale.setScalar(Math.min(1,h.life)*Math.min(1,(2.2-h.life)*4))});
  });
}
function spawn(h,n){for(let i=0;i<n;i++){const q=hearts.find(x=>x.life<=0);if(!q)return;q.life=2.2-i*.02;q.x=h.chim[0]+(n>1?rnd()*2-1:0);q.y=h.chim[1]+1+(n>1?i*.6:0);q.z=h.chim[2];q.o=rnd()*6}}
function buildVillage(){
  const n=PS().people.length,key=String(n);
  if(key===vKey)return false;vKey=key;
  if(vGroup){village.root.remove(vGroup);vGroup.traverse(o=>{if(o.isInstancedMesh)o.dispose()})}
  vGroup=new THREE.Group();village.root.add(vGroup);houses=[];
  const v=Vox(),lg=Vox();
  const cols=Math.max(1,n<=4?n:Math.ceil(n/2)),rows=n>cols?2:1,hw=Math.max(19,cols*5.6+5),hd=rows>1?16:13;
  const X=Math.round(hw),Z=hd;
  for(let x=-X;x<=X;x++)for(let z=-Z;z<=Z;z++){const d=(x/X)**4+(z/Z)**4;if(d<=1){v.add(x,0,z,0xf4f8ff);if(d>.55){v.add(x,-1,z,0xdfe8f5);v.add(x,-2,z,0x9c7350);v.add(x,-3,z,0x855a38)}}}
  const roofs=[0xe5484d,0x3f7fe0,0x2fa66a,0xf2a02c,0x8d5bd1,0xe4679a,0x1f9bb0,0xb4553a,0x5565c9,0x6f9b2f,0xd23f7a,0x4a6b8a];
  const walls=[0xfff0d8,0xffe0d0,0xe4f1ff,0xfdf6c8];
  PS().people.forEach((p,i)=>{
    const r=Math.floor(i/cols),inRow=r?n-cols:Math.min(n,cols),c=i%cols;
    const x=Math.round((c-(inRow-1)/2)*11)-3,z=rows>1?(r?3:-10):-5;
    const win=Vox(),m=mat({emissive:0xffb52e,emissiveIntensity:0});
    const chim=house(v,win,x,1,z,7,6,4,walls[i%4],roofs[i%12]);
    for(let a=-1;a<=7;a++)v.add(x+a,1.0+(4+Math.ceil(9/2)-1),z+2,0xffffff,.35);
    vGroup.add(win.mesh(m));houses.push({mat:m,chim,lit:false,k:0});
    v.add(x+3,.6,z+7,0xcfd8e6,1.2);v.add(x+3,.6,z+8.4,0xcfd8e6,1.2);
  });
  for(const[x,z,h]of[[-X+4,-4,5],[-X+3,3,4],[X-4,-5,5],[X-3,2,4],[-X+8,-Z+3,4],[X-8,-Z+3,4],[0,-Z+2,5],[-X+7,8,3],[X-6,8,3]])fir(v,x,1,z,h);
  const sx=Math.round(X*.45),sz=Z-4;v.ball(sx,2.2,sz,1.8,0xffffff,.6);v.ball(sx,4.7,sz,1.2,0xffffff,.5);v.add(sx-.45,5,sz+1.3,0x222222,.35);v.add(sx+.45,5,sz+1.3,0x222222,.35);v.add(sx,4.6,sz+1.6,0xff8a2a,.55);v.add(sx,6.2,sz,0x2b2f3a,1.4);v.add(sx,7.1,sz,0x2b2f3a,1);for(let a=0;a<6.28;a+=.5)v.add(sx+Math.cos(a)*1.1,3.7,sz+Math.sin(a)*1.1,0xe5484d,.55);
  lamp(v,lg,-X+5,1,Z-5);lamp(v,lg,X-5,1,Z-5);
  for(let x=-X+5;x<=X-5;x+=1.6){if(Math.abs(x-sx)<3)continue;v.add(x,1,Z-1.5,0xb98a62,.55);v.add(x,1.6,Z-1.5,0xb98a62,.55);v.add(x,2,Z-1.5,0xffffff,.6)}
  for(let i=0;i<60;i++){const x=(rnd()-.5)*X*1.7,z=Z-9+rnd()*7;if(i%7===0){v.add(x,1,z,0xe5484d,.9);v.add(x,1.6,z,0xffd84d,.3)}else v.ball(x,.6,z,.7,0xffffff,.45)}
  vGroup.add(v.mesh(),lg.mesh(lampGlow));
  village.extra=houses.map(h=>[h.chim[0],h.chim[1]+8,h.chim[2]]);
  return true;
}
/* 목표: 눈 덮인 산 */
let climber,flag,climbTo=0,climbAt=0;const route=[];
{
  const s=makeScene('goals'),v=Vox(),lg=Vox(),win=Vox(),R=18,H=22;
  const hAt=(x,z)=>Math.max(0,Math.round(H*Math.pow(Math.max(0,1-Math.hypot(x,z)/R),1.05)));
  const zig=[0,-.75,-.25,.35,.8,.3,-.3,-.6,0,.4,0];
  for(let i=0;i<=10;i++){const f=i/10,r=R*(1-.04-f*.9),a=zig[i],x=r*Math.sin(a),z=r*Math.cos(a);route.push(new THREE.Vector3(x,hAt(x,z)+.5,z))}
  const onPath=(x,z)=>{for(let i=0;i<10;i++){const a=route[i],b=route[i+1],dx=b.x-a.x,dz=b.z-a.z,u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-a.x-dx*u,z-a.z-dz*u)<.95)return true}return false};
  for(let x=-R-3;x<=R+3;x++)for(let z=-R-1;z<=R+2;z++){
    if(Math.hypot(x/(R+3),z/(R+2))>1)continue;const h=hAt(x,z),low=Math.min(hAt(x+1,z),hAt(x-1,z),hAt(x,z+1),hAt(x,z-1),h-1);
    for(let y=Math.max(0,low+1);y<=h;y++){const snow=y>H*.42+rnd()*3;v.add(x,y,z,y===h&&onPath(x,z)?0xd6a86c:snow?0xf6f9ff:y>2?0x8b93a6:0xe8f0fb)}
    if(Math.hypot(x/(R+3),z/(R+2))>.9){v.add(x,-1,z,0x8d8f99);v.add(x,-2,z,0x855a38)}
  }
  route.forEach((p,i)=>{if(i&&i<10){v.add(p.x+1.1,p.y+.3,p.z,0x8a5636,.45);v.add(p.x+1.1,p.y+.9,p.z,0x2f7cf6,.6)}});
  for(let i=0,n=0;i<300&&n<30;i++){const a=rnd()*6.28,r=R*(.66+rnd()*.34),x=Math.round(Math.cos(a)*r),z=Math.round(Math.sin(a)*r);if(onPath(x,z)||Math.hypot(x-route[0].x,z-route[0].z)<4)continue;n++;fir(v,x,hAt(x,z)+1,z,2+(i%2))}
  house(v,win,10,2,11,4,4,3,0xc98f5f,0xe5484d);
  lamp(v,lg,-6,1,17);lamp(v,lg,6,1,17);
  s.root.add(v.mesh(),win.mesh(glow),lg.mesh(lampGlow));
  const p=Vox();p.add(-.35,.5,0,0x2b3553,.6).add(.35,.5,0,0x2b3553,.6);for(let y=1.1;y<2.6;y+=.6)for(const x of[-.3,.3])p.add(x,y,0,0xff5a3c,.65);
  for(const x of[-.3,.3])for(const y of[3,3.6])p.add(x,y,0,0xffd3ae,.65);p.add(-.3,4.15,0,0x2f7cf6,.65).add(.3,4.15,0,0x2f7cf6,.65).add(0,4.7,0,0xffffff,.5).add(0,2,-.6,0x2fa66a,.9);
  climber=p.mesh();s.root.add(climber);
  const f=Vox();for(let y=0;y<9;y++)f.add(0,y,0,0x5a6072,.45);for(let i=1;i<=6;i++)for(let j=0;j<4;j++)if(i<6-Math.abs(j-1.5)+.6)f.add(i*.7,8.2-j*.7,0,0xff4d5e,.72);
  flag=f.mesh();flag.position.set(route[10].x+1.3,route[10].y,route[10].z-.5);flag.visible=false;s.root.add(flag);
  s.extra=[[route[10].x,route[10].y+10,route[10].z]];
  let fk=0;
  s.tick.push((t,dt)=>{
    const d=climbTo-climbAt;climbAt+=Math.sign(d)*Math.min(Math.abs(d),dt*1.6);
    const i=Math.min(9,Math.floor(climbAt)),u=climbAt-i;
    climber.position.lerpVectors(route[i],route[i+1],u);climber.position.z+=.7;
    if(d)climber.position.y+=Math.abs(Math.sin(t*14))*.6;
    const show=climbTo===10&&Math.abs(d)<.01;fk+=((show?1:0)-fk)*Math.min(1,dt*5);flag.visible=fk>.02;flag.scale.y=fk;flag.rotation.y=Math.sin(t*3)*.18;
  });
}

/* 그림이 잘리지 않게 카메라를 맞춘다 */
const v3=new THREE.Vector3(),SWAY=.2;
let cur=null,cw=0,ch=0,running=false;
function fit(s){
  s.cam.updateMatrixWorld();
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  const pts=[...(s.extra||[])];
  s.root.traverse(o=>{if(o.isInstancedMesh&&o.userData.L&&o.userData.L.length>20)o.userData.L.forEach(b=>pts.push([b[0]+o.parent.position.x*(o.parent!==s.root),b[1]+(o.parent!==s.root?o.parent.position.y:0),b[2]+(o.parent!==s.root?o.parent.position.z:0)]))});
  for(const a of[-SWAY,0,SWAY]){const c=Math.cos(a),n=Math.sin(a);for(const p of pts){v3.set(p[0]*c+p[2]*n,p[1],-p[0]*n+p[2]*c).applyMatrix4(s.cam.matrixWorldInverse);if(v3.x<x0)x0=v3.x;if(v3.x>x1)x1=v3.x;if(v3.y<y0)y0=v3.y;if(v3.y>y1)y1=v3.y}}
  const padX=10,padTop=s.padTop||10,padBot=6,k=Math.min((cw-padX*2)/(x1-x0+1.5),(ch-padTop-padBot)/(y1-y0+1.5));
  const cx=(x0+x1)/2,cy=(y0+y1)/2,px=cw/2,py=padTop+(ch-padTop-padBot)/2;
  const c=s.cam;c.left=cx-px/k;c.right=c.left+cw/k;c.top=cy+py/k;c.bottom=c.top-ch/k;c.updateProjectionMatrix();
  const W=cw/k,Hh=ch/k;
  s.clouds.forEach((m,i)=>{const sc=Math.max(.7,W/90);m.scale.setScalar(sc*[1,.75,.6,.85,.55][i]);m.userData={x:[.1,.86,.7,.24,.95][i],y:c.top-Hh*[.3,.2,.07,.08,.52][i],l:c.left,w:W,sp:.0025+i*.0006};m.position.z=-300});
}
/* 무대(.pl-stage) 자리에 그림판을 겹친다 */
function place(){
  if(!cur||!stageEl||!stageEl.isConnected){canvas.style.display='none';return}
  const r=stageEl.getBoundingClientRect(),w=Math.round(r.width),h=Math.round(r.height);
  canvas.style.display='block';canvas.style.left=(r.left+scrollX)+'px';canvas.style.top=(r.top+scrollY)+'px';
  if(w!==cw||h!==ch){cw=w;ch=h;renderer.setSize(w,h)}
  fit(cur);
}
const isNight=()=>{const t=document.documentElement.dataset.theme;return t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)};
let night=isNight()?1:0,last=performance.now();
function frame(now){
  if(!cur||document.hidden){running=false;return}
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
  const target=isNight()?1:0;night+=Math.sign(target-night)*Math.min(Math.abs(target-night),dt);
  const s=cur;
  s.root.rotation.y=Math.sin(t*.16)*SWAY;
  s.hemi.intensity=.72-.34*night;s.hemi.color.setRGB(1-.45*night,1-.4*night,1);
  s.sun.intensity=.62-.42*night;s.sun.color.setRGB(1-.4*night,.95-.22*night,.87+.13*night);
  glow.emissiveIntensity=night;lampGlow.emissiveIntensity=night;
  houses.forEach(h=>{h.k+=((h.lit?1:0)-h.k)*Math.min(1,dt*6);h.mat.emissiveIntensity=h.k});
  s.clouds.forEach(m=>{const u=m.userData;if(!u.w)return;m.position.x=u.l+((u.x+t*u.sp)%1.15-.07)*u.w;m.position.y=u.y;m.material.opacity=.95-.75*night;m.material.emissiveIntensity=.35-.3*night});
  s.tick.forEach(f=>f(t,dt));
  renderer.render(s.scene,s.cam);
}
const start=()=>{if(!running&&cur){running=true;last=performance.now();requestAnimationFrame(frame)}};
addEventListener('resize',()=>requestAnimationFrame(place));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()});
scenes.today.padTop=96;
const cyTop=24;
G={
  view(name,el){
    stageEl=el;const next=scenes[name]||null;
    if(next!==cur){cur=next;if(cur){if(name==='people')buildVillage();canvas.style.opacity=0;requestAnimationFrame(()=>requestAnimationFrame(()=>canvas.style.opacity=1))}}
    place();start();
  },
  hide(){cur=null;stageEl=null;canvas.style.display='none'},
  sync(dropCoins){
    const d=Planner.peek(Planner.today());
    const all=d.h.every(Boolean);
    trees.forEach((tr,i)=>{tr.on=d.h[i];tr.green.visible=!all;tr.pink.visible=all});
    petals.forEach(p=>p.visible=all);
    const per=scenes.health.per,want=Math.min(d.w,8)*per;let q=0;
    drops.forEach((x,i)=>{const on=i<want;if(on&&!x.on){x.on=true;x.y=22+rnd()*5;x.v=0;x.delay=q++*.0035}else if(!on){x.on=false;x.y=30}});
    const s=Math.max(0,Planner.savedSum()),ratio=Math.min(1,s/PS().money.goal),nc=s?Math.max(Math.min(coins.length,Math.ceil(s/10000)),Math.round(ratio*coins.length*.8)):0;
    const have=coins.filter(c=>c.on).length;
    const total=Math.min(coins.length,dropCoins?Math.max(nc,have+Math.max(5,dropCoins*4)):nc);
    let k=0;coins.forEach((c,i)=>{const on=i<total;if(on&&!c.on){c.on=true;c.y=cyTop+rnd()*5;c.v=0;c.delay=k++*.02}else if(!on)c.on=false});
    const rebuilt=buildVillage();houses.forEach((h,i)=>h.lit=!!(PS().people[i]&&Planner.lit(PS().people[i])));
    if(rebuilt&&cur===village)place();
    climbTo=PS().goals.filter(g=>g.done).length;
  },
  puff(i){if(houses[i])spawn(houses[i],7)}
};
return true;
  }

  // 앱이 화면을 그린 뒤 부른다
  function after() {
    const el = document.querySelector('#main .pl-stage');
    if (!el) { if (G) G.hide(); wantScene = null; return; }
    wantScene = el.dataset.scene;
    if (G) { G.view(wantScene, el); G.sync(); return; }
    load().then(() => {
      if (!G) { try { if (!init()) throw 0; } catch (e) { console.warn(e); G = null; } }
      const now = document.querySelector('#main .pl-stage');
      if (G && now) { G.view(now.dataset.scene, now); G.sync(); }
    }).catch(() => { });
  }
  return {
    after,
    drop(n) { if (G) G.sync(n); },
    puff(i) { if (G) G.puff(i); }
  };
})();
window.Cute3D = Cute3D;

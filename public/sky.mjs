// Layered ridges use a seeded height field, so the route stays put after reload.
const ridge=(x,i)=>Math.sin(x*.006+i)*38+Math.sin(x*.016+i*11)*14+Math.cos(x*.049+i)*5+Math.sin(x*.132+i)*2+Math.cos(x*.3)*1.5
function backdrop(seed){
 const layer=document.createElement('canvas')
 layer.width=2400;layer.height=800
 const g=layer.getContext('2d');g.scale(2,2)
 const grad=g.createLinearGradient(0,0,0,400)
 const variant=seed%3
 const skyColors=[['#112436','#4b7093','#91b2c2','#f8d2ae','#42485a'],['#19304e','#486893','#d18b73','#ffbe71','#573745'],['#081426','#15465b','#388687','#84cbbc','#152639']]
 skyColors[variant].forEach((col,i)=>grad.addColorStop(i*.25,col))
 g.fillStyle=grad;g.fillRect(0,0,1200,400)
 const sun=620+(seed*179)%360
 if(variant===2){
  for(let i=0;i<1200;i++){
   const ya=105+32*Math.sin(i/120)+14*Math.sin(i/47)
   const light=g.createLinearGradient(0,ya-110,0,ya)
   light.addColorStop(0,'#6bf8c000');light.addColorStop(1,'#62ffd640')
   g.fillStyle=light;g.fillRect(i,ya-110,1,110)
  }
 }
 const halo=g.createRadialGradient(sun,215,32,sun,215,320)
 halo.addColorStop(0,variant===2?'#7ce5cf77':'#ffb75dd9');halo.addColorStop(1,'#ff8b4800')
 g.fillStyle=halo;g.fillRect(0,0,1200,400)
 g.fillStyle=variant===2?'#cefff7':'#ffe3a2';g.beginPath();g.arc(sun,208,variant===2?32:55,0,Math.PI*2);g.fill()
 let rand=130+seed
 const rnd=()=>((rand=Math.imul(1664525,rand)+1013904223>>>0)/4294967296)
 for(let i=0;i<60;i++){
  const x=rnd()*1280,y=40+rnd()*175
  g.fillStyle='rgba(255,221,193,'+(.03+rnd()*.14)+')'
  g.beginPath();g.moveTo(x,y);g.lineTo(x-25,y-3);g.lineTo(x-110*rnd()-70,y+1);g.lineTo(x+200*rnd(),y+3);g.fill()
 }
 const colors=variant===2?['#387d82','#285b69','#1b4754','#193946','#142938','#0c1826']:['#8c6671','#69546a','#41425b','#27364e','#18283b','#0e1926']
 colors.forEach((col,i)=>{
  g.fillStyle=col
  for(let x=0;x<=1200;x+=1){
   const h=243+i*28+ridge(x+seed%900,i)*(.9-i*.075)-Math.abs(620-x)*.095
   g.fillRect(x,h,1.3,400-h)
   if(i>=2&&rnd()<.3){
    const l=(2+i*1.35)*(.5+rnd()**3*3.5)
    for(let j=0;j<3;j++){
     g.beginPath()
     g.moveTo(x,h-l+j*l*.24);g.lineTo(x-l*.17,h-l*.38+j*l*.23);g.lineTo(x+l*.17,h-l*.38+j*l*.23);g.fill()
    }
   }
  }
 })
 // Survey towers anchor the horizon.
 for(const [x,y,size] of [[85,196,1.15],[193,241,.75],[1095,220,1]]){
  g.save();g.translate(x,y);g.scale(size,size)
  g.strokeStyle='#202e42';g.lineWidth=2;g.beginPath()
  g.moveTo(0,-29);g.lineTo(0,9);g.moveTo(-14,101);g.lineTo(0,0);g.lineTo(14,101)
  for(let j=0;j<6;j++){const w=2+j*2;g.moveTo(-w,j*15);g.lineTo(w+1,j*15+15);g.moveTo(w,j*15);g.lineTo(-w-1,j*15+15)}
  g.moveTo(-15,14);g.lineTo(15,14);g.stroke()
  g.fillStyle='#ff5a37';g.fillRect(-2,-30,4,4);g.restore()
 }
 // Dither only the static painted sky.
 const pixels=g.getImageData(0,0,2400,800)
 for(let j=0;j<pixels.data.length;j+=4){
  const n=(rnd()-.5)*8
  for(let k=0;k<3;k++)pixels.data[j+k]+=n
 }
 g.putImageData(pixels,0,0)
 return layer
}
let cached,lastSeed
function fuselage(g,x,y,scale,t,bank){
 g.save();g.translate(x,y);g.scale(scale,scale);g.rotate(bank)
 const path=(color,data)=>{g.fillStyle=color;g.fill(new Path2D(data))}
 // Original twin-engine utility plane in a shallow bank.
 path('#263047','M-65 -3L-80 -38 -65 -37 -39 -4ZM-12 -7L12 -48 24 -48 18 -6Z')
 path('#ff662c','M-80 -38L-65 -37 -58 -27 -75 -27Z')
 path('#191f2e','M-17 -22L15 -22 22 -17 18 -12 -15 -15Z')
 path('#e8d9bd','M-78 -2L-30 -9 36 -11Q47 -11 54 -4L66 -1Q78 6 63 10L-21 11 -77 3Z')
 path('#343a4b','M-78 -2L-4 0 71 3Q75 13 41 13L-22 11 -78 3Z')
 path('#ff652c','M-66 -3L25 -3 32 0 -33 1Z')
 path('#132134','M36 -9L45 -8 52 -3 37 -3Z M26 -9L33 -9 34 -3 26 -3Z')
 path('#283348','M-79 -1L-95 7 -85 8 -58 2Z')
 path('#161f31','M-16 -2L20 -3 -20 36 -41 34Z')
 path('#657185','M-16 -2L20 -3 -20 31 -39 31Z')
 path('#f16328','M-33 22L-7 21 -20 32 -40 32Z')
 path('#253042','M-25 9L8 9Q20 9 15 21L-18 20Z')
 path('#ef7543','M9 10L16 10 16 21 9 21Z')
 for(const [px,py] of [[21,-17],[17,16]]){
  g.fillStyle='#d5efff40';g.beginPath();g.ellipse(px,py,4,22,0,0,Math.PI*2);g.fill()
  g.fillStyle='#111a28';g.fillRect(px-1,py-20*Math.sin(t*.028),2,40*Math.sin(t*.028));g.fillRect(px-3,py-2,8,4)
 }
 g.restore()
}
const checkpoints=[0,1,2,3,4,5,6,7]
const cx=s=>118+138*s
const ease=p=>p*p*(3-2*p)
export function sky(canvas,step,from=step,ending='',seed=0){
 canvas.stopSky?.()
 const ctx=canvas.getContext('2d')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 const resize=()=>{
  const r=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio)
  canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d)
 }
 resize()
 if(lastSeed!==seed){cached=backdrop(seed);lastSeed=seed}
 const cy=s=>182-48*Math.sin(s*.42)+13*Math.cos(seed*9+s*1.6)
 const start=performance.now()
 let frame=0
 function paint(now){
  if(!canvas.isConnected){observer.disconnect();return}
  const elapsed=now-start
  const p=reduce||step===from?1:Math.min(1,elapsed/930)
  const time=reduce?0:now
  const fade=reduce?1:Math.min(1,Math.max(0,(elapsed-(step===from?0:810))/770))
  const s=from+(step-from)*ease(p)
  const x=cx(s),y=cy(s)
  const w=canvas.width,h=canvas.height
  const viewW=Math.min(1200,400*w/h)
  const offset=Math.min(1200-viewW,Math.max(0,x-viewW*.48))
  ctx.setTransform(w/viewW,0,0,h/400,-offset*w/viewW,0)
  ctx.drawImage(cached,0,0,1200,400)
  if(seed%3===2){
   ctx.fillStyle='#d9fffa99'
   for(let j=0;j<90;j++)ctx.fillRect((593*j+seed)%1200,((j+17)**2*13)%135,1.3,1.3)
  }
  ctx.lineWidth=1.6;ctx.strokeStyle='#ffefda9c';ctx.setLineDash([5,7])
  ctx.beginPath()
  for(let j=0;j<=140;j++)ctx.lineTo(cx(j/20),cy(j/20))
  ctx.stroke();ctx.setLineDash([])
  for(const i of checkpoints){
   if(Math.abs(s-i)<.48)continue
   ctx.fillStyle=i<=s?'#ffe19f':'#28314a';ctx.strokeStyle='#fff4d8';ctx.beginPath();ctx.arc(cx(i),cy(i),4,0,7);ctx.fill();ctx.stroke()
   ctx.textAlign='center';ctx.font='bold 14px Mont, sans-serif';ctx.fillStyle='#fff1db'
   if(cy(i)>132||w/h>2.2)ctx.fillText(i===0?'СТАРТ':String(i).padStart(2,'0'),cx(i),cy(i)-26)
  }
  ctx.strokeStyle='#ffe6bcab'
  for(let j=0;j<2;j++){ctx.beginPath();ctx.moveTo(x-40,y+j*6);ctx.lineTo(x-90-40*p,y+4+j*6);ctx.stroke()}
  const lost=ending==='crash'
  const dropY=lost?fade*fade*390:0
  fuselage(ctx,x,y+dropY+Math.sin(time*.0024)*3,1,time,Math.cos(s*.42)*-.12+(lost?fade*1.2:0))
  if(ending==='delivery' && fade>0){
   ctx.save();ctx.translate(x-50, y+fade*158);ctx.rotate(.12*Math.sin(fade*5))
   ctx.fillStyle='#ff713b';ctx.beginPath();ctx.arc(0,0,26,Math.PI,2*Math.PI);ctx.fill()
   ctx.strokeStyle='#fff1d2';ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(0,33);ctx.lineTo(26,0);ctx.stroke()
   ctx.fillStyle='#303641';ctx.fillRect(-10,30,20,20);ctx.fillStyle='#f29958';ctx.fillRect(-2,30,4,20);ctx.restore()
  }
  if(!reduce&&(!ending||fade<1))frame=requestAnimationFrame(paint)
  else if(ending)observer.disconnect()
 }
 const observer=new ResizeObserver(()=>{resize();cancelAnimationFrame(frame);paint(performance.now())})
 canvas.stopSky=()=>{observer.disconnect();cancelAnimationFrame(frame)}
 observer.observe(canvas)
 paint(start)
 return new Promise(resolve=>setTimeout(resolve,reduce?0:(step===from?0:940)+(ending?825:0)))
}

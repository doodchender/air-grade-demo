// Reusable struck coin. Edge notches and facets remain sharp at 16 px.
export const mint=`<svg width="0" height="0" class="defs" aria-hidden="true"><defs>
<linearGradient id="rim" x2=".8" y2="1"><stop stop-color="#fffad0"/><stop offset=".23" stop-color="#ffdc73"/><stop offset=".46" stop-color="#c47519"/><stop offset=".69" stop-color="#fff288"/><stop offset="1" stop-color="#ab510c"/></linearGradient>
<linearGradient id="metal" x1=".12" x2=".82" y2="1"><stop stop-color="#ffba39"/><stop offset=".36" stop-color="#ffdc65"/><stop offset=".6" stop-color="#f8a82e"/><stop offset="1" stop-color="#d47215"/></linearGradient>
<symbol id="mint" viewBox="0 0 64 64">
 <circle cx="32" cy="33" r="31" fill="#894009"/>
 <circle cx="32" cy="31" r="30" fill="url(#rim)" stroke="#ffda80" stroke-width="1.5"/>
 <circle cx="32" cy="31" r="27" stroke="#a4520b" stroke-dasharray="1 2.1416" stroke-width="2.8" fill="none"/>
 <circle cx="32" cy="31" r="24" fill="url(#metal)" stroke="#b2620b" stroke-width="1.6"/>
 <path fill="#fff49c" transform="translate(0 1.65)" d="M14 43L30 15H36L50 43H41L32 26 23 43Z M27 43L32 33 37 43Z"/>
 <path fill="#883e06" d="M14 43L30 15H36L50 43H41L32 26 23 43Z M27 43L32 33 37 43Z"/>
 <path fill="#fff8bf" opacity=".7" d="M8 16Q22 -5 46 5L39 6Q23 3 8 16"/>
</symbol></defs></svg>`
export const coin='<i class="coin" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mint"/></svg></i>'
export function instrument(odds){
 const ticks=Array.from({length:120},(_,i)=>`<path d="M150 31v${i%10?i%5?5:9:13}" stroke="${i%5?'#5c6268':'#cad0d1'}" stroke-width="${i%5?1:1.75}" transform="rotate(${i*3} 150 150)"/>`).join('')
 const screws=[45,135,225,315].map(a=>`<g transform="rotate(${a} 150 150)"><circle cx="150" cy="8" r="3" fill="#141619" stroke="#666b6e"/><path stroke="#86888a" d="M148 8h4"/></g>`).join('')
 return `<div class="wheel"><svg class="dial" viewBox="0 0 300 300" aria-hidden="true">
 <defs>
 <linearGradient id="bezel" x1=".1" x2=".65" y2=".98"><stop stop-color="#697079"/><stop offset=".15" stop-color="#393e45"/><stop offset=".6" stop-color="#24272b"/><stop offset="1" stop-color="#50575e"/></linearGradient>
 <radialGradient id="face"><stop stop-color="#24272a"/><stop offset="1" stop-color="#121417"/></radialGradient>
 <linearGradient id="arcGold" x2="1" y2=".8"><stop stop-color="#ffc44c"/><stop offset="1" stop-color="#ff601b"/></linearGradient>
 </defs>
 <circle cx="150" cy="150" r="149" fill="#080a0c"/>
 <circle cx="150" cy="150" r="147" stroke="#61646a" fill="url(#bezel)"/>
 <circle cx="150" cy="150" r="136" fill="url(#face)" stroke="#0a0c0e" stroke-width="4"/>
 <circle cx="150" cy="150" r="129" stroke="#333940" stroke-width="10" fill="none"/>
 <circle id="arc" cx="150" cy="150" r="129" stroke="url(#arcGold)" stroke-width="10" fill="none" transform="rotate(-90 150 150)" pathLength="10000" stroke-dasharray="${odds} 10000"/>
 ${ticks}${screws}<circle cx="150" cy="150" r="100" stroke="#383b40" fill="none"/>
 </svg>
 <div id="pointer"><svg viewBox="0 0 300 300"><path d="M139 0H161L150 30Z" stroke="#171819" stroke-width="2" fill="#faf6e9"/><path d="M150 30V50" stroke="white" stroke-width="2"/></svg></div>
 <div class="readout"><small>Шанс успеха</small><strong id="percent"></strong><span id="factor"></span></div></div>`
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
function tone(audio,freq,vol,length,delay=0){
 if(!audio||audio.state!=='running')return
 const t=audio.currentTime+delay
 const wave=audio.createOscillator(),gain=audio.createGain()
 wave.type='sine';wave.frequency.setValueAtTime(freq,t)
 gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.00001,t+length)
 wave.connect(gain);gain.connect(audio.destination);wave.start(t);wave.stop(t+length+.02)
}
export async function spin(result,fast,audio){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const dur=reduced?0:fast?420:2920
 const arena=document.querySelector('.arena'),pointer=arena.querySelector('#pointer')
 const angle=(fast?360:1440)+result.roll*.036
 const wheel=arena.querySelector('.wheel')
 const label=arena.querySelector('.readout small')
 const total=arena.querySelector('#percent')
 arena.classList.add('spinning')
 arena.querySelector('.roll').textContent='Апгрейд…'
 arena.querySelectorAll('button,input').forEach(x=>x.disabled=true)
 const move=t=>t<.08?-9*(t/.08)**2:-9+(angle+9)*(1-(1-(t-.08)/.92)**3.65)
 const frames=Array.from({length:201},(_,i)=>({transform:'rotate('+move(i/200)+'deg)'}))
 if(dur){
  const turn=pointer.animate(frames,{duration:dur,fill:'forwards'})
  let last=0
  for(let i=1;i<=200;i++){
   const tick=Math.floor(move(i/200)/24)
   if(tick>last){
    if(!fast||i%5===0)tone(audio,860+90*(tick%3),.011,.036,dur*i/200000)
    last=tick
   }
  }
  await turn.finished.catch(()=>{})
 }else pointer.style.transform='rotate('+angle+'deg)'
 const win=result.win
 wheel.classList.add(win?'won':'failed')
 label.textContent=win?'Успех':'Неудача'
 total.textContent=(result.roll/100).toLocaleString('ru-RU',{maximumFractionDigits:result.roll<1?6:3})+'%'
 total.setAttribute('data-length',total.textContent.length)
 arena.querySelector('#factor').textContent='Выпало'
 if(win){
   ;[392,494,587,784].forEach((n,i)=>tone(audio,n,.035,.43,i*.066))
   if(!reduced&&!fast){
    for(let i=0;i<20;i++){
     const shard=document.createElement('i')
     shard.className='shard'
     wheel.append(shard)
     const a=2*Math.PI*i/20
     const pos=(r,k)=>'translate('+Math.sin(a)*r+'px,'+(-Math.cos(a)*r+k)+'px) rotate('+a+'rad)'
     shard.animate([{transform:pos(110,0),opacity:0},{transform:pos(155,0),opacity:1,offset:.26},{transform:pos(185+23*(i%3),56),opacity:0}],{duration:570+i%4*51,easing:'ease-out'})
    }
   }
 }else{
   tone(audio,159,.05,.35);tone(audio,106,.035,.32,.13)
   if(!reduced)wheel.animate([0,-3,3,-2,1,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:210})
 }
 await wait(reduced?20:fast?215:825)
}

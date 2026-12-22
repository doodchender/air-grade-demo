import {withWelcome,addCoins} from './math.mjs'
import {isOrbit,covers,signalPay,distribution,presets,economics} from './economy.mjs'
const number=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})
const code=n=>String(n+1).padStart(2,'0')
const colors=['#73edc0','#ffba64','#92bfff']
const pos=(n,r)=>[200+r*Math.sin(Math.PI*n/6),200-r*Math.cos(Math.PI*n/6)].map(x=>x.toFixed(2))
function wedge(i,r,R){
 return 'M'+pos(i-.485,r)+'L'+pos(i-.485,R)+'A'+R+' '+R+' 0 0 1 '+pos(i+.485,R)+'L'+pos(i+.485,r)+'A'+r+' '+r+' 0 0 0 '+pos(i-.485,r)+'Z'
}
const range=n=>Array.from({length:n},(_,i)=>i)
function contours(x,y,k){
 return range(11).map(j=>'<polygon points="'+range(85).map(i=>{
  const a=i/85*Math.PI*2,r=(23+5*j)*(1+.18*Math.cos(4*a+k)+.08*Math.sin(9*a)+.14*Math.sin(2*a+k))+.9*Math.cos(24*a+j/8)
  return [x+r*Math.cos(a)*1.24,y+r*Math.sin(a)].map(t=>t.toFixed(1))
 }).join(' ')+'"/>').join('')
}
const terrain=contours(131,91,2)+contours(283,252,4)+contours(74,288,5)
function dial(c,stats){
 return `<svg viewBox="0 0 400 400" class="scope" aria-label="Выберите направление антенны">
 <defs><clipPath id="screen"><circle cx="200" cy="200" r="171"/></clipPath>
 <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#315354" stroke-width=".6"/></pattern></defs>
 <circle cx="200" cy="200" r="197" fill="#121d21" stroke="#435358"/>
 <circle cx="200" cy="200" r="171" fill="#0b2327"/>
 <g clip-path="url(#screen)" stroke="#457269" stroke-width=".8" opacity=".58" fill="none">${terrain}</g>
 <circle cx="200" cy="200" r="171" fill="url(#grid)"/>
 ${[53,86,120,153,172].map(r=>'<circle cx="200" cy="200" r="'+r+'" fill="none" stroke="#39716a" stroke-width=".8"/>').join('')}
 ${range(120).map(i=>'<path stroke="#6b8988" d="M'+pos(i/10,193)+'L'+pos(i/10,i%5?190:185)+'"/>').join('')}
 ${stats.outcomes.map(({hits},i)=>{
 const [x,y]=pos(i,139)
 const orbit=isOrbit(c)
 return `<g data-a="sector-${i}" role="button" aria-label="Сектор ${i+1}, ${orbit?hits===3?'приз':hits?'возврат':'промах':'антенн '+hits}" tabindex="0">
 <path class="slice" d="${wedge(i,37,181)}" fill="${['#0b171a55','#56d7af35','#e6af484b','#ff734d88'][hits]}"/>
 ${orbit?'':c.map((v,j)=>covers(v,i)?'<path d="'+wedge(i,155+j*7,160+j*7)+'" fill="'+colors[j]+'"/>':'').join('')}
 <text x="${x}" y="${+y+5}" fill="${hits?'white':'#95b1b1'}">${code(i)}</text>
 ${range(hits).map(j=>'<circle cx="'+(+pos(i,104)[0]+(j-(hits-1)/2)*9)+'" cy="'+pos(i,104)[1]+'" r="3" fill="#b9ffe1"/>').join('')}</g>`
 }).join('')}
 <g id="scan"><path d="M200 200L118 59A163 163 0 0 1 200 37Z" fill="#89ffda18"/><path d="M200 200V29" stroke="#adffe2" stroke-width="2"/></g>
 <circle cx="200" cy="200" r="37" fill="#101e21" stroke="#46726d"/>
 <text x="200" y="207" fill="#b4ffe1" id="coverage">${12-stats.counts[0]}/12</text>
 </svg>`
}
export const radarState={centers:[0,4,8],active:0,stake:100}
export function tune(action,n){
 if(action==='antenna')radarState.active=n
 if(action==='orbit'){radarState.centers=['orbit',isOrbit(radarState.centers)?radarState.centers[1]:radarState.centers[0]];return}
 if(action==='sector'&&isOrbit(radarState.centers)){radarState.centers[1]=n;return}
 if(action==='sector'){
  radarState.centers[radarState.active]=n
  radarState.active=(radarState.active+1)%3
 }
 if(action==='pattern'){radarState.centers=[...presets[n]];radarState.active=0}
}
export const radarHelp='<p>Выберите антенну A, B или C и нажмите на сектор. Каждая антенна ловит сигнал в выбранном секторе и двух соседних. Цветные дуги показывают покрытие.</p><p>Маяк с равной вероятностью появляется в одном из 12 секторов. Совпадение нескольких антенн увеличивает выплату. При промахе действует только доступная стартовая защита. Суммы в таблице уже включают вход.</p><p>Орбита работает без антенн. Нажмите на призовой сектор. Три противоположных сектора дают промах, восемь возвращают вход. Все 12 равновероятны.</p>'
export const names=['Охват','Баланс','Фокус','В точку']
export function radarView(s,cost,btn,icon,events){
 const {centers:c,active,stake}=radarState
 const orbit=isOrbit(c)
 const stats=distribution(c,stake,s.rules.radar)
 const recent=s.events.filter(e=>e.kind==='radar').slice(0,5)
 return `<section class="bearing">
 <div class="row flightTitle"><h1>Пеленг</h1>${btn('fair',icon('shield',16)+' Раунд №'+s.fair.nonce)}${btn('radarhelp',icon('help',16)+'Правила')}</div>
 <div class="console"><div class="map"><div class="radarBox">${dial(c,stats)}</div>
 ${orbit?'<span class="orbitHint">Призовой сектор · '+code(c[1])+'<br>Нажмите на круг, чтобы сменить сектор</span>':`<div class="receivers">${c.map((i,j)=>btn('antenna-'+j,'<b>'+('ABC'[j])+'</b> '+code(i),'','style="--signal:'+colors[j]+'" aria-pressed="'+(j===active)+'"')).join('')}</div>
 <span>Нажмите на сектор, чтобы направить антенну ${'ABC'[active]}</span>`}</div>
 <div class="receiverPanel">
 <div class="row"><h2>Схема приёма</h2><strong>${orbit?'Приз 8,33%':number(stats.chance*100)+'%'}</strong></div>
 <div class="schemes">${names.map((n,i)=>btn('pattern-'+i,n,'','aria-pressed="'+(c.join()===presets[i].join())+'"')).join('')}</div>
 ${btn('orbit','Орбита · 8 возвратов из 12','orbitToggle','aria-pressed="'+orbit+'"')}
 <div class="oddsRows">${stats.counts.map((v,i)=>orbit&&i===2?'':`<div class="${!v?'absent':''}"><span>${(orbit?['Промах','Возврат','','Приз ×'+number((12*s.rules.radar-800)/100)]:['Промах','1 антенна','2 антенны','3 антенны'])[i]}</span><span>${number(v/12*100)}%</span><b data-pay="${i}"></b></div>`).join('')}</div>
 <form data-form="radar"><label>Вход в монетах<input name="signal" type="number" min="10" max="10000" inputmode="numeric" value="${stake}" required></label>
 <div class="row"><small>Средняя выплата ${s.player.rounds<3?'с защитой':''}</small><span id="mean"></span></div>
 <button class="primary" id="seek">${icon('target')} Найти сигнал</button></form>
 </div></div>
 ${recent.length?'<h2>Последние сигналы</h2>'+events(recent):''}</section>`
}
export function updatePay(s,cost){
 const {stake,centers}=radarState
 const ok=Number.isInteger(stake)&&stake>=10&&stake<=10000
 const stats=distribution(centers,stake,s.rules.radar)
 const slot=s.player.rounds<3?s.player.rounds+1:0
 const pay=i=>{
  const payout=stats.outcomes.find(x=>x.hits===i)?.payout??0
  return addCoins(payout,withWelcome({stake,payout},slot).rebate)
 }
 for(const el of document.querySelectorAll('[data-pay]')){
  const index=Number(el.dataset.pay)
  el.innerHTML=ok&&stats.counts[index]?cost(pay(index)):'—'
 }
 document.querySelector('#mean').innerHTML=ok?cost(+(stats.counts.reduce((n,k,i)=>n+k*pay(i),0)/12).toFixed(2)):'—'
 document.querySelector('#seek').disabled=!ok||stake>s.player.balance
 if(ok&&stake>s.player.balance)document.querySelector('#mean').textContent='Недостаточно монет'
}
export async function scan(d,fast){
 const g=document.querySelector('#scan'),angle=720+30*d.proof.ticket
 if(!g||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const animation=g.animate([{transform:'rotate(0deg)'},{transform:'rotate('+angle+'deg)'}],{duration:fast?420:1900,easing:'cubic-bezier(.18,.42,.25,1)',fill:'forwards'})
 await animation.finished
 document.querySelector('#coverage').textContent='№'+code(d.proof.ticket)
 document.querySelector('[data-a="sector-'+d.proof.ticket+'"] .slice').style.fill=d.hits?'#369f73':'#a54a3c'
 await new Promise(resolve=>setTimeout(resolve,fast?200:700))
}
export function calculator(){
 return `<section class="box tuning"><h2>Ожидаемая прибыль за раунд</h2>
 <div class="fields">
 <label>Вход<input id="simStake" type="number" inputmode="numeric" min="10" max="10000" value="500"></label>
 <label>Цена цели<input id="simPrice" type="number" inputmode="numeric" value="1000" min="1" max="1000000"></label>
 <label>Забрать груз после участка<select id="simStep">${range(7).map(i=>'<option>'+(7-i)+'</option>').join('')}</select></label>
 <label>Пеленг<select id="simLayout">${names.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select></label>
 </div><div id="model"></div>
 <p>Прибыль площадки = вход − средняя выплата. Маржа = прибыль / вход. Средняя выплата учитывает нулевые исходы, стоимость предмета и кешбэк. Это модель в монетах до бонусов и других расходов. Для одного раунда результат может отличаться.</p>
 <details><summary>Формулы расчёта</summary><p>Апгрейд. Средняя выплата = шанс × цена цели + (1 − шанс) × кешбэк. В формуле шанс берётся как доля от 0 до 1.</p><p>Аирдроп. Средняя выплата = выплата на выбранном участке × доля исходов, в которых отказ происходит позже.</p><p>Пеленг. Для каждого сектора выплата = вход × коэффициент в процентах × число антенн / 75. Сложите 12 выплат и разделите на 12.</p></details></section>`
}
export function compute(s){
 const node=document.querySelector('#model')
 if(!node)return
 const val=id=>+document.getElementById('sim'+id).value
 const stake=val('Stake')
 if(![stake,val('Price')].every(Number.isInteger)||stake<10||stake>10000||val('Price')<1||val('Price')>1000000){node.textContent='Проверьте вход и цену цели';return}
 node.innerHTML='<div><b>Режим</b><b>Выплата</b><b>Прибыль</b><b>Маржа</b></div>'+economics(stake,val('Price'),val('Step'),presets[val('Layout')],s.rules).map(r=>'<div><span>'+r.label+'</span>'+(r.pay===null?'<small>Цель недоступна</small>':'<span>'+number(r.pay)+'</span><strong>'+number(r.margin)+'</strong><span>'+number(r.margin*100/stake)+'%</span>')+'</div>').join('')
}

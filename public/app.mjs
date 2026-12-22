import {growthPanel} from './growth-ui.mjs'
import {refDefaults} from './partners.mjs'
import {forecastSample} from './forecast.mjs'
import {savedForecast,portfolioTable,statementFile} from './statement.mjs'
import {recoveryStress} from './recovery.mjs'
import {localRounds,mixRounds} from './community.mjs'
import {fundPreview,referralAdmin,referralView,inviteCode,updateCrewExample} from './referrals.mjs'
import {isOrbit} from './economy.mjs'
import {playerView,playerEditor,providerMark,providers} from './profile.mjs'
import {scenarioFields,baseline,monteCarlo,indicators,activityAt,journalSummary} from './operations.mjs'
import {radarState,tune,radarView,updatePay,radarHelp,scan,calculator,compute} from './radar.mjs'
import {mint,coin,instrument,spin} from './metal.mjs'
import {sky} from './sky.mjs'
import {verify} from './check.mjs'
import { withWelcome,addCoins,quote,cargo,risk,proofText,message,refund } from './math.mjs'
const $=q=>document.querySelector(q)
const paths={
 crew:'M14 20v-2a6 6 0 0 0-12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3a4 4 0 0 1 0 8m1 2a6 6 0 0 1 5 6v1',
 shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-4m4-6q2-2 4-2h3m-3-3 3 3-3 3',
 plane:'M2 10l8-1 1-6q1-2 2 0l1 6 8 1v3l-8 1-1 5 3 2v1H8v-1l3-2-1-5-8-1z',
 up:'M4 13l8-6 8 6M4 20l8-6 8 6',gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9c-10 0-7-8-3-6q2 1 3 6c10 0 7-8 3-6q-2 1-3 6',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 bag:'M4 9q0-5 8-5t8 5v12H4zM9 4V2h6v2M8 21v-8h8v8M9 9h6',
 shop:'M2 4h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17h.01',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
 plus:'M5 12h14M12 5v14',down:'M6 9l6 6 6-6',x:'M6 6l12 12M6 18 18 6',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 1v4m0 14v4M1 12h4m14 0h4',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 sort:'M7 3v18l-4-4M7 21l4-4M17 21V3l-4 4M17 3l4 4',
 check:'M4 12l5 5L20 6',
 feed:'M9 6q-7 6 0 12M15 6q7 6 0 12M6 3q-10 9 0 18M18 3q10 9 0 18M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 shield:'M12 2 3 6v5q1 8 9 11 8-3 9-11V6zM8 12l3 3 5-6',user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21q0-7 8-7t8 7',
 wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8M21 12h-6v4h6z',
 filter:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
}
const icon=(key,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=v=>v.toLocaleString('ru-RU')
document.body.insertAdjacentHTML('afterbegin',mint)
const cost=v=>`<span class="cost${Math.abs(v)>=1000000?' long':''}">${coin}${num(v)}</span>`
const pct=v=>(v/100).toLocaleString('ru-RU',{maximumFractionDigits:v<1?6:3})+'%'
const btn=(a,t,c='',extra='')=>`<button data-a="${a}" class="${c}" ${extra}>${t}</button>`
const ib=(a,i,t)=>btn(a,icon(i,18),'ib',`aria-label="${t}" title="${t}"`)
const games=['Все игры','Rust','Dota 2','Unturned','Telegram']
const fresh=()=>({game:0,q:'',sort:0,min:'',max:''})
const filters=[fresh(),fresh()]
const dialog=$('dialog')
let profileTab=0,profileGame=0
let S,selected=[],target=null,extra=0,shop=false,fast=localStorage.quick==='1',busy=false,tab=0,muted=localStorage.silent==='1',toastId,clockDiff=0,audio
const item=id=>S.items[id]
const image=(id,lazy=false)=>`<img ${lazy?'loading="lazy" decoding="async"':''} class="pic p${id} g${games.indexOf(item(id).game)}" src="/assets/${item(id).file}" alt="${esc(item(id).name)}">`
const route=()=>location.pathname==='/upgrade'?'/':location.pathname
const inputs=()=>S.inventory.filter(x=>selected.includes(x.id))
const base=()=>inputs().reduce((n,x)=>n+x.price,0)
const available=()=>S.items.filter(x=>x.enabled)
function toast(t){
  $('.toast').textContent=t;$('.toast').classList.add('show')
  clearTimeout(toastId);toastId=setTimeout(()=>$('.toast').classList.remove('show'),3500)
}
function modal(title,content){
  dialog.innerHTML=`<div class="row"><h2>${title}</h2>${ib('close','x','Закрыть')}</div>${content}<p role="alert"></p>`
  dialog.showModal()
}
async function request(path='state',data={}){
  const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({activePlayer:S?.player.id,rev:S?.rules.rev,catalogRev:S?.rules.rev,...data})})
  const j=await res.json()
  if(!res.ok)throw Object.assign(Error(j.error),{status:res.status})
  if(path==='auth-start'||path==='stream')return j
  if(!j.state.items)j.state.items=S.items
  return j
}
function adopt(state){
  if(!order.length)order=shuffle(state.items.map(x=>x.id))
 if(!state.rules.radar){state.oldVersion=true;state.rules.radar=93}
 if(!S){
  const home=Number(localStorage.getItem?.(state.portable?'air-demo-home':'air-server-home'))
  if(Number.isInteger(home)&&home>=0&&home<=(state.portable?6:10))tab=home
 }
 S=state;clockDiff=S.now-Date.now()
  selected=inputs().map(x=>x.id)
  if(!item(target)?.enabled)target=null
  limit()
}
function limit(){
  const max=target===null?Math.floor(S.player.balance):Math.min(Math.floor(S.player.balance),Math.max(0,quote(base(),item(target).price,S.rules).maxStake-base()))
  extra=Math.max(0,Math.min(extra,max))
  return max
}
const clientKey='air-client'
let client=localStorage[clientKey]||crypto.randomUUID()
const mult=n=>num(Number(n.toFixed(2)))+'x'
const tier=x=>'<span class="tier">'+(x.source.startsWith('Ранг')?'AIR · ':'')+x.grade+'</span>'
const gradeClass=x=>' t'+x.grade+(x.game==='Unturned'?' ut':'')
const shuffle=rows=>{
 for(let i=rows.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[rows[i],rows[j]]=[rows[j],rows[i]]
 }
 return rows
}
let order=[]
function pick(value=2,byChance=false,random=false){
 const sum=base()+extra
 if(!sum)return
 const pool=available().filter(x=>quote(sum,x.price,S.rules).valid)
 const score=x=>Math.abs(byChance?quote(sum,x.price,S.rules).odds-100*value:x.price-sum*value)
 const candidates=pool.filter(x=>filters[1].game===0||x.game===games[filters[1].game])
 const list=candidates.length?candidates:pool
 const best=random?shuffle(list.filter(x=>x.id!==target))[0]:list.sort((a,b)=>score(a)-score(b)||a.price-b.price)[0]
 if(!best&&random)return toast('Другой доступной цели нет')
 target=best?.id??null
 if(!best)toast('Для такой суммы нет подходящей цели')
}
const scenery=commitment=>parseInt(commitment.slice(0,6),16)%9817
function roundInfo(){
 modal('Проверка раунда',`<p>Раунд №${S.fair.nonce}. Сохраните хеш до старта. После игры секрет откроется в истории, и браузер сможет повторить расчёт.</p>
 <code>${S.fair.commitment}</code>
 <form data-form="seed"><label>Ваше значение<input name="client" value="${esc(client)}" required maxlength="64"></label><div class="row"><button type="button" data-a="newseed">Случайное</button><button class="primary">Применить</button></div></form>
 <p>Если оставить автоматический выбор, каждую попытку браузер создаёт новое значение. Вручную заданное значение сохраняется на этом устройстве.</p>${btn('autoseed','Вернуть автоматический выбор')}`)
}
function nextSlot(){
 return S.player.rounds<3?S.player.rounds+1:0
}
function welcomeNote(){
 if(!['/','/radar','/airdrop'].includes(route()))return ''
 const slot=route()==='/airdrop'&&S.flight?S.flight.slot:nextSlot()
 if(!slot)return ''
 return `<details class="welcome"><summary>${icon('shield',18)}<b>Стартовая защита · ${slot}/3</b><span>${slot===1?'Возврат 100% потери до 100 монет':'Возврат 50% потери до 50 монет'}</span></summary>
 <p>Первые три раунда общие для всех режимов. В первом вернём до 100 монет, в двух следующих — половину потери, максимум по 50. Считаем после выплаты и кешбэка. Возврат идёт на баланс монетами, включая стоимость использованных предметов. Победа тоже засчитывается. Для рейса защита закрепляется при взлёте. Шансы не меняются.</p></details>`
}
function welcomeReceipt(d){
 if(!d.slot)return ''
 const paid=d.win===undefined?d.payout:d.win?d.price:d.cashback
 const delta=addCoins(addCoins(paid,d.rebate),-d.stake)
 return `<p class="welcomeResult">Стартовая защита ${d.slot}/3 · +${num(d.rebate)} мон.<br>Итог с учётом входа и предметов · ${delta>0?'+':''}${num(delta)} мон.</p>`
}
function receipt(d,owner=S.player.id){
 const p=d.proof
 if(!p)return ''
 const details=encodeURIComponent(JSON.stringify({...d,owner}))
 return `<details class="proof"><summary>Проверить раунд №${p.nonce}</summary>
 <p>Хеш до старта</p><code>${p.commitment}</code>
 <p>Секрет сервера</p><code>${p.secret}</code>
 <p>Сообщение HMAC-SHA256</p><code>${esc(message(p.mode,p.client,p.nonce,0))}</code>
 <p>${p.mode==='daily'?'Бонус '+d.daily+' · Доплата '+d.extraDaily+' при билете ниже '+d.extraChance+' · Выпал '+p.ticket+' из 0–99 · Итого '+d.payout:p.mode==='radar'?'Сектор '+(p.ticket+1)+' · Направления '+(isOrbit(d.centers)?'Орбита · '+(d.centers[1]+1):d.centers.map(i=>i+1).join(' / '))+' · Вход '+d.stake+' · Коэффициент '+d.radar+'% · Выплата '+d.payout:p.mode==='flight'?'Веса '+d.weights.join(' / ')+' · Выпал номер '+p.ticket+' · Точка отказа '+d.stop:'Выпало '+p.ticket+' из 0–'+((d.size??10000)-1)+' · Для победы нужно меньше '+(d.threshold??d.odds)+'. Коэффициент '+d.rate+'% · Предел '+d.cap+'% · Кешбэк '+d.percent+'%'} </p>
 ${btn('checkround','Пересчитать в браузере','','data-proof="'+details+'"')}</details>`
}
function terms(d){
 const {nonce,client,mode,commitment}=d.proof
 const config=mode==='daily'?[d.daily,d.extraDaily,d.extraChance]:mode==='radar'?[d.centers,d.radar]:mode==='flight'?[d.rates,d.weights]:[d.item,d.price,d.cap,d.rate,d.percent]
 if(mode!=='daily'&&d.slot!==undefined)config.push(d.slot)
 return JSON.stringify([nonce,client,mode,commitment,d.stake,...config])
}
async function checkRound(button){
 try{
  const d=JSON.parse(decodeURIComponent(button.dataset.proof))
  const prior=localStorage['air-proof-'+d.owner+'-'+d.proof.nonce]
  const valid=await verify(d)&&(!prior||prior===terms(d))
  button.textContent=valid?(prior?'Хеш и результат совпадают':'Расчёт совпадает · Хеш не сохранён'):'Данные не совпадают'
 }catch{button.textContent='Ошибка проверки'}
}
let streamTick,nextPoll=0,polling=false
async function refreshStream(){
 if(S.portable||polling||Date.now()<nextPoll||!['/','/radar','/airdrop','/rewards','/history'].includes(route()))return
 nextPoll=Date.now()+6000
 polling=true
 const before=S
 try{
  const {live,activity}=await request('stream')
  if(before!==S||busy)return
  S.live=live;S.rules.activity=activity
  renderStream()
 }catch{if(S===before){S.live=null;renderStream()}}
 finally{polling=false}
}
function renderStream(force=false){
 if(['/account','/referrals','/admin'].includes(route()))return
 const a=S.rules.activity
 if(!a)return
 if(force){
  $('main').insertAdjacentHTML('afterbegin','<div id="airStream"></div>')
  streamTick=null
 }
 const stream=$('#airStream')
 if(!stream)return
 if(!a.online&&!a.feed){stream.innerHTML='';streamTick=null;return}
 const now=Date.now()+clockDiff
 const tick=Math.floor(now/(a.seconds*1000))
 const key=[tick,JSON.stringify(S.live),JSON.stringify(a)].join('/')
 if(streamTick===key)return
 streamTick=key
 const {count,rows}=activityAt(now,S.rules,S.items)
 const real=S.portable?localRounds(S.events):(S.live?.rows||[])
 const list=a.feed?mixRounds(real,a.realOnly?[]:rows):[]
 const label=S.portable?'На устройстве':'На сервере'
 const countLabel=a.online&&!S.portable?(S.live?num(S.live.online)+' онлайн':'Нет связи'):'Раунды'
 const pos=stream.querySelector?.('.feedRow')?.scrollLeft||0
 stream.innerHTML=`<div class="streamBar"><a href="/admin" title="Активны в последние 60 секунд · Настройки"><span>${label}<b>${countLabel}</b>${a.online&&!a.realOnly?'<small>Демо · '+num(count)+'</small>':''}</span></a>
 <div class="feedRow" tabindex="0" aria-label="Последние раунды">${list.map((r,i)=>`<div class="feedEntry" ${!i&&!force?'data-new':''}>${r.item!==undefined?image(r.item):icon(r.mode==='Аирдроп'?'plane':'target',24)}
 <div><small><i class="${r.demo?'synthetic':'actual'}">${r.demo?'Демо':S.portable?'Вы':'Игра'}</i> ${esc(S.portable&&!r.demo?S.player.name:r.name)} · ${r.mode}</small><b>${num(r.stake)} → <em class="${r.pay>=r.stake?'gain':'low'}">${num(r.pay)}</em></b></div></div>`).join('')|| (a.feed?'<small>Здесь появятся завершённые раунды</small>':'')}</div></div>`
 const row=stream.querySelector?.('.feedRow')
 if(row)row.scrollLeft=pos
}
function activityForm(){
 const a=S.rules.activity
 return `<form class="box tuning" data-form="activity"><h2>Лента и онлайн</h2>
 <p>Реальные раунды отмечены отдельно. На сервере онлайн учитывает профили, активные за 60 секунд. Демо-счётчик и записи «Демо» моделируются независимо. В автономной версии видны только свои раунды и симуляция.</p>
 <div class="switches"><label><input type="checkbox" name="online" ${a.online?'checked':''}>Показывать онлайн</label><label><input type="checkbox" name="feed" ${a.feed?'checked':''}>Показывать ленту</label><label><input type="checkbox" name="realOnly" ${a.realOnly?'checked':''}>Без симуляции</label></div>
 <div class="fields">${[['min','Минимум'],['max','Максимум'],['seconds','Интервал, сек.']].map(([k,l])=>`<label>${l}<input type="number" required name="${k}" min="${k==='seconds'?2:0}" max="${k==='seconds'?120:99999}" value="${a[k]}"></label>`).join('')}</div>
 <p>Новые записи появляются каждые 2–120 секунд. При нулевом демо-онлайне остаются игровые записи.</p>
 <button class="primary">Применить</button></form>`
}
function reportTable(headers,rows){
 return '<div class="reportWrap"><table class="report"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([label,...values])=>'<tr><th>'+label+'</th>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
let journalDays=30,journalRows=null,journalRequest=0
async function showJournal(days){
 const stamp=++journalRequest
 journalDays=days;journalRows=null;render()
 if(S.portable)return
 try{
  const {result}=await request('admin/statistics',{days})
  if(stamp===journalRequest&&tab===7&&S.admin){journalRows=result;render()}
 }catch(e){if(tab===7)toast(e.message)}
}
function overview(){
 const rows=S.portable?journalSummary(journalDays,Date.now(),S.archive||{},S.events):journalRows
 const range=[[1,'Сегодня'],[7,'7 дней'],[30,'30 дней'],[0,'Всё время']]
 const controls=`<div class="bookTools"><div>${range.map(([days,t])=>btn('period-'+days,t,days===journalDays?'selected':'')).join('')}</div>${btn('period-'+journalDays,'Обновить')}</div>`
 if(!rows)return controls+'<p>Запрашиваем итоги журнала…</p>'
 const total={label:'Всего'}
 for(const key of ['staked','returned','rounds','profit'])total[key]=rows.reduce((n,r)=>n+r[key],0)
 const fmt=n=>num(Number(n.toFixed(2)))
 const fraction=(a,b)=>b?fmt(a/b*100)+'%':'—'
 return `${controls}<section class="book"><div class="bookTitle"><h2>Завершённые раунды</h2><span>${S.portable?'Этот браузер':'Все игроки'} · дни по UTC</span></div>
 <div class="bookLead">${[['Сыграно',num(total.rounds)],['Оборот',fmt(total.staked)],['Возврат игрокам',fraction(total.returned,total.staked)],['Игровой доход',fmt(total.profit)]].map(([label,v])=>`<div>${label}<strong>${v}</strong></div>`).join('')}</div>
 <div class="bookSection"><h3>Доля оборота</h3>
 ${rows.map(r=>`<div class="journalBar"><span>${r.label}</span><progress max="${total.staked||1}" value="${r.staked}"></progress><b>${fraction(r.staked,total.staked)}</b></div>`).join('')}
 </div><div class="bookSection"><h3>Итоги по играм</h3>
 ${reportTable(['Режим','Раунды','Ср. вход','Оборот','Выплаты','Доход','Маржа'],[...rows,total].map(r=>[r.label,num(r.rounds),r.rounds?fmt(r.staked/r.rounds):'—',fmt(r.staked),fmt(r.returned),fmt(r.profit),fraction(r.profit,r.staked)]))}
 <p>${total.rounds?'В выплатах учтены скины по цене получения, кешбэк и защита новичков. Игровой доход показан до ежедневных бонусов, реферальных наград и расходов.':'За этот период нет завершённых раундов.'} ${S.portable?'В демо учитываются сохранённые события и накопленные итоги с момента обновления. Примеры из ленты исключены.':''}</p></div></section>`
}
let scenario={...forecastSample.scenario},lastModel=null,openParameters=false
function scenarioForm(){
 const pickMode=(k,a,b)=>`<select name="${k}"><option value="1" ${scenario[k]?'selected':''}>${a}</option><option value="0" ${scenario[k]?'':'selected'}>${b}</option></select>`
 const titles={users:'Активность',deposit:'Баланс и вывод',upgrade:'Режимы',months:'Возвращаемость и срок',runs:'Расчёт'}
 let fields=''
 for(const [k,l,,min,max] of scenarioFields){
  if(titles[k])fields+=(fields?'</div>':'')+'<h3>'+titles[k]+'</h3><div class="fields">'
  fields+=`<label>${l}<input type="number" name="${k}" min="${min}" max="${max}" value="${scenario[k]}" required></label>`
 }
 const freshReport=lastModel?.rev===S.rules.rev?lastModel:null
 const data=freshReport?.data||savedForecast(S.rules,scenario)
 const body=freshReport?.html||(data?portfolioTable(data,scenario):'<p>Для этих параметров ещё нет прогноза. Нажмите «Рассчитать».</p>')
 return `<form class="bookForm tuning" data-form="simulation">
 <div class="bookTools"><div><button type="button" class="${scenario.retention===80&&!scenario.mixed?'selected':''}" data-a="exitcase">Возврат 80%</button><button type="button" class="${scenario.retention===100&&!scenario.mixed?'selected':''}" data-a="stablecase">Все остаются</button></div>
 <div><button type="button" data-a="sheet" ${data?'':'disabled'}>Скачать CSV</button><button class="primary" type="submit">Рассчитать</button></div></div>
 <div class="bookNote">${num(scenario.users)} на старте · ${scenario.days} дн. в месяц · ${scenario.rounds} раундов в день · вход ${num(scenario.stake)} · возврат ${scenario.retention}% · ${scenario.refill?'с заменой':'без замены'} · ${scenario.invited}% приглашены</div>
 <details class="bookConfig" ${openParameters?'open':''}><summary>Параметры модели</summary>
 <div class="box tuning">
 <p>Все суммы в виртуальных монетах. Взносы и выводы условные. В демо нет платежей. За каждые 24 часа доступно ${num(S.rules.daily)} мон. и ещё ${num(S.rules.extraDaily)} с шансом ${S.rules.extraChance}%. Суммы меняются в настройках. Новые игроки получают защиту первых трёх раундов один раз.</p>
 <div class="row"><button type="button" data-a="basecase">10 игровых дней</button><button type="button" data-a="maxcase">Максимум бонусов</button><button type="button" data-a="guestcase">Старт гостя</button><button type="button" data-a="orbitcase">Орбита · 2 000 прогонов</button></div>
 <div class="fields"><label>Состав игроков${pickMode('mixed','Разные профили','Одинаковый план')}</label><label>Доплата при получении${pickMode('full','Всегда максимум','По шансу из настроек')}</label><label>После ухода участника${pickMode('refill','Приходит новичок','Без замены')}</label></div>
 ${fields}</div>
 <details><summary>Как играют участники</summary><p>Базовый сценарий предполагает платный первый взнос. Для гостей бесплатный старт равен 2 500 плюс стоимость 12 стартовых предметов при продаже. Бонус доступен все 30 дней, включая дни без игры. Для проверки максимальных расходов выберите «Всегда максимум» и 100% получений. При нехватке баланса участник довносит средства до лимита, затем пропускает оставшиеся раунды дня. В конце дня он выводит всё сверх заданного остатка.</p>
 <p>В первом раунде новичка защита покрывает до 100 монет потери, в двух следующих — половину потери до 50 монет за раунд. Возвраты включены в расходы на бонусы.</p>
 <p>Предметы сразу продаются по номиналу. Цена цели расчётная. При одинаковом плане все выходят на выбранном участке и используют случайные схемы Пеленга.</p>
 <p>В смешанной модели 10% только получают бонус без взносов. Ещё 30% играют половину раундов с выходом не позже 4-го участка и схемой «Охват». 45% играют по плану со схемой «Баланс», 15% играют вдвое чаще со схемой «В точку». Профиль сохраняется на весь срок. Исход определяется правилами конкретного раунда.</p><p> После минимум 10 игр и смены дня при остатке меньше монеты модель списывает 50% чистого проигрыша за вычетом прошлых начислений. Учитываются все взносы и довнесения за вычетом выводов и остатка. Подарки не входят в базу. Промокоды и розыгрыши можно учесть в прочих расходах. Комиссию за вывод платит площадка. Зерно позволяет повторить прогноз и не влияет на игру.</p></details>
 <p>Доля вернувшихся задаёт вероятность продолжить в следующем месяце. Ушедший выводит остаток с комиссией за счёт площадки. Баланс и использованная защита у остальных сохраняются. Лимит довнесений и постоянные расходы учитываются каждый месяц. Стоимость привлечения замены внесите в прочие расходы.</p>
 <button class="primary" type="submit">Применить и рассчитать</button></div></details>
 <div id="monthReport" aria-live="polite">${body}</div></form>`
}
function outlook(rows,c,fmt){
 const final=rows.at(-1),first=rows[0]
 const bound=Math.max(1,...rows.map(r=>Math.abs(r.net.avg)))
 const sign=x=>'<b class="'+(x<0?'low':'gain')+'">'+(x>0?'+':'')+fmt(x)+'</b>'
 const over=rows.find(r=>r.net.avg<0)
 const spend=Math.floor(c.cost+first.net.p05)
 return `<h2>Прогноз на ${c.months} мес. · ${num(c.runs)} прогонов</h2>
 <div class="scoreline"><div>Итог за срок<strong>${sign(final.total.avg)}</strong></div><div>Риск убытка за срок<strong>${fmt(final.total.loss)}%</strong></div><div>Профилей к концу<strong>${fmt(final.active)}</strong></div></div>
 <div class="netBars" aria-label="Средний результат каждого месяца">${rows.map(r=>{
  const w=Math.abs(r.net.avg)/bound*50
  return '<div><span>Мес. '+r.month+'</span><div><i style="width:'+w+'%;left:'+(r.net.avg<0?50-w:50)+'%;background:'+(r.net.avg<0?'#ff997e':'#7edfb7')+'"></i></div>'+sign(r.net.avg)+'</div>'
 }).join('')}</div>
 <p>${over?'Первый месяц с отрицательным средним результатом — '+over.month+'-й.':'Средний результат каждого месяца неотрицательный.'} В центральных 90% прогонов итог за весь срок от ${fmt(final.total.p05)} до ${fmt(final.total.p95)} мон.</p>
 ${reportTable(['Мес.','Профили','Играли','В плюсе за месяц','Выводы','Итог месяца','Риск убытка','Накоплено'],rows.map(r=>[r.month,fmt(r.active),fmt(r.played),fmt(r.winners),fmt(r.cash),sign(r.net.avg),fmt(r.net.loss)+'%',sign(r.total.avg)]))}
 <p>За весь срок в плюсе в среднем ${fmt(final.ahead)} из ${fmt(final.unique)} игравших. Учитываем и ушедших. В столбцы «Играли» и «В плюсе за месяц» входят только те, кто сыграл хотя бы один раунд за месяц. Первоначальный взнос и довнесения вычтены. Дробные числа — средние по прогонам.</p>
 <p>При тех же результатах игр и комиссиях ${spend>=0?'ориентир для прочих расходов в первый месяц — до '+num(spend)+' мон. по 5-му процентилю.':'в нижних 5% случаев нет запаса даже при нулевых прочих расходах.'} В модели заложено ${num(c.cost)} мон. ежемесячно.</p>`
}
function exitReport(rows,b,c,fmt){
 const initial=rows[0],final=initial.fees-initial.excess
 const stress=recoveryStress({rate:94,cap:80,cashback:2})
 const options=[
  ['Без наград',0,b.before,b.loss],
  ['Сразу',initial.fees,initial.net,initial.loss],
  ['Только при закрытии',final,b.closedNet,b.closedLoss],
  ['Бюджет 50%',b.pool,b.after,b.loss],
  ['Бюджет 25%',b.quarter,b.afterQuarter,b.loss]
 ]
 return `<section class="exitStudy"><h2>Если игрок выиграл и ушёл</h2>
 <p>Отдельный расчёт за ${c.months} мес. В конце срока все оставшиеся игроки выводят баланс. Учитываем комиссию за этот вывод и все причитающиеся награды, даже если срок ожидания ещё не истёк.</p>
 ${reportTable(['Когда платим','Награды','Итог площадки','Риск убытка'],options.map(([label,fees,net,risk])=>[label,fmt(fees),fmt(net),fmt(risk)+'%']))}
 <p>«Сразу» означает выплату при первом выполнении условий. «Только при закрытии» исключает досрочную выплату. Бюджет ограничивает общую сумму наград долей положительного результата всей группы после расходов. При нехватке бюджета награды уменьшаются пропорционально. Это сравнение фиксированных сценариев. Текущие параметры и расчёт бюджета находятся во вкладке «Рефералы».</p>
 <h3>Ожидание после последней операции</h3>
 ${reportTable(['Срок','Переплата','Вероятность переплаты','Профилей с переплатой','Итог площадки'],rows.map(r=>[r.days?r.days+' дн.':'Сразу',fmt(r.excess),fmt(r.any)+'%',fmt(r.affected),fmt(r.net)]))}
 <p>Переплата — часть уже выданных наград сверх окончательной доли. Считаем её один раз. Любая операция, в том числе получение бонуса, прерывает ожидание. Если бонус забирают ежедневно, в модели может не быть длинных перерывов с возвратом.</p>
 <details><summary>Отдельный пример · 100 игроков уже проиграли по 5 000</summary>
 <p>Фиксированный учебный сценарий. Возвращаются 80 человек. Каждый вносит 3 000 и с шансом 28,2% получает предмет за 10 000. После вывода все уходят. Для каждого победителя ранее выплаченные 2 500 становятся переплатой.</p>
 ${reportTable(['Ожидание','Вернулись после выплаты','Средняя переплата'],stress.map(r=>[r.days?r.days+' дн.':'Сразу',r.tooLate,fmt(r.excess)]))}
 <p>Сроки возврата заданы для примера. Они не измерялись на пользователях сайта.</p></details></section>`
}
function monthReport({portfolio,timeline,summary:m,margin,lossPercent,positivePercent,budget,cohorts,recovery,closing},c){
 const fmt=v=>num(+v.toFixed(2))
 const cap=Math.max(0,Math.ceil(budget.p01)-1)
 return `${portfolioTable(portfolio,c)}<details class="bookLegacy"><summary>Для сравнения · прежняя схема без общего лимита</summary><p>Здесь собраны контрольные сценарии. Они не входят в итог выше.</p>${exitReport(recovery,closing,c,fmt)}${outlook(timeline,c,fmt)}<h2>Первый месяц · ${num(c.users)} профилей</h2>
 <div class="scoreline">${[['После затрат',m.net.avg],['Выводы',m.outgoing.avg],['Остатки',m.liability.avg]].map(([k,v])=>'<div>'+k+'<strong class="'+(v<0?'low':'')+'">'+fmt(v)+'</strong></div>').join('')}</div>
 <p>Маржа по сыгранным режимам ${num(+margin.toFixed(4))}%. Прибыльных месяцев ${fmt(positivePercent)}%, убыточных ${fmt(lossPercent)}%. В нижнем 1% прогонов за первый месяц результат не превышал ${fmt(m.net.p01)} мон.</p>
 <p>В этой сравнительной модели вычтены мгновенные выплаты 50% без холда и бюджета. Настройки вкладки «Рефералы» здесь не применяются. В среднем за месяц ${fmt(m.partnerCost.avg)} мон. Из них в среднем ${fmt(m.partnerAdjustment.avg)} мон. выплачено сверх текущей доли после перерасчёта. Эта разница остаётся расходом и повторно не вычитается. В демоверсии старт бесплатный. Для его оценки выберите «Старт гостя».</p>
 <h3>Бюджет на 30 дней</h3>
 <p class="${m.net.avg<=0?'low':''}">За первый месяц стартовая защита обходится в среднем в ${fmt(m.rebates.avg)} мон. при доле новичков ${c.newcomers}%. ${m.net.avg<=0?'В этом сценарии расходы в среднем превышают доход.':''}</p>
 <p>При максимуме ${num(budget.maxDaily)} мон. на человека в день общая сумма выдач ограничена ${num(budget.expense)} мон. за месяц для этой группы. Средняя точка безубыточности при ежедневной выдаче всем составляет ${fmt(budget.mean)} мон. на игрока в день.</p>
 <p>${cap?'По нижнему 1-му процентилю бюджета ориентир до '+num(cap)+' мон. в день.':'Даже без ежедневной выдачи в нижнем 1% прогонов нет запаса.'} Оценка сохраняет оборот и расходы текущего прогона. После изменения бонуса повторите расчёт. Прибыль не гарантирована.</p>
 ${reportTable(['Профиль','Участников','В плюсе','Итог на человека'],cohorts.map(g=>[g.name,fmt(g.players),fmt(g.positive),fmt(g.delta)]))}
 <p>Итог игрока учитывает все выводы, остаток и личные взносы. В результат площадки дополнительно входят её расходы.</p>
 ${reportTable(['За месяц','Среднее','5%','Медиана','95%'],Object.entries(indicators).map(([k,l])=>[l,...['avg','p05','median','p95'].map(p=>fmt(m[k][p]))]))}
 <p>Столбцы 5% и 95% показывают границы центральных 90% результатов. Границы считаются для каждой строки отдельно. Игрок в плюсе, если выводы и остаток превышают его взносы.</p>
 <p>В первом месяце результат = взносы − выводы − остатки − расходы. В остальных месяцах добавляется входящий остаток. Вывод при полном закрытии включает все остатки. В помесячном отчёте нет комиссии за гипотетическое закрытие. Она включена в отдельное сравнение при уходе. Это сценарий поведения, фактические показатели могут отличаться.</p></details>`
}
async function simulateMonth(form,b){
 const report=$('#monthReport'),submit=form.querySelector('[type=submit]')
 const c=Object.fromEntries(Object.entries(b).map(([k,v])=>[k,+v]))
 submit.disabled=true
 for(const input of form.querySelectorAll('input,select,button'))input.disabled=true
 const config=form.querySelector('.bookConfig')
 if(config&&'open' in config)config.open=false
 lastModel=null
 try{
  const result=await monteCarlo(S.rules,c,async(done,runs)=>{
   if(!form.isConnected||!submit.disabled)throw Error('Расчёт остановлен')
   report.textContent='Считаем прогоны · '+num(done)+' / '+num(runs)
   await new Promise(resolve=>setTimeout(resolve,0))
  })
  if(!form.isConnected||!submit.disabled)return
  scenario=c
  lastModel={rev:S.rules.rev,html:monthReport(result,c),data:result.portfolio}
  openParameters=false
  const panel=form.querySelector('.bookConfig')
  if(panel&&'open' in panel){
   panel.open=false
   form.querySelector('[data-a=sheet]').disabled=false
   form.querySelector('.bookNote').textContent=num(c.users)+' на старте · '+c.days+' дн. в месяц · '+c.rounds+' раундов в день · вход '+num(c.stake)+' · возврат '+c.retention+'% · '+(c.refill?'с заменой':'без замены')+' · '+c.invited+'% приглашены'
   form.querySelectorAll('.bookTools button.selected').forEach(el=>el.classList.remove('selected'))
  }
  report.innerHTML=lastModel.html
  }catch(e){report.textContent=e.message}
 finally{
  for(const input of form.querySelectorAll('input,select,button'))input.disabled=false
  if(!lastModel&&form.isConnected)form.querySelector('[data-a=sheet]').disabled=true
 }
}
const growth=growthPanel(localStorage,toast)
function growthAdmin(){return growth.view(S.rules,S.portable)}
function showFund(form){
 const value=k=>form.elements.namedItem(k).valueAsNumber
 $('#fundPreview').textContent=fundPreview(value('budgetPct'),value('expenses'),$('#fundExample').valueAsNumber,num)
}
function refAdmin(){return referralAdmin(S,num)}
function adminTabs(names){
 const home=Number(localStorage.getItem?.(S.portable?'air-demo-home':'air-server-home'))
 return '<div class="adminNav"><div class="tabs">'+names.map((t,i)=>btn('tab-'+i,t,i===tab?'active':'')).join('')+'</div><label>При открытии<select id="adminHome">'+names.map((t,i)=>'<option value="'+i+'" '+(home===i?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div>'
}
function demoAdmin(){
 const pages=[scenarioForm,overview,settingsForm,activityForm,calculator,refAdmin,growthAdmin]
 $('main').innerHTML=`<section class="page"><div><h1>Админ-панель</h1><p>Настройки и статистика этого браузера</p></div>
 ${adminTabs(['Монте-Карло','Сводка','Настройки','Лента и онлайн','За раунд','Рефералы','Привлечение'])}${pages[tab]()}</section>`
 if(tab===2)forecast()
 if(tab===4)compute(S)
}

function settingsForm(){
 const s=S.rules
 const field=(title,key,value,min,max,step=1)=>`<label>${title}<input type="number" name="${key}" ${key==="radar"&&S.oldVersion?"disabled":""} value="${value}" min="${min}" max="${max}" step="${step}" required></label>`
 return `<form class="box tuning" data-form="settings">
 <h2>Ежедневный бонус</h2><div class="fields">
 ${field('Гарантировано','daily',s.daily,1,100000)}${field('Доплата','extraDaily',s.extraDaily,0,100000)}${field('Шанс доплаты, %','extraChance',s.extraChance,0,100)}</div>
 <output id="bonusCost"></output>
 <h2>Апгрейд</h2><div class="fields">
 ${field('Макс. шанс, %','cap',s.cap,1,95)}${field('Коэффициент, %','rate',s.rate,50,100)}${field('Кешбэк при проигрыше, %','cashback',s.cashback,0,100)}</div>
 <div class="fields"><label>Быстрые шансы, %<input required name="chances" value="${s.chances.join(' ')}"></label><label>Множители цены<input required name="multipliers" value="${s.multipliers.map(num).join(' ')}"></label></div>
 <p>До пяти значений в строке, через пробел по возрастанию. Шансы не выше лимита. Коэффициент должен быть больше лимита. Дробные выплаты сохраняются на балансе.</p>
 <h2>Пеленг</h2><div class="fields">${field(S.oldVersion?'Коэффициент в демо, %':'Коэффициент выплаты, %','radar',s.radar,76,100)}</div>
 <h2>Аирдроп</h2><h3>Множители выплаты</h3>
 <div class="fields">${s.rates.slice(1).map((r,i)=>field('Участок '+(i+1),'r'+i,r/100,.01,100,.01)).join('')}</div>
 <h3>Веса исходов</h3><div class="fields">${s.weights.map((w,i)=>field(i===3?'Доставка':'Отказ на '+(5+i)+'-м','w'+i,w,1,1000)).join('')}</div>
 <p>Средняя выплата при любом выходе не может превышать вход. Сумма коэффициента апгрейда и кешбэка ограничена 100%. Вероятность исхода равна его весу, делённому на сумму весов. При равных весах каждый исход имеет шанс 25%. Первые 4 участка безопасны. Изменения действуют со следующего рейса.</p>
 <output id="forecast"></output><button class="primary">Сохранить настройки</button></form>`
}
function forecast(){
 const out=$('#forecast')
 if(!out)return
 const b=new FormData(out.closest('form')),w=[0,1,2,3].map(i=>+b.get('w'+i))
 const daily=+b.get('daily'),extra=+b.get('extraDaily'),chance=+b.get('extraChance')
 $('#bonusCost').textContent='Средняя выплата '+num(daily+extra*chance/100)+' мон. · На 100 игроков за 30 дней в среднем '+num(3000*(daily+extra*chance/100))+', максимум '+num(3000*(daily+(chance?extra:0)))+' мон.'
 const expected=Array.from({length:7},(_,i)=>+b.get('r'+i)*100*w.slice(Math.max(0,i-3)).reduce((x,y)=>x+y,0)/w.reduce((x,y)=>x+y,0))
 const best=Math.max(...expected)
 const upper=+b.get('rate')+Number(b.get('cashback'))
 out.textContent='Риск перехода на участок '+[4,5,6].map(i=>(i+1)+' — '+num(risk(i,w)||0)+'%').join('   ·   ')+
  (Number.isFinite(best)?' • Максимальный возврат Аирдропа '+num(best)+'% на участке '+(expected.indexOf(best)+1)+'.':'')+
  (best>100?' Внимание, при таком выходе площадка в среднем теряет монеты.':'')+
  (upper>100?' На дорогих целях возврат Апгрейда с кешбэком может превысить 100%.':'')
}


function head(){
  const nav=[['/','up','Апгрейд'],['/airdrop','plane','Аирдроп'],[S.oldVersion?'/mobile.html#/radar':'/radar','target','Пеленг'],['/rewards','gift','Награды'],['/referrals','crew','Друзья'],['/history','history','История']]
  $('header').innerHTML=`<a class="brand" href="/"><img src="/assets/air.png" alt="">AIR<span>GRADE</span></a>
  <nav>${nav.map(([url,i,t])=>`<a class="${route()===url?'active':''}" href="${url}">${icon(i)}${t}</a>`).join('')}</nav>
  <div class="account">${ib('sound',muted?'mute':'sound',muted?'Включить звук':'Выключить звук')}
  ${btn('fund',cost(S.player.balance)+'<b>'+icon('plus',17)+'</b>','balance','aria-label="Баланс и бонусы"')}
  <a class="profile" href="/account" title="Открыть профиль" aria-label="${S.portable||S.auth?.signedIn?'Открыть профиль':'Войти или открыть гостевой профиль'}" ${route()==='/account'?'aria-current="page"':''}><span class="avatar">${image(S.player.avatar??11)}</span><span class="player">${esc(S.player.name)}<small>${S.portable?'Демо':S.auth?.signedIn?'Профиль':'Войти'}</small></span>${icon('user',16)}</a></div>`
}
function render(){
 head()
 if(route()==='/'){
  $('main').innerHTML='<section class="arena"></section><div class="jump"><button data-a="choose">Инвентарь ↓</button><button data-a="aim">Цели ↓</button></div><div class="panels"><div class="panel" id="left"></div><div class="panel" id="right"></div></div>'
  board();panel(0);panel(1)
 }else if(route()==='/radar'){
  $('main').innerHTML=radarView(S,cost,btn,icon,events)
  updatePay(S,cost)
 }else if(route()==='/airdrop'){hangar()}else if(route()==='/account'){
  $('main').innerHTML=playerView(S,{esc,btn,icon,image,cost,num,tier,gradeClass,events,games},profileTab,profileGame)
 }else if(route()==='/referrals')$('main').innerHTML=referralView(S,{cost,num,esc,icon})
 else if(route()==='/admin')admin()
 else if(route()==='/rewards')rewards()
 else $('main').innerHTML=`<section class="page"><h1>История</h1>${events(S.events)}</section>`
 $('main').insertAdjacentHTML('afterbegin',welcomeNote())
 renderStream(true)
 $('main').insertAdjacentHTML('beforeend',`<footer><span>AIR GRADE · Демо · Без вывода предметов</span><a href="/admin">${icon('shield',16)}Админ-панель</a></footer>`)
}
function podium(ids,left){
 if(left&&!ids.length)return `<div class="pod blue"><div class="slotlabel">С баланса</div><div class="exhibit cash">${coin}</div><strong id="cashsum">${cost(extra)}</strong>${btn('choose','Выбрать скины','plain')}</div>`
 const x=item(ids[0])
 return `<div class="pod ${x?gradeClass(x):''}">
 <div class="slotlabel">${left?(ids.length>1?'Выбрано · '+ids.length:'Ваш предмет'):'Цель апгрейда'}${x?ib(left?'clear':'untarget','x','Убрать выбор'):''}</div>
 <div class="exhibit ${ids.length>1?'many':''}">${x?ids.map(image).join(''):btn(left?'choose':'aim',icon('plus',34),'empty','aria-label="К выбору"')}</div>
 <strong title="${esc(x?.name||'')}">${!x?'Выберите предмет':ids.length>1?'Выбрано — '+ids.length:esc(x.name)}</strong>
 ${x?'<div class="podPrice">'+(ids.length===1?tier(x):'')+cost(left?base():x.price)+'</div>':'<small>В списке ниже</small>'}</div>`
}
function board(){
 const max=limit(),price=item(target)?.price||0
 $('.arena').innerHTML=`<div class="toolbar">${btn('help',icon('help',17)+'Как играть?')}${btn('fair',icon('shield',16)+' Раунд №'+S.fair.nonce)}${btn('fast',icon('bolt',16)+'Быстро <i></i>',fast?'on':'','aria-pressed="'+fast+'"')}</div>
 <div class="stage">
 ${podium(inputs().map(x=>x.item),true)}
 ${instrument(quote(base()+extra,price,S.rules).odds)}
 ${podium(target===null?[]:[target],false)}
 <div class="boost"><label for="extra">${base()?'Добавить с баланса':'Сумма апгрейда'} <button id="added" data-a="amount" title="Ввести сумму"></button></label><input id="extra" type="range" min="0" max="${max}" value="${extra}" ${!max?'disabled':''}></div>
 ${btn('roll',icon('up',24)+'Апгрейд','primary roll')}
 <div class="mult"><div><span>Цена</span>${S.rules.multipliers.map(n=>btn('multi-'+n,mult(n))).join('')}</div>
 <div><span>Шанс</span>${S.rules.chances.map(n=>btn('chance-'+n,n+'%')).join('')}</div></div></div><div id="hint" data-cap="Максимальный шанс ${S.rules.cap}%"></div>`
 update()
}
function update(){
 const price=item(target)?.price||0,stake=base()+extra
 const q=quote(stake,price,S.rules), valid=q.valid, odds=valid?q.odds:0
 $('#arc').setAttribute('stroke-dasharray',odds+' 10000')
 $('#percent').textContent=!valid&&stake&&price?'—':pct(odds)
 $('#percent').setAttribute('data-length',$('#percent').textContent.length)
 $('#factor').textContent=valid?mult(price/stake):'—'
 $('#factor').title=valid?num(stake)+' → '+num(price):''
 $('#added').innerHTML=cost(extra)
 $('#extra').style.setProperty('--pos',extra/Math.max(1,+$('#extra').max)*100+'%')
 $('.roll').disabled=!valid||busy
 if($('#cashsum'))$('#cashsum').innerHTML=cost(extra)
 document.querySelectorAll('.mult button').forEach(el=>el.disabled=!stake)
 $('#hint').textContent=!stake?'Выберите скины или укажите сумму с баланса':!price?'Выберите цель апгрейда':!valid?'Выберите цель дороже или уберите часть предметов':(odds===100*S.rules.cap?'Максимум · ':'')+('При неудаче · '+num(addCoins(refund(stake,S.rules.cashback),withWelcome({stake,win:false,cashback:refund(stake,S.rules.cashback)},nextSlot()).rebate))+' мон. с учётом возвратов')
}

function panel(k){
 const f=filters[k]
 $(k?'#right':'#left').innerHTML=`<div class="phead">${k?'<h3>'+icon('target')+'Цель апгрейда</h3>':btn('inventory',icon('bag',19)+'Инвентарь <small>'+S.inventory.length+'</small>',!shop?'active':'')+btn('shop',icon('shop',19)+'Магазин',shop?'active':'')}
 <div class="tools">${k?ib('random','shuffle','Случайная цель'):shop?ib('shuffle','shuffle','Перемешать') : ''}${ib('sort-'+k,'sort',['Сортировать по возрастанию цены','Сортировать по убыванию цены','Исходный порядок'][f.sort])}</div></div>
 <div class="filters">
 <label>${icon('search',16)}<input type="search" data-k="${k}" placeholder="Поиск" aria-label="Поиск ${k?'цели':'предмета'}" value="${esc(f.q)}"></label>
 <select aria-label="Категория" data-game="${k}">${games.map((g,i)=>`<option value="${i}" ${i===f.game?'selected':''}>${g}</option>`).join('')}</select>
 ${btn('price-'+k,icon('filter',16)+(f.min||f.max?'Цена ✓':'Цена')+(f.sort?f.sort===1?' ↑':' ↓':''))}</div>
 <div class="grid" id="grid${k}"></div>`
 grid(k)
}
function grid(k){
 const f=filters[k],inv=!k&&!shop,stake=base()+extra
 const rows=(inv?S.inventory.map(i=>({...item(i.item),price:i.price,key:i.id})):available().map(x=>({...x,key:x.id}))).filter(x=>(!f.game||x.game===games[f.game])&&x.name.toLowerCase().includes(f.q.toLowerCase().trim())&&x.price>=Number(f.min)&&(!f.max||x.price<=Number(f.max)))
 if(f.sort)rows.sort((a,b)=>(a.price-b.price)*(f.sort===1?1:-1))
 else if(!inv){
  const rank=x=>x.id===target&&k?-1:order.indexOf(x.id)
  rows.sort((a,b)=>(k?Number(quote(stake,b.price,S.rules).valid)-Number(quote(stake,a.price,S.rules).valid):0)||rank(a)-rank(b))
 }
 const root=$('#grid'+k),oldTop=root.scrollTop
 root.innerHTML=rows.map((x,index)=>{
  const active=inv?selected.includes(x.key):k&&x.id===target
  return btn((inv?'select-':k?'target-':'buy-')+x.key,`<div class="art">${image(x.id,index>11)}</div><span class="game">${x.game}</span>${tier(x)}<span class="iname">${esc(x.grade==="Mythical"?x.name.replace(/^Mythical /,""):x.name)}</span>${cost(x.price)}${active?'<b>'+icon('check',14)+'</b>':''}`,'card'+gradeClass(x)+(active?' picked':''),`title="${esc(x.name)} · ${x.game} · ${x.grade} · ${x.source}" aria-pressed="${!!active}"`)
 }).join('')||`<div class="nothing">${inv&&!S.inventory.length?'Инвентарь пуст':'Ничего не найдено'} ${inv&&!S.inventory.length?btn('shop','В магазин'):btn('reset-'+k,'Сбросить фильтры')}</div>`
 root.scrollTop=oldTop
}
const labels={topup:'Тестовый взнос',referral:'Реферальное начисление',radar:'Пеленг',takeoff:'Аирдроп · Взлёт',crash:'Аирдроп · Груз потерян',delivery:'Аирдроп · Доставлено',buy:'Покупка',sell:'Продажа',win:'Успех',loss:'Неудача',daily:'Бонус',prize:'Розыгрыш',balance:'Баланс',code:'Промокод',grant:'Выдача',edit:'Каталог',settings:'Настройки'}
function events(list,all=false){
 return `<div class="log">${list.map(e=>{
 const d=e.details,x=item(d.item)
 return `<div class="entry"><div>${x?image(x.id):icon('wallet')}</div><div><b class="${e.kind}">${labels[e.kind]}</b> ${esc(x?.name||d.code||'')}<small>${all?esc(e.name)+' · ':''}${new Date(e.ts).toLocaleString('ru-RU')}${d.odds?' · '+pct(d.odds)+' · '+d.stake+' → '+d.price+' · Выпало '+pct(d.roll):''}</small>${e.kind==='radar'?'<small>Сектор '+(d.proof.ticket+1)+' · '+(isOrbit(d.centers)?'Орбита':'Антенн '+d.hits)+' · '+num(d.stake)+' → '+num(d.payout)+'</small>':''}${d.cashback?'<small>Кешбэк +'+num(d.cashback)+'</small>':''}${d.proof?welcomeReceipt(d):""}${d.proof?receipt(d,e.owner):d.stop?proof(d):d.commitment?'<details><summary>Хеш рейса</summary><code>'+d.commitment+'</code></details>':''}</div><b>${e.amount?cost(e.amount):''}</b></div>`
 }).join('')||'<p>Здесь появятся ваши апгрейды, покупки и награды.</p>'}</div>`
}
function countdown(end){
 const sec=Math.max(0,Math.ceil((end-Date.now()-clockDiff)/1000))
 return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function inviteLink(){
 return '<a class="inviteLink" href="/referrals">'+icon('crew')+'Пригласить друзей <b>до '+S.rules.refPolicy.sharePct+'%</b></a>'
}
function bonuses(){
 const when=S.player.claimed+86400000
 return `<div class="box"><h3>Ежедневный бонус ${cost(S.rules.daily)}</h3><p>Раз в 24 часа без ставки. ${S.rules.extraDaily&&S.rules.extraChance?'Дополнительно +'+num(S.rules.extraDaily)+' мон. с шансом '+S.rules.extraChance+'%.':''} Проверка доступна в истории.</p>${when>S.now?`<p>Через <time data-end="${when}">${countdown(when)}</time></p>`:btn('daily','Забрать бонус','primary')+btn('fair','Проверка розыгрыша №'+S.fair.nonce)}</div>
 <form data-form="code" class="box"><h3>Промокод</h3><div class="row"><input name="code" placeholder="Введите код" required maxlength="24"><button class="primary">Применить</button></div></form>`
}
function rewards(){
 $('main').innerHTML=`<section class="page"><h1>Награды</h1>${inviteLink()}<div class="duo">${bonuses()}</div><h2>Розыгрыши</h2>
 <div class="trio">${S.draws.map(d=>`<div class="box giveaway ${item(d.item).tone}"><h3>${d.title}</h3>${image(d.item)}<strong>${esc(item(d.item).name)}</strong>${cost(item(d.item).price)}<time data-end="${d.ends}">${countdown(d.ends)}</time>
 ${btn('join-'+d.period,d.joined?'Вы участвуете':'Участвовать','primary',d.joined?'disabled':'')}
 <small>Участников — ${d.total}${d.last?' · Победитель — '+esc(d.last):''}</small></div>`).join('')}</div>
 <p>Участие бесплатное. По окончании таймера сервер выбирает одного из локальных участников и добавляет приз в его инвентарь.</p></section>`
}
function admin(){
 const a=S.admin
 if(!a){$('main').innerHTML=`<section class="page"><form class="box login" data-form="login"><h2>Вход в админ-панель</h2><label>Пароль<input required name="password" type="password" autocomplete="current-password"></label><button class="primary">Войти</button><small>Пароль сохранён в data/admin.txt</small></form></section>`;return}
 
 const options=S.items.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')
 const pages=[
 settingsForm,
 ()=>'<input type="search" id="admin-search" placeholder="Поиск по названию или игре">'+S.items.map(x=>`<form data-form="item" class="edit box" data-id="${x.id}">${image(x.id,true)}<label>${x.game}<input name="name" value="${esc(x.name)}" required maxlength="90"></label><label>Цена<input name="price" type="number" min="1" max="1000000" required value="${x.price}"></label><label>Редкость<select name="rarity"><option value="">Авто · ${x.grade}</option>${S.tiers.map(t=>'<option '+(x.rarity===t?'selected':'')+'>'+t+'</option>').join('')}</select></label><label>В продаже<input type="checkbox" name="enabled" ${x.enabled?'checked':''}></label><button>Сохранить</button></form>`).join(''),
 ()=>a.players.map(u=>`<div class="box"><h3>#${u.id} ${esc(u.name)} ${cost(u.balance)} · Предметов ${u.count}</h3>
 <form class="row" data-form="balance" data-id="${u.id}"><select name="source" aria-label="Тип операции"><option value="balance">Корректировка / подарок</option><option value="topup">Тестовый взнос (+)</option></select><input type="number" name="delta" required placeholder="Сумма со знаком"><button>Изменить баланс</button></form>
 <form class="row" data-form="grant" data-id="${u.id}"><select name="item">${options}</select><button>Выдать скин</button></form></div>`).join(''),
 ()=>`<form class="box" data-form="promo"><label>Код<input required name="code" placeholder="AIR2026" pattern="[a-zA-Z0-9_\\-]{3,24}"></label><label>Сумма<input required name="amount" type="number" min="1"></label><label>Всего активаций<input required name="maxUses" type="number" min="1" max="100000" value="100"></label><button class="primary">Создать или обновить</button></form>${a.codes.map((p,i)=>`<div class="box row">${esc(p.code)} ${cost(p.amount)} · Активаций ${p.count} / ${p.maxUses}${btn('toggle-'+i,p.enabled?'Отключить':'Включить')}</div>`).join('')}`,
 ()=>events(a.events,true),calculator,scenarioForm,overview,activityForm,refAdmin,growthAdmin]
 if(tab===7&&!journalRows&&!journalRequest){showJournal(journalDays);return}
 $('main').innerHTML=`<section class="page"><div class="row"><h1>Админ-панель</h1>${btn('logout','Выйти')}</div>
 ${adminTabs(['Настройки','Каталог','Игроки','Промокоды','Журнал','За раунд','Монте-Карло','Сводка','Лента и онлайн','Рефералы','Привлечение'])}${pages[tab]()}</section>`;forecast();compute(S)
}
async function send(path,data={},message='Готово'){
 if(busy)return
 busy=true
 try{
  const drawsTicket=['takeoff','upgrade','radar','daily'].includes(path)
  if(drawsTicket){
   Object.assign(data,S.fair,{client})
  }
  const {state,result}=await request(path,data)
  if(drawsTicket){
   const key='air-proof-'+S.player.id+'-'
   localStorage[key+S.fair.nonce]=terms({proof:{...S.fair,client,mode:path==='takeoff'?'flight':path},stake:path==='upgrade'?base()+data.extra:data.stake,centers:data.centers,item:data.target,price:item(data.target)?.price,percent:S.rules.cashback,slot:nextSlot(),...S.rules})
   localStorage.removeItem(key+(S.fair.nonce-150))
  }
  if(drawsTicket&&!localStorage[clientKey])client=crypto.randomUUID()
  try{
   if(path==='radar')await scan(result,fast)
   if(path==='upgrade')await spin(result,fast,muted?null:audio)
   if(['advance','land'].includes(path)){
    const canvas=$('#sky')
    document.querySelectorAll('.deck button').forEach(x=>x.disabled=true)
    await sky(canvas,result.step,S.flight.step,result.stop?(result.lost?'crash':'delivery'):'',scenery(S.flight.commitment))
   }
  }catch(error){console.warn('Пропущена анимация',error)}
  dialog.close()
  adopt(state)
  if(path==='invite'){delete localStorage.pendingInvite;history.replaceState(null,'','/referrals')}
  if(path==='player-login'||path==='player-logout'){location.href='/account';return}
  if(path==='upgrade'){
   selected=result.win?[result.received]:[]
   extra=0;target=null;shop=false;filters[0]=fresh();filters[1]=fresh();pick()
   reveal(result)
  }else if(path==='daily'){
   modal('Ежедневный бонус',`<div class="outcome"><h2>${cost(result.payout)}</h2><p>${result.extra?'Выпала доплата +'+num(result.extra):'Начислена гарантированная сумма'}</p></div>${receipt(result)}${btn('close','Закрыть','primary')}`)
  }else if(path==='radar'){
   modal('Сектор '+(result.proof.ticket+1),`<div class="outcome"><h2>${isOrbit(result.centers)?['Промах','Возврат входа','','Приз'][result.hits]:result.hits?'Сигнал пойман':'Мимо'}</h2><p>${isOrbit(result.centers)?'Орбита · призовой сектор '+(result.centers[1]+1):'Антенн в секторе — '+result.hits}. Вход — ${num(result.stake)} мон.</p>Всего на баланс ${cost(addCoins(result.payout,result.rebate||0))}${welcomeReceipt(result)}${receipt(result)}${btn('close','Продолжить','primary')}</div>`)
  }else if(result?.stop){
   modal(result.lost?'Груз потерян':'Груз доставлен',`<div class="outcome"><h2>${cost(addCoins(result.payout,result.rebate||0))}</h2><p>Участок ${result.step} · Вход ${num(result.stake)} · Груз ${num(result.payout)} монет</p></div>${welcomeReceipt(result)}${proof(result)}${btn('close','Закрыть','primary')}`)
  }else if(path==='buy'){
   shop=false;filters[0]=fresh();selected=[result.received];extra=0;pick()
  }else if(message)toast(message)
  busy=false;render()
 }catch(e){
  if(e.status===409||e.status===403){dialog.close();adopt((await request()).state);render()}
  if(dialog.open)$('dialog [role=alert]').textContent=e.message
  else toast(e.message)
 }finally{busy=false;if($('.arena'))update()}
}
function change(){
 extra=0
 if(base()&&(target===null||!quote(base(),item(target).price,S.rules).valid))pick()
 board();grid(0);grid(1)
}
document.addEventListener('keydown',e=>{
 if(e.target.matches('.scope [role=button]')&&['Enter',' '].includes(e.key)){
  e.preventDefault()
  const key=e.target.dataset.a
  e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  document.querySelector('[data-a="'+key+'"]')?.focus()
 }
})
function showPick(){
 if(target!==null){
  const game=filters[1].game
  filters[1]={...fresh(),game:games[game]===item(target).game?game:0}
 }
 board();panel(1)
}
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-grow]')
 if(action?.dataset.grow&&!busy){growth.action(action.dataset.grow,S.rules,render);return}
 const button=e.target.closest('[data-a]')
 if(!button||busy)return
 const [a,v]=button.dataset.a.split('-'),n=Number(v)
 switch(a){
  case 'radarhelp':modal('Пеленг',radarHelp);break
  case 'orbit':case 'pattern':case 'antenna':case 'sector':tune(a,n);render();break
  case 'rules':flightRules();break
  case 'fair':roundInfo();break
  case 'newseed':$('dialog [name=client]').value=crypto.randomUUID();break
  case 'autoseed':delete localStorage[clientKey];client=crypto.randomUUID();dialog.close();break
  case 'checkround':checkRound(button);break
  case 'shuffle':shuffle(order);filters[0].sort=0;panel(0);break
  case 'random':
   if(!base()&&!extra){shuffle(order);filters[1].sort=0;panel(1);break}
   pick(2,false,true);showPick();break
  case 'verify':verifyFlight(button);break
  case 'preset':flightStake=n;$('[name=stake]').value=n;refreshCargo();break
  case 'advance':case 'land':if(S.flight)send(a,{flight:S.flight.flight,step:S.flight.step},'');break
  case 'close':dialog.close();break
  case 'sound':muted=!muted;localStorage.silent=muted?'1':'0';head();break
  case 'copyinvite':{
    const box=$('#crewUrl')
    const select=()=>{box.select();toast('Скопируйте выделенную ссылку')}
    if(navigator.clipboard?.writeText)navigator.clipboard.writeText(box.value).then(()=>toast('Ссылка скопирована')).catch(select)
    else select()
    break
  }
  case 'crewcase':updateCrewExample(n,cost,num,S.rules.refPolicy);break
  case 'refreshref':send('state',{},'Расчёт обновлён');break
  case 'commission':send('commission',{},'Монеты зачислены');break
  case 'editplayer':modal('Изменить профиль',playerEditor(S,{esc,image}));break
  case 'shelf':profileTab=n;render();break
  case 'piece':{
    const piece=S.inventory.find(x=>x.id===n)
    if(!piece)break
    const x=item(piece.item)
    modal('Мой предмет',`<div class="outcome${gradeClass(x)}">${image(x.id)}${tier(x)}<h3>${esc(x.name)}</h3>${cost(piece.price)}
    ${btn('pin-'+n,S.player.pin===n?'Убрать с витрины':'На витрину','primary')}${btn('offer-'+n,'Продать за '+num(piece.price)+' мон.')}</div>`)
    break
  }
  case 'offer':{
   const piece=S.inventory.find(x=>x.id===n)
   if(piece)modal('Продать предмет?',`<p>${esc(item(piece.item).name)} · ${num(piece.price)} мон.</p>${btn('sell-'+n,'Продать','primary')}${btn('close','Отмена')}`)
   break
  }
  case 'pin':send('pin',{id:S.player.pin===n?null:n},'Витрина обновлена');break
  case 'connect':if(S.auth?.available[v]&&!S.auth.linked.includes(v)){
    modal((S.auth.signedIn?'Привязать ':'Войти через ')+providers[v],`<p>${S.auth.signedIn?'После привязки через этот аккаунт можно будет открыть профиль '+esc(S.player.name)+'. Убедитесь, что выбран ваш аккаунт.':'Если ранее вы уже входили этим способом, откроется ваш прежний профиль. Балансы и предметы разных профилей не суммируются.'}</p>${btn('authorize-'+v,providerMark(v)+'Продолжить','primary')}${btn('close','Отмена')}`)
   }break
  case 'authorize':if(S.auth?.available[v])beginLogin(v);break
  case 'fund':modal('Демобаланс',bonuses()+'<p>Монеты доступны только в локальной версии. Пополнить баланс также можно через админ-панель.</p>');break
  case 'help':modal('Как играть?',`<p>Выберите до шести предметов в инвентаре и более дорогую цель. Чтобы использовать только баланс, уберите выбранные скины крестиком и нажмите на сумму рядом с ползунком. Можно купить предметы за демомонеты или добавить монеты ползунком.</p><p>Шанс равен сумме входа, делённой на цену цели и умноженной на ${S.rules.rate}%. Максимум — ${S.rules.cap}%. Кнопки цены подбирают ближайший предмет по множителю, кнопки шанса — по вероятности. Например, 2x при входе 100 означает цель за 200. Проверьте фактический шанс на шкале. При проигрыше вернётся ${S.rules.cashback}% входа. Ранг AIR определяется стартовой ценой, источник редкости указан в подсказке.</p><p>Оранжевый сектор означает выигрыш. Если случайное число от 0 до 100 (не включая 100) меньше шанса, вы получите цель. Входные предметы и добавленные монеты списываются в любом случае.</p><p>В режиме «Быстро» сокращается анимация. Все цены условные.</p>`);break
  case 'fast':fast=!fast;localStorage.quick=fast?'1':'0';board();break
  case 'manage':
   modal('Мои предметы',S.inventory.map(i=>`<div class="row sale">${image(i.item)}<span>${esc(item(i.item).name)}</span>${btn('sell-'+i.id,'Продать '+cost(i.price))}</div>`).join('')||'<p>Инвентарь пуст</p>');break
  case 'sell':send('sell',{id:n},'Предмет продан');break
  case 'playerout':send('player-logout',{},'Вы вышли из аккаунта');break
  case 'amount':{
   const max=limit()
   modal('Сумма с баланса',`<form data-form="amount"><label>От 0 до ${num(max)} монет<input type="number" name="value" min="0" max="${max}" value="${extra}" required></label><button class="primary">Применить</button></form>`);break
  }
  case 'clear':selected=[];extra=0;board();grid(0);grid(1);break
  case 'untarget':target=null;board();grid(1);break
  case 'choose':case 'aim':$(a==='choose'?'#left':'#right').scrollIntoView({behavior:'smooth'});break
  case 'inventory':case 'shop':shop=a==='shop';filters[0]=fresh();panel(0);break
  case 'select':
   if(selected.includes(n))selected=selected.filter(x=>x!==n)
   else if(selected.length>=6)return toast('Максимум 6 предметов')
   else selected.push(n)
   change();break
  case 'target':target=n;board();grid(1);$('#grid1').scrollTop=0;if(matchMedia('(max-width:820px)').matches)$('.arena').scrollIntoView();break
  case 'multi':case 'chance':pick(n,a==='chance');showPick();break
  case 'sort':filters[n].sort=(filters[n].sort+1)%3;panel(n);break
  case 'price':modal('Цена',`<form data-form="price" data-id="${n}"><div class="row"><label>От<input name="min" type="number" min="0" value="${filters[n].min}"></label><label>До<input name="max" type="number" min="0" value="${filters[n].max}"></label></div><button class="primary">Применить</button></form>${btn('reset-'+n,'Сбросить фильтры')}`);break
  case 'reset':filters[n]=fresh();panel(n);dialog.close();break
  case 'buy':modal('Покупка',`<div class="outcome">${image(n)}<h3>${esc(item(n).name)}</h3>${cost(item(n).price)}<p>На балансе ${num(S.player.balance)} монет</p>${S.player.balance>=item(n).price?btn('purchase-'+n,'Купить и выбрать','primary'):btn('fund','Пополнить баланс')}</div>`);break
  case 'purchase':send('buy',{item:n,last:S.events[0]?.id||0});break
  case 'roll':
   if(!muted&&window.AudioContext){try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}}
   send('upgrade',{ids:selected,target,extra,last:S.events[0]?.id||0,odds:quote(base()+extra,item(target).price,S.rules).odds});break
  case 'daily':send('daily',{},'Бонус начислен');break
  case 'join':send('join',{period:n,ends:S.draws[n].ends},'Вы участвуете');break
  case 'refreset':{
   const form=$('[data-form=refpolicy]')
   for(const [key,value] of Object.entries(refDefaults))form.elements.namedItem(key).value=value
   showFund(form);break
  }
  case 'period':showJournal(n);break
  case 'tab':tab=n;if(tab===(S.portable?1:7))showJournal(journalDays);else render();break
  case 'sheet':{
   const data=lastModel?.rev===S.rules.rev?lastModel.data:savedForecast(S.rules,scenario)
   if(data)statementFile(data,scenario)
   break
  }
  case 'stablecase':case 'basecase':case 'exitcase':case 'maxcase':case 'orbitcase':case 'guestcase':
   openParameters=!['exitcase','stablecase'].includes(a)
   scenario=a==='stablecase'?{...forecastSample.scenario,retention:100}:a==='exitcase'?{...forecastSample.scenario}:a==='orbitcase'?{...baseline,orbitPct:100,months:1,runs:2000}:a==='maxcase'?{...baseline,full:1}:a==='guestcase'?{...baseline,gift:2500+S.starterValue,deposit:0,limit:0}:{...baseline}
   lastModel=null;render();break
  case 'toggle':{const p=S.admin.codes[n];send('admin/code',{...p,enabled:!p.enabled});break}
  case 'logout':send('logout');break
 }
})
document.addEventListener('input',e=>{
 const x=e.target
 if(busy)return
 if(growth.input(S.rules,x))return
 if(x.closest('[data-form=refpolicy]')){showFund(x.closest('form'));return}
 if(x.name==='chartRange')return
 if(x.closest('[data-form=simulation]')){lastModel=null;$('[data-a=sheet]').disabled=true;$('.bookNote').textContent='Параметры изменены. Пересчитайте прогноз.';$('#monthReport').textContent='Запустите расчёт для новых значений';return}
 if(x.closest('[data-form=settings]'))forecast()
 if(x.id.startsWith('sim'))compute(S)
 if(['crewLoss','crewOut','crewAssets','crewPaid','crewProfit','crewUsed','crewOthers','crewDays'].includes(x.id)){
  updateCrewExample(null,cost,num,S.rules.refPolicy)
  return
 }
 if(x.name==='signal'){radarState.stake=+x.value;updatePay(S,cost)}
 if(x.id==='admin-search'){
  document.querySelectorAll('.edit').forEach(el=>{el.hidden=!(el.querySelector('[name=name]').value+' '+el.querySelector('label').textContent).toLowerCase().includes(x.value.toLowerCase())})
 }
 if(x.name==='stake'){flightStake=+x.value;refreshCargo()}
 if(x.id==='extra'){extra=Number(x.value);update()}
 if(x.dataset.k!==undefined){filters[x.dataset.k].q=x.value;grid(+x.dataset.k)}
 if(x.dataset.game!==undefined){filters[x.dataset.game].game=+x.value;grid(+x.dataset.game)}
})
document.addEventListener('change',e=>{
 if(e.target.id==='adminHome'){
  localStorage.setItem(S.portable?'air-demo-home':'air-server-home',e.target.value)
  toast('Стартовая вкладка сохранена');return
 }
 if(e.target.id==='shelfGame'){profileGame=+e.target.value;render();$('#shelfGame')?.focus();return}
 if(e.target.id==='extra'&&!busy)grid(1)
 if(e.target.name==='cap'&&e.target.validity.valid){
  const field=$('[name=chances]'),cap=+e.target.value
  const values=field.value.trim().split(/\s+/).map(Number)
  if(values.some(v=>v>cap))field.value=[...new Set(values.map(v=>Math.min(cap,v)))].join(' ')
 }
})
document.addEventListener('reset',e=>{
 if(e.target.dataset.form==='refpolicy')setTimeout(()=>{if(e.target.isConnected)showFund(e.target)},0)
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 const form=e.target,id=Number(form.dataset.id),type=form.dataset.form
 const b=Object.fromEntries(new FormData(form))
 switch(type){
 case 'radar':send('radar',{stake:+b.signal,centers:[...radarState.centers],last:S.events[0]?.id||0},'');return
 case 'takeoff':flightStake=+b.stake;send('takeoff',{stake:+b.stake,last:S.events[0]?.id||0},'');return
 case 'amount':extra=+b.value;dialog.close();board();grid(1);return
 case 'price':
  if(b.max&&+b.min>+b.max){$('dialog [role=alert]').textContent='Проверьте диапазон';return}
  Object.assign(filters[id],b);dialog.close();panel(id);return
 case 'seed':
  if(!/^[\p{L}\p{N}_.-]{1,64}$/u.test(b.client)){$('dialog [role=alert]').textContent='До 64 букв, цифр, точек, дефисов или подчёркиваний';return}
  localStorage[clientKey]=client=b.client;dialog.close();return
 case 'invite':send('invite',{code:b.code.trim().toUpperCase()},'Приглашение принято');return
 case 'profile':send('profile',{name:b.name,avatar:+b.avatar,showName:!!b.showName},'Профиль обновлён');return
 case 'growth':growth.calculate(S.rules,form);return
 case 'simulation':simulateMonth(form,b);return
 case 'refpolicy':send('admin/referrals',Object.fromEntries(Object.entries(b).map(([k,v])=>[k,Number(v)])),'Правила сохранены');return
 case 'activity':send('admin/activity',{online:!!b.online,feed:!!b.feed,realOnly:!!b.realOnly,min:+b.min,max:+b.max,seconds:+b.seconds},'Настройки ленты сохранены');return
 case 'settings':{
  const nums=v=>v.trim().split(/\s+/).map(x=>Number(x.replace(',','.')))
  send('admin/settings',{radar:+b.radar,cap:+b.cap,rate:+b.rate,daily:+b.daily,extraDaily:+b.extraDaily,extraChance:+b.extraChance,cashback:+b.cashback,chances:nums(b.chances),multipliers:nums(b.multipliers),rates:[0,...Array.from({length:7},(_,i)=>Math.round(100*b['r'+i]))],weights:[0,1,2,3].map(i=>+b['w'+i])},'Настройки сохранены');return
 }
 case 'item':send('admin/item',{item:id,price:+b.price,enabled:!!b.enabled,name:b.name,rarity:b.rarity});return
 case 'grant':send('admin/grant',{item:+b.item,owner:id,last:S.admin.players.find(x=>x.id===id).last});return
 case 'balance':send('admin/balance',{owner:id,source:b.source,delta:+b.delta,last:S.admin.players.find(x=>x.id===id).last});return
 case 'promo':send('admin/code',{amount:+b.amount,maxUses:+b.maxUses,enabled:true,code:b.code.toUpperCase()});return
 default:send(type,b)
 }
})
async function beginLogin(provider){
 if(busy||S.portable)return
 busy=true
 try{
  const {redirect}=await request('auth-start',{player:S.player.id,provider,intent:S.auth.signedIn?'link':'login'})
  location.assign(redirect)
 }catch(e){busy=false;dialog.close();toast(e.message)}
}
async function init(){
 try{
  adopt((await request()).state)
  if(!S.portable&&inviteCode())localStorage.pendingInvite=inviteCode()
  if(!S.portable&&localStorage.pendingInvite&&S.auth.signedIn&&route()==='/account'&&S.referral.eligible&&/auth=(login|linked)/.test(location.search)){
   location.replace('/referrals');return
  }
  const first=nextSlot()?S.inventory.find(x=>x.price<=100):S.inventory[0]
  selected=first?[first.id]:[]
  if(nextSlot())pick(Math.min(75,S.rules.cap),true)
  else pick()
  
  render()
  if(!S.portable&&route()==='/account'&&location.search){
   const code=new URLSearchParams(location.search).get('auth')
   const messages={login:'Вход выполнен',linked:'Аккаунт подключён',occupied:'Аккаунт уже связан с другим профилем',failed:'Вход отменён или не подтверждён. Попробуйте ещё раз.'}
   if(Object.hasOwn(messages,code)&&(!['login','linked'].includes(code)||S.auth?.linked.length))toast(messages[code])
   history.replaceState(null,'','/account')
  }
 }catch(e){$('main').textContent='Нет связи с локальным сервером. Обновите страницу.';console.error(e)}
}
setInterval(()=>{
 if(busy)return
 if(S&&!document.hidden){renderStream();refreshStream()}
 for(const t of document.querySelectorAll('time[data-end]')){
  t.textContent=countdown(+t.dataset.end)
  if(t.textContent==='00:00:00'){send('state',{},'');break}
 }
},1000)
window.addEventListener('pageshow',e=>{if(e.persisted){busy=false;dialog.close();send('state',{},'')}})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!busy&&S&&!dialog.open&&['/','/airdrop','/radar'].includes(route())&&!document.activeElement?.matches('input,select'))send('state',{},'')
})
init()

const routeSteps=['Взлёт','Набор высоты','Плато','Перевал','Граница зоны','Гроза','Турбулентность','Сброс груза']
let flightStake=100
function flightRules(){
 const {rates,weights}=S.flight||S.rules
 modal('Правила рейса',`<p>Первые четыре участка безопасны. Дальше можно забрать груз или продолжить. Множитель показывает всю выплату с учётом входа. ${S.flight&&(S.flight.version??1)===1?'Для этого старого рейса сумма округляется вниз.':'Выплаты сохраняют дробную часть.'}</p>
 <p>Перед рейсом сервер фиксирует секрет. Из него и вашего значения вычисляется один из четырёх исходов. Веса исходов по порядку — ${weights.join(' / ')}. При последнем исходе доставка автоматическая после седьмого участка.</p>
 ${[4,5,6].map(i=>'<div class="row"><b>Участок '+(i+1)+' · '+mult(rates[i+1]/100)+'</b><span>Риск '+num(risk(i,weights))+'%</span></div>').join('')}
 <p>Риск указан для перехода с предыдущего участка. Условия сохраняются до завершения рейса. Проверить расчёт можно в истории.</p>`)
}
function refreshCargo(){
 const {rates}=S.rules
 const amt=Number.isInteger(flightStake)&&flightStake>=10&&flightStake<=10000?flightStake:0
 for(const el of document.querySelectorAll('[data-cargo]'))el.textContent=amt?num(cargo(amt,+el.dataset.cargo,rates)):'—'
 $('#maxCargo').innerHTML=amt?cost(cargo(amt,7,rates)):'—'
 for(const el of document.querySelectorAll('.presets button'))el.classList.toggle('chosen',el.dataset.a==='preset-'+amt)
}
function hangar(){
 const f=S.flight,step=f?.step||0,amount=f?.stake||flightStake
 const {weights,rates}=f||S.rules
 const version=f?(f.version??1):2
 const danger=risk(step,weights)
 const recent=S.events.filter(e=>['delivery','crash'].includes(e.kind))
 const serial=f?.nonce||S.fair.nonce
 const variant=scenery(f?.commitment||S.fair.commitment)
 const titles=['Северный перевал','Медная долина','Полярный хребет']
 $('main').innerHTML=`<section class="flight">
 <div class="row flightTitle"><h1>Аирдроп</h1>${!f?btn('fair',icon('shield',16)+' Раунд №'+serial):''}${btn('rules',icon('help',16)+'Правила рейса')}</div>
 <div class="horizon">
 <canvas id="sky" aria-label="Грузовой самолёт над горным хребтом"></canvas>
 <div class="flightHUD"><span>AG-${String(serial).padStart(3,'0')} &nbsp; / &nbsp; ${titles[variant%3]}</span><strong>${f?routeSteps[step]:'Готов к вылету'}</strong></div>
 <div class="beacon ${danger?'hazard':''}">${f?'Участок '+(step+1)+' / 7':'7 участков'}<b>${danger?'Риск '+num(danger)+'%':f?'Без риска':'До '+mult(rates[7]/100)}</b></div>
 </div>
 <div class="ticker">${rates.slice(1).map((r,i)=>`<div class="${step>=i+1?'past':''} ${step===i?'next':''}"><span>${step>i?'✓ ':''}0${i+1}</span><strong>${mult(r/100)}</strong><small>${coin}<span data-cargo="${i+1}">${num(cargo(amount,i+1,rates,version))}</span></small></div>`).join('')}</div>
 <div class="deck">
 ${f?`<div><small>Вход</small>${cost(amount)}</div><div><small>Груз сейчас</small>${cost(cargo(amount,step,rates,version))}</div>
 <div><small>Следующий участок</small>${cost(cargo(amount,step+1,rates,version))}</div>
 ${btn('land','Забрать груз','collect',!step?'disabled':'')}
 ${btn('advance','Лететь дальше '+icon('plane'),'primary')}`:
 `<form data-form="takeoff"><label>Вход в рейс<input name="stake" inputmode="numeric" type="number" min="10" max="10000" required value="${amount}"></label>
 <div class="presets">${[100,500,1000,5000].map(n=>`<button type="button" data-a="preset-${n}">${num(n)}</button>`).join('')}</div>
 <div><small>Выплата за 7 участков</small><span id="maxCargo"></span></div>
 <button class="primary">Начать рейс ${icon('plane')}</button></form>`}
 </div>
 <div class="flightNote"><b class="${danger?'risk':''}">${danger?'Риск потери '+num(danger)+'%':'Первые 4 участка без риска'}</b>
 <span>${f?'Заберите груз до отказа. После седьмого участка выплата автоматическая.':'Под множителем указана выплата без стартовой защиты. Возврат за потерю начисляется отдельно.'}</span></div>
 ${f?`<details><summary>Хеш рейса до старта</summary><code>${f.commitment}</code></details>`:''}
 ${recent.length?'<h2>Последние рейсы</h2>'+events(recent.slice(0,6)):''}
 </section>`
 if(!f)refreshCargo()
 sky($('#sky'),step,step,'',variant)
}


function proof(d){
 if(d.proof)return receipt(d)
 return `<details class="proof"><summary>Проверить рейс</summary><p>Отказ на участке ${d.stop}. Сверьте хеш с записью о взлёте.</p>
 <code>${d.commitment}</code><p>Строка для SHA-256</p><code>${proofText(d.flight,d.stake,d.stop,d.salt)}</code>
 ${btn('verify','Сверить SHA-256')}</details>`
}
async function verifyFlight(button){
 const [saved,src]=button.closest('details').querySelectorAll('code')
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src.textContent))
 const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
 button.textContent=hex===saved.textContent?'Хеш совпадает':'Хеш не совпадает'
}
function reveal(r){
 modal(r.win?'Апгрейд удался':'Неудача',`<div class="outcome gradeResult ${r.win?'won':'failed'}">
 <div class="wonItem">${image(r.item)}</div>
 <h3>${esc(item(r.item).name)}</h3>
 <p>${r.win?'Предмет добавлен в инвентарь.':'Кешбэк +'+num(r.cashback)+' мон. · '+r.percent+'% входа'}</p>
 <div class="receipt"><span>Стоимость входа${cost(r.stake)}</span><span>Шанс<b>${pct(r.odds)}</b></span><span>Выпало<b>${pct(r.roll)}</b></span></div>
 ${welcomeReceipt(r)}${receipt(r)}${btn('close','Продолжить','primary')}</div>`)
}

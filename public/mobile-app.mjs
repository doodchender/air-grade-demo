const asset=file=>new URL('./assets/'+file,document.querySelector('script[type=module]').src).href;
'use strict';
// Whole coin stakes. Store the balance in 1/300 units so both /100 and /75 are exact.
const units=coins=>Math.round(coins*300)
const coins=n=>n/300
const addCoins=(amount,delta)=>coins(units(amount)+units(delta))
function quote(stake,price,rules) {
 const {rate,cap}=rules
 const maxStake=price>1?Math.min(price-1,Math.ceil(price*cap/rate)):0
 const valid=Number.isSafeInteger(stake)&&Number.isSafeInteger(price)&&price<=1000000&&stake>0&&stake<=maxStake
 const size=price*100
 const threshold=valid?Math.min(stake*rate,price*cap):0
 // odds in basis points for the dial only. Compare the ticket against the integer threshold.
 return {maxStake,valid,size,threshold,odds:valid?threshold*100/price:0}
}
function upgradeResult(proof,stake,price,s){
 const {odds,size,threshold,valid}=quote(stake,price,s)
 if(!valid||proof.ticket<0||proof.ticket>=size)throw Error('Недопустимый расчёт')
 const win=proof.ticket<threshold
 return {version:2,proof,stake,price,odds,threshold,size,roll:proof.ticket*10000/size,win,cap:s.cap,rate:s.rate,percent:s.cashback,cashback:win?0:refund(stake,s.cashback)}
}

// An eighth checkpoint is a scheduled return after passing all seven.
const rates = [0,25,50,75,95,122,180,355]
const weights=[1,1,1,1]
const cargo=(stake,step,table=rates,version=2)=>version===1?Math.floor(stake*table[step]/100):stake*table[step]/100
const sum=arr=>arr.reduce((a,b)=>a+b,0)
const risk=(step,w=weights)=>step<4?0:100*w[step-4]/sum(w.slice(step-4))
function failure(ticket,w){
 for(let i=0;i<w.length;i++) if((ticket-=w[i])<0)return i+5
 throw Error('Неверный номер')
}
const message=(mode,client,nonce,counter)=>JSON.stringify(['air-v1',mode,client,nonce,counter])
function sample(bytes,size){
 if(!Number.isSafeInteger(size)||size<=0||size>4294967296)throw Error('Недопустимый диапазон')
 const limit=Math.floor(4294967296/size)*size
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 for(let i=0;i<bytes.length;i+=4){
  const n=view.getUint32(i)
  if(n<limit)return n%size
 }
 return null
}
const refund=(stake,percent)=>stake*percent/100
const proofText = (id,stake,stop,salt)=>[id,stake,stop,salt].join('|')
function dailyPrize(proof,{daily,extraDaily,extraChance}){
 const extra=proof.ticket<extraChance?extraDaily:0
 return {version:2,proof,daily,extraDaily,extraChance,extra,payout:daily+extra}
}
// One shared sequence per demo profile. Never pay more than the uncovered loss.
function welcomeUnits(slot,bet,pay){
 const loss=Math.max(0,bet-pay)
 if(slot===1)return Math.min(30000,loss)
 if(slot===2||slot===3)return Math.min(15000,Math.floor(loss/2))
 return 0
}
function withWelcome(d,slot){
 const paid=d.win===undefined?d.payout:d.win?d.price:d.cashback
 const rebate=coins(welcomeUnits(slot,units(d.stake),units(paid)))
 return {...d,slot,rebate}
}


const joinDelay=86400000
const initialCoins=2500
// All sums are integer 1/300 coin units until the final whole-coin award.
function partnerShare(netUnits,alreadyPaid=0){
 if(!Number.isSafeInteger(netUnits)||!Number.isSafeInteger(alreadyPaid)||alreadyPaid<0)throw Error('Проверьте сумму')
 return Math.max(0,Math.floor(netUnits/units(2))-alreadyPaid)
}
// Recompute from lifetime totals. A correction is a comparison with past payments,
// not a new debit to post each time the profile is read.
function partnerPosition(netUnits,paid,closed){
 const share=partnerShare(netUnits)
 const difference=share-paid
 if(!Number.isSafeInteger(paid)||paid<0)throw Error('Проверьте начисления')
 return {loss:coins(Math.max(0,netUnits)),share,
  correction:Math.max(0,-difference),held:closed?0:Math.max(0,difference),
  payment:closed?Math.max(0,difference):0}
}
function publicRound({kind,ts,details:d},name){
 if(!['win','loss','crash','delivery','radar'].includes(kind))return null
 const upgrade=kind==='win'||kind==='loss'
 const payout=upgrade?(kind==='win'?d.price:d.cashback):d.payout
 const mode=upgrade?'Апгрейд':kind==='radar'?(d.centers?.[0]==='orbit'?'Орбита':'Пеленг'):'Аирдроп'
 return {name,ts,mode,stake:d.stake,pay:coins(units(payout)+units(d.rebate||0)),...(upgrade?{item:d.item}:{})}
}
function localRounds(events){
 return events.map(e=>publicRound(e,'Вы')).filter(Boolean).slice(0,10)
}
function mixRounds(live,synthetic){
 const combined=[]
 for(let i=0;i<Math.max(live.length,synthetic.length);i++){
  if(live[i])combined.push(live[i])
  if(synthetic[i])combined.push({...synthetic[i],demo:true})
 }
 return combined
}



const refDefaults={periodDays:180,holdDays:30,budgetPct:25,sharePct:50,delayHours:24,minRounds:10,dailyLimit:10,expenses:0}
const refFields=[
 ['periodDays','Расчётный период, дней',1,730],
 ['holdDays','Холд, дней',1,365],['budgetPct','Лимит от чистой прибыли, %',0,100],
 ['sharePct','Доля от потери, %',0,100],['delayHours','Задержка статистики, ч',1,168],
 ['minRounds','Минимум раундов',1,10000],['dailyLimit','Начислений за 24 ч',1,1000],
 ['expenses','Расходы за период, мон.',0,1000000000]
]
function validateRefPolicy(b,check){
 return Object.fromEntries(refFields.map(([key,label,min,max])=>{
  check(Number.isSafeInteger(b[key])&&b[key]>=min&&b[key]<=max,label+' · от '+min+' до '+max)
  return [key,b[key]]
 }))
}
function refPortion(valueUnits,pct){
 return Number(BigInt(Math.max(0,valueUnits))*BigInt(pct)/30000n)
}
// All competing awards are priced together. Equal fractional parts use stable guest IDs.
function refSplit(requests,budget){
 const total=requests.reduce((sum,r)=>sum+BigInt(r.request),0n)
 const limit=BigInt(Math.max(0,budget))
 if(total<=limit)return requests.map(r=>({...r,amount:r.request}))
 let left=Number(limit)
 const ranked=requests.map(r=>{
  const product=BigInt(r.request)*limit,amount=Number(product/total)
  left-=amount
  return {r,amount,rem:product%total}
 }).sort((a,b)=>a.rem===b.rem?a.r.guest-b.r.guest:a.rem>b.rem?1:-1)
 return ranked.map(({r,amount},i)=>({...r,amount:amount+Number(i<left)}))
}
// F <= p/100 * (P-F), therefore F <= P*p/(100+p). Round down once.
function refCap(profitUnits,pct){
 return Number(BigInt(Math.max(0,profitUnits))*BigInt(pct)/(300n*BigInt(100+pct)))
}
function refPlan(p,profitUnits,committed,entries){
 const cap=refCap(profitUnits,p.budgetPct)
 const budget=Math.max(0,cap-committed)
 const requests=entries.filter(e=>e.rounds>=p.minRounds&&e.hours>=Math.max(p.delayHours,24*p.holdDays))
  .map(e=>({...e,request:refPortion(e.loss,p.sharePct)-refPortion(e.base,p.sharePct)}))
  .filter(e=>e.request>0)
 const awards=refSplit(requests,budget)
 const allocated=awards.reduce((sum,e)=>sum+e.amount,0)
 return {cap,budget,allocated,awards,remaining:budget-allocated}
}
// An illustrative cohort. Never writes awards or changes a browser wallet.
function refSample(p,now,admin){
 const guests=Array.from({length:100},(_,i)=>({guest:i+1,loss:units(2000),base:0,
  hours:24*(i<60?20+i:1+(i*5)%13),rounds:10+i%15}))
 const profit=90000-p.expenses
 const plan=refPlan(p,units(profit),0,guests.slice(0,60).map(g=>({...g,hours:Infinity})))
 const visible=guests.filter(g=>g.hours+12>=p.delayHours&& (admin||g.guest%4===0))
 const visibleIds=new Set(visible.map(g=>g.guest))
 const all=plan.awards.filter(g=>visibleIds.has(g.guest)&&g.amount)
 const own=all.filter(g=>guests[g.guest-1].hours>=Math.max(p.delayHours,24*p.holdDays))
 const until=now-p.delayHours*3600000
 const trend=Array(7).fill(0)
 for(const g of visible){
  const age=Math.floor((g.hours+12-p.delayHours)/24)
  if(age<7)trend[6-age]++
 }
 const recent=visible.filter(g=>g.hours>=p.delayHours&&g.hours<p.delayHours+168)
 return {pendingAmount:all.reduce((n,g)=>n+g.amount,0)-own.reduce((n,g)=>n+g.amount,0),until,trend,invited:visible.length,active:recent.length,rounds:recent.reduce((n,g)=>n+g.rounds,0),
  earned:0,available:own.slice(0,p.dailyLimit).reduce((n,g)=>n+g.amount,0),
  reserved:own.reduce((n,g)=>n+g.amount,0),paid:0,confirmed:own.length,
  ...(admin?{profit,cap:plan.cap,remaining:plan.remaining,committed:plan.allocated}:{} )}
}





function dropScene(){
 const ropes=[56,111,179,248,316,384].map((x,i)=>'<path d="M'+x+' 128 L'+(i<3?175:270)+' 270"/>').join('')
 const fabric=['#f26c35','#ffd9ab','#f47d3b','#fff1d2','#fa8b44','#b34128']
 return `<svg class="dropScene" aria-hidden="true" viewBox="0 0 450 430">
 <defs>
 <radialGradient id="sunlit"><stop stop-color="#ffe7ad" stop-opacity=".85"/><stop offset="1" stop-color="#ffb772" stop-opacity="0"/></radialGradient>
 <linearGradient id="wing" x2="0" y2="1"><stop stop-color="#fff5c3" stop-opacity=".55"/><stop offset=".48" stop-color="#ffeac5" stop-opacity="0"/><stop offset="1" stop-color="#65131b" stop-opacity=".52"/></linearGradient>
 <linearGradient id="boxLight" x2=".8" y2="1"><stop stop-color="#608798"/><stop offset="1" stop-color="#1b374a"/></linearGradient>
 <linearGradient id="boxTrim" x2="0" y2="1"><stop stop-color="#ffdc82"/><stop offset="1" stop-color="#e77624"/></linearGradient>
 </defs>
 <circle cx="235" cy="213" r="209" fill="url(#sunlit)"/>
 <g class="chute" transform="rotate(8 230 210)">
 <path d="M56 128Q206 56 384 128Q230 178 56 128" fill="#792c28"/>
 <g fill="none" stroke="#ffe2b7" stroke-width="1.8">${ropes}</g>
 ${fabric.map((color,i)=>{
  const left=[56,111,179,248,316,365][i],right=[111,179,248,316,365,384][i]
  const edge=[54,98,160,262,340,380,388],h=[136,128,124,125,129,133,139]
  const d='M220 8Q'+edge[i]+' 12 '+left+' '+h[i]+' Q'+(left+right)/2+' '+(h[i]-29)+' '+right+' '+h[i+1]+' Q'+edge[i+1]+' 12 220 8'
  return '<path d="'+d+'" fill="'+color+'"/><path d="'+d+'" fill="url(#wing)"/>'
 }).join('')}
 <g transform="translate(222 296) rotate(-17)">
 <path d="M-89-42L6-78 90-43-4-5Z" fill="#acc6c8"/>
 <path d="M-89-42L-4-5V85L-89 42Z" fill="url(#boxLight)"/>
 <path d="M-4-5L90-43V42L-4 85Z" fill="#172f41"/>
 <g fill="none" stroke-width="4" stroke-linejoin="round"><path d="M-77-20L-18 6V62L-77 33Z" stroke="#233d4d"/><path d="M10 5L76-21V32L10 62Z" stroke="#395768"/></g>
 <path d="M-69-33L26-70 40-64-54-27V60L-69 53ZM-37-19L58-56 72-50-22-12V76L-37 69Z" fill="url(#boxTrim)"/>
 <path d="M-92-47L-5-11 93-48V-33L-5 7-92-33Z" fill="#314e60"/>
 <path d="M-92-47L-5-11 93-48" stroke="#d7ece6" fill="none" stroke-width="4"/>
 <path d="M-92 35L-5 76 93 35V48L-5 90-92 48Z" fill="#2d495b"/>
 <g transform="translate(42 20) skewY(-22)"><circle r="23" fill="url(#boxTrim)" stroke="#ffde90" stroke-width="3"/><path d="M-15 12L0-16 15 12H7L0-2-7 12Z" fill="#793718"/></g>
 </g></g></svg>`
}
function inviteCode(){
 const raw=new URLSearchParams(location.search||'').get('ref')?.toUpperCase()
 return /^[A-F0-9]{16}$/.test(raw)?raw:''
}
const crewExamples=[
 ['1 · Потеря',5000,0,0,0,'Игрок внёс 5 000 и потерял всё. Награду ещё не забрали.'],
 ['2 · Взнос',8000,0,3000,2500,'Первую потерю учли. Игрок внёс ещё 3 000. Взнос и баланс выросли одинаково.'],
 ['3 · Выигрыш',8000,0,6000,2500,'Игрок увеличил 3 000 до 6 000. Выигрыш сократил общую потерю до 2 000.'],
 ['4 · Вывод',8000,6000,0,2500,'Игрок вывел все 6 000. Они перешли из остатка в выводы. Потеря осталась прежней.'],
 ['5 · Новая потеря',12000,6000,0,2500,'Игрок внёс ещё 4 000 и потерял их. За всё время потеря составила 6 000. Уже учтено 5 000. Новая база — 1 000.']
]
function crewEstimate(incoming,outgoing,assets,previous){
 if(![incoming,outgoing,assets,previous].every(n=>Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(units(n))))return null
 const net=units(incoming)-units(outgoing)-units(assets)
 if(!Number.isSafeInteger(net))return null
 return partnerPosition(net,previous,assets===0)
}
function refExample(p,values){
 const [incoming,outgoing,assets,base,profit,obligations,others,days]=values
 if(!values.every((n,i)=>Number.isSafeInteger(n)&&Math.abs(n)<=1000000000&&(i===4||n>=0)))return null
 const loss=Math.max(0,incoming-outgoing-assets)
 const share=Math.max(0,refPortion(units(loss),p.sharePct)-refPortion(units(base),p.sharePct))
 const budget=Math.max(0,refCap(units(profit),p.budgetPct)-obligations)
 const held=!!assets||days*24<Math.max(p.delayHours,p.holdDays*24)
 const payment=held?0:refSplit([{guest:1,request:share},{guest:2,request:others}],budget).find(e=>e.guest===1).amount
 return {loss,share,budget,payment,status:!share?'Нет прироста':assets?'Есть остаток':held?'Идёт холд':!budget?'Нет бюджета':payment<share?'Делим бюджет':'Подтверждено'}
}
const refInputs=[
 ['crewLoss','Все взносы',50000],['crewOut','Выведено',0],['crewAssets','Остаток с предметами',0],
 ['crewPaid','Уже учтённая потеря',0],['crewProfit','Прибыль всей группы',50000],['crewUsed','Уже распределено за период',0],
 ['crewOthers','Доли остальных',0],['crewDays','Дней без операций',30]
]
function updateCrewExample(index,cost,num,p){
 const fields=refInputs.map(([id])=>document.querySelector('#'+id))
 const preset=crewExamples[index]
 if(preset){
  const values=[...preset.slice(1,4),index?5000:0,50000,0,0,index===1?0:Math.max(p.holdDays,Math.ceil(p.delayHours/24))]
  fields.forEach((f,i)=>f.value=values[i])
 }
 document.querySelectorAll('.crewCases button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
 const result=refExample(p,fields.map(f=>f.valueAsNumber))
 const set=(id,v)=>{document.querySelector('#'+id).textContent=v}
 set('crewNote',preset?.[5]||'Укажите суммы за всё время и полные дни на момент расчёта.')
 for(const [id,k] of [['crewAmount','loss'],['crewShare','share'],['crewBudget','budget']])set(id,result?num(result[k]):'—')
 set('crewStatus',result?.status||'Проверьте поля')
 document.querySelector('#crewAward').innerHTML=result?cost(result.payment):'—'
}
function refMetrics(s,r,p,num,admin=false){
 const max=Math.max(1,...r.trend)
 const date=(t,long=false)=>new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',...(long?{hour:'2-digit',minute:'2-digit'}:{})})
 const numbers=admin?[['Приглашено',r.invited],['Активны за 7 дней',r.active],['Раундов за 7 дней',r.rounds],['Начислений',r.confirmed],['Выдано',r.earned],['В резерве',r.reserved]]:
 [['Приглашено',r.invited],['Активны за 7 дней',r.active],['Раундов за 7 дней',r.rounds],['Получено',r.earned],['В резерве',r.reserved],['Можно забрать',r.available]]
 return `<article class="refBoard"><div class="refHead"><h2>${admin?'Все приглашения':'Моя статистика'}</h2><strong>${s.portable?'Демо · пример':'Задержка '+p.delayHours+' ч'}</strong></div>
 <div class="refOverview"><dl>${numbers.map(([t,v])=>`<div><dt>${t}</dt><dd>${num(v)}</dd></div>`).join('')}</dl>
 <section><h3>Новые приглашения · 7 дней</h3><div class="refTrend">${r.trend.map((n,i)=>`<div><b>${n}</b><meter min="0" max="${max}" value="${n}" aria-label="Приглашений за сутки"></meter><small>${date(r.until-(6-i)*86400000)}</small></div>`).join('')}</div></section></div>
 <p>Приглашения и активность на ${date(r.until,true)} · задержка ${p.delayHours} ч. Суммы в монетах. В резерв входят все подтверждённые награды, которые ещё не забрали.</p>
 <p>На холде <b>${num(r.pendingAmount||0)}</b> мон. ${r.ends?'Закрытие периода '+date(r.ends,true)+'. ':''}${admin||s.portable?'':'Предварительно '+num(r.estimate||0)+' мон. Сумма может измениться до сверки.'}</p>
 ${!admin&&!s.portable?`<div class="refActions"><button data-a="refreshref">Обновить</button><button class="primary" data-a="commission" ${r.available?'':'disabled'}>Забрать ${num(r.available)}</button></div>`:''}
 ${admin?`<div class="refFund"><h3>${s.portable?'Пример закрытия · 100 игроков':'Оценка на '+date(r.closed,true)}</h3>
 <dl>${[['Прибыль до наград',r.profit],['Бюджет',r.cap],['Распределение',r.estimated??r.committed],['Свободно',r.remaining]].map(([t,v])=>`<div><dt>${t}</dt><dd>${num(v)}</dd></div>`).join('')}</dl>
 <progress max="${Math.max(1,r.cap)}" value="${Math.min(r.estimated??r.committed,r.cap)}" aria-label="Использовано бюджета"></progress>
 ${r.history?.length?`<h3>Закрытые периоды</h3><div class="reportWrap"><table class="report"><thead><tr><th>Дата UTC</th><th>До наград</th><th>Лимит</th><th>Награды</th><th>Осталось</th></tr></thead><tbody>${r.history.map(h=>`<tr><th>${new Date(h.ends*86400000).toISOString().slice(0,10)}</th><td>${num(h.profit/300)}</td><td>${num(h.cap)}</td><td>${num(h.allocated)}</td><td>${num(h.profit/300-h.allocated)}</td></tr>`).join('')}</tbody></table></div>`:''}
 ${r.pending?'<p>Показан предыдущий срез. Предварительные суммы обновятся на следующей сверке по UTC.</p>':''}
 ${s.portable?'<p>В примере 60 игроков потеряли по 2 000, остальные вместе выиграли 30 000. Из 90 000 вычитаем указанные ниже расходы. На странице «Друзья» видна часть этой группы. Демо не меняет кошелёк.</p>':''}</div>`:''}</article>`
}
function fundPreview(pct,expenses,gross,num){
 if(![pct,expenses,gross].every(Number.isSafeInteger)||pct<0||pct>100||expenses<0)return 'Проверьте значения'
 const cap=refCap(units(gross-expenses),pct)
 return 'Фонд до '+num(cap)+' мон. · площадке от '+num(gross-expenses-cap)+' мон.'
}
function referralAdmin(s,num){
 const p=s.rules.refPolicy
 const r=s.portable?refSample(p,s.now,true):s.admin.refReport
 return `<div class="refPanel">${refMetrics(s,r,p,num,true)}
 <form class="box tuning" data-form="refpolicy"><h2>Правила начислений</h2>
 <p>После закрытия периода делим фонд пропорционально долям. При лимите 25% от чистой прибыли фонд не превысит 20% суммы до наград. На отрицательном результате фонд равен нулю.</p>
 <div class="fields">${refFields.map(([key,label,min,max])=>`<label>${label}<input required type="number" inputmode="numeric" name="${key}" min="${min}" max="${max}" step="1" value="${p[key]}"></label>`).join('')}</div>
 <div class="fundPreview"><label>Результат до расходов, мон.<input type="number" step="1" min="-1000000000" max="1000000000" value="100000" id="fundExample"></label><output id="fundPreview">${fundPreview(p.budgetPct,p.expenses,100000,num)}</output></div>
 <p>Расходы задаются на один период и повторяются до изменения. Включите комиссии и прочие затраты. Лимит учитывает все профили с тестовым взносом, включая пришедших без кода. Изменения действуют с открытого периода и не затрагивают закрытые. До его завершения выдачи нет.</p>
 <p>${s.portable?'Сохранение пересчитает пример в этом браузере.':'Срок отсчитывается от начала текущего периода. Нельзя перенести закрытие в прошлое. Задержка и лимит выдачи меняются сразу.'}</p>
 <div class="row"><button class="primary">Сохранить правила</button><button type="button" data-a="refreset">Стандартные значения</button><button type="reset">Отменить правки</button></div></form></div>`
}
function referralView(s,{cost,esc,icon,num}){
 const demo=s.portable,p=s.rules.refPolicy
 const r=demo?refSample(p,s.now,false):s.referral||{}
 const model=refExample(p,refInputs.map(f=>f[2]))
 const code=demo?'NORTHFOX':r.code
 const base=location.protocol==='file:'?'https://doodchender.github.io/air-grade-demo/':(location.origin||'')+(demo?location.pathname||'/':'/')
 const link=demo?base+'?ref='+code+'#/referrals':code?base+'referrals?ref='+code:''
 const route=demo?'#/':'/'
 return `<section class="crewPage">
 <div class="crewHero">
 <div class="horizon"></div>${dropScene()}
 <div class="brief"><small>AIR GRADE &nbsp; / &nbsp; ЭКИПАЖ</small><h1>Пригласи друзей</h1>
 <p><b>До ${p.sharePct}%</b> от чистой потери друга. Холд — ${p.holdDays} дн. Сверка каждые ${p.periodDays} дн. Лимит — ${p.budgetPct}% чистой прибыли площадки.</p>
 ${code?`<div class="share"><input aria-label="Ссылка на приглашение" readonly value="${esc(link)}" id="crewUrl"><button class="primary" data-a="copyinvite">Копировать</button></div>`:`<a class="signCrew" href="/account${inviteCode()?'?ref='+inviteCode():''}">Войти и получить ссылку ↗</a>`}
 <small>${demo?'Демо-ссылка открывает пример. Привязка и начисления работают на сервере.':code?'Ваш код · '+code:'Сначала войдите через Steam, Telegram или Google.'}</small></div></div>
 ${code?refMetrics(s,r,p,num):''}
 ${!demo&&r.joined?'<p class="joined">Код приглашения уже принят.</p>':!demo&&r.code&&r.eligible?`<form data-form="invite" class="enterCode"><label>Вас пригласили?<input placeholder="Код друга" name="code" value="${esc(inviteCode()||localStorage.pendingInvite||'')}" required minlength="16" maxlength="16" autocomplete="off"></label><button>Принять приглашение</button></form>`:''}
 <div class="crewGrid"><article><h2>Как это работает</h2>
 <ol><li><b>Отправьте ссылку</b>Друг входит в новый профиль и подтверждает код до первой операции. У каждого игрока один пригласивший.</li>
 <li><b>Дождитесь проверки</b>Минимум раундов — ${p.minRounds}. На счёте должно остаться меньше одной монеты, без предметов и открытого рейса. Каждая операция до закрытия запускает холд заново.</li>
 <li><b>Заберите награду</b>Доля фиксируется при закрытии периода по UTC. Выдача возможна после холда в ${p.holdDays} дн. и задержки ${p.delayHours} ч от последней операции этого периода. За 24 часа можно забрать до ${p.dailyLimit} начислений.</li></ol>
 <aside class="crewInfo"><b>Как делится бюджет</b><p>До ${p.sharePct}% от новой чистой потери за всё время. Из взносов вычитаем выводы и остаток. Бонусы и подарки не увеличивают потерю.</p>
 <p>Фонд не превышает ${p.budgetPct}% прибыли площадки после расходов и самих наград. Делим его пропорционально долям. При убытке начислений за период нет.</p></aside>
 <aside class="crewInfo"><b>Если друг вернулся</b><p>До закрытия периода результат пересчитывается. Подтверждённое остаётся у вас. Следующая награда возможна только за потерю сверх уже учтённой, даже если бюджет уменьшил выплату.</p></aside></article>
 <article class="crewCalc"><h2>Пример расчёта</h2>
 <section class="crewCases" aria-label="Шаги примера">${crewExamples.map(([label],i)=>'<button data-a="crewcase-'+i+'" aria-pressed="false">'+label+'</button>').join('')}</section>
 <p id="crewNote" aria-live="polite">Измените суммы или выберите шаг примера. Минимум раундов уже сыгран.</p>
 ${refInputs.map(([id,label,value],i)=>`<label>${label}<input type="number" id="${id}" min="${i===4?-1000000000:0}" max="1000000000" step="1" value="${value}" inputmode="numeric"></label>`).join('')}
 <section class="crewTotals">
 <span>Чистая потеря</span><output id="crewAmount">${num(model.loss)}</output>
 <span>Доля до лимита</span><output id="crewShare">${num(model.share)}</output>
 <span>Свободный бюджет</span><output id="crewBudget">${num(model.budget)}</output>
 </section>
 <div><span id="crewStatus">${model.status}</span><strong id="crewAward" aria-live="polite">${cost(model.payment)}</strong></div>
 <small>Прибыль указывается после расходов, до реферальных выплат. Остальные доли считаем одной заявкой. Округление для нескольких заявок может отличаться на монету. Пример не меняет баланс.</small>
 <a href="${route}account">${icon('user',17)}Мой профиль</a></article></div></section>`
}


// A receiver contributes to its own sector and both neighbours. Index 0 is north.
const presets=[[0,4,8],[0,2,7],[11,0,1],[0,0,0]]
const sectorIndex=i=>Number.isInteger(i)&&i>=0&&i<12
const isOrbit=a=>Array.isArray(a)&&a.length===2&&a[0]==='orbit'&&sectorIndex(a[1])
const validArray=a=>isOrbit(a)||Array.isArray(a)&&a.length===3&&a.every(sectorIndex)
function covers(center,sector){
 const d=Math.abs(center-sector)
 return d<=1||d===11
}
const signalPay=(stake,radar,hits)=>stake*radar*hits/75
function echo(centers,sector,stake,radar,version=2){
 if(isOrbit(centers)){
  const offset=(sector-centers[1]+12)%12
  const hits=offset===0?3:offset>=5&&offset<=7?0:1
  return {hits,payout:hits===3?stake*(12*radar-800)/100:hits===1?stake:0}
 }
 const hits=centers.filter(c=>covers(c,sector)).length
 const pay=signalPay(stake,radar,hits)
 return {hits,payout:version===1?Math.floor(pay):pay}
}
function distribution(centers,stake,radar){
 const outcomes=Array.from({length:12},(_,i)=>echo(centers,i,stake,radar))
 const counts=[0,0,0,0]
 for(const o of outcomes)counts[o.hits]++
 return {counts,outcomes,chance:(12-counts[0])/12,expected:coins(sum(outcomes.map(o=>units(o.payout))))/12}
}
function economics(stake,price,step,centers,s){
 const {threshold,size,valid}=quote(stake,price,s)
 const p=threshold/size
 const survival=sum(s.weights.slice(Math.max(0,step-4)))/sum(s.weights)
 const radar=distribution(centers,stake,s.radar)
 return [
  ['Апгрейд',p,valid?p*price+(1-p)*refund(stake,s.cashback):null],
  ['Аирдроп',survival,survival*cargo(stake,step,s.rates)],
  ['Пеленг',radar.chance,radar.expected]
 ].map(([label,chance,pay])=>({label,chance,pay,margin:pay===null?null:stake-pay}))
}




// A parallel ledger. It never changes the player's wallet, draw order or live rules.
const holdDays=[0,7,30,60,90]
function recoveryComparison(){
 const history=holdDays.map(days=>({days,fees:0,excess:0,affected:0,any:0,net:[],over:[]}))
 const closing={before:0,quarter:0,pool:0,negative:0,zero:0,baseLoss:0,closedNet:0,runs:0}
 let group,base
 function start(){
  base=0
  group=holdDays.map(()=>({fees:0,excess:0,affected:0}))
 }
 // Pending positions survive quiet days only. On the boundary day assume payment
 // was released before the player came back, so late returns can still cost money.
 function activity(p,date){
  if(!p.pendingShare)return
  const gap=date-p.pendingDate
  for(let i=1;i<holdDays.length&&holdDays[i]<=gap;i++){
   p.released[i]=Math.max(p.released[i],p.pendingShare)
  }
  p.pendingShare=0
 }
 function empty(p,date,netLoss){
  const share=partnerShare(netLoss)
  if(!share)return
  p.released??=holdDays.map(()=>0)
  p.released[0]=Math.max(p.released[0],share)
  p.pendingShare=share;p.pendingDate=date
 }
 function leave(p,date){
  if(!p.ref||p.games<10)return
  activity(p,date)
  // Assume all remaining assets are liquidated on departure. Book every final
  // entitlement even if its payment date falls outside the study window.
  const finalShare=partnerShare(-p.delta)
  for(let i=0;i<holdDays.length;i++){
   const released=Math.max(p.released?.[i]||0,i===0?p.partnerPaid||0:0)
   const excess=Math.max(0,released-finalShare)
   group[i].fees+=finalShare+excess
   group[i].excess+=excess
   group[i].affected+=Number(excess>0)
  }
 }
 function month(netBeforeReferrals){base+=netBeforeReferrals}
 function finish(exitFee=0){
  const before=coins(base-exitFee)
  const entitlement=group[0].fees-group[0].excess
  const pool=Math.min(entitlement,partnerShare(base-exitFee))
  closing.quarter+=Math.min(entitlement,Math.max(0,Math.floor((base-exitFee)/units(4))))
  closing.before+=before
  closing.pool+=pool
  closing.closedNet+=before-entitlement
  closing.negative+=Number(before-entitlement<0)
  closing.zero+=Number(pool===0)
  closing.baseLoss+=Number(before<0)
  closing.runs++
  for(let i=0;i<group.length;i++){
   const x=group[i],h=history[i]
   h.fees+=x.fees;h.excess+=x.excess;h.affected+=x.affected;h.any+=Number(x.excess>0)
   h.net.push(before-x.fees);h.over.push(x.excess)
  }
 }
 function report(){
  return history.map(h=>{
   const runs=h.net.length
   if(!runs)throw Error('Нет прогонов')
   const mean=h.net.reduce((a,b)=>a+b,0)/runs
   h.over.sort((a,b)=>a-b)
   return {days:h.days,fees:h.fees/runs,excess:h.excess/runs,p95:h.over[Math.ceil(runs*.95)-1],
    affected:h.affected/runs,any:h.any*100/runs,net:mean,loss:h.net.filter(x=>x<0).length*100/runs}
  })
 }
 function budget(){
  const {before,pool,quarter,negative,zero,baseLoss,closedNet,runs}=closing
  return {quarter:quarter/runs,afterQuarter:(before-quarter)/runs,before:before/runs,pool:pool/runs,after:(before-pool)/runs,loss:baseLoss*100/runs,zero:zero*100/runs,
    closedNet:closedNet/runs,closedLoss:negative*100/runs}
 }
 return {start,activity,empty,leave,month,finish,report,budget}
}

// Isolate a recovery and permanent exit after an earlier full loss. The timing
// buckets are illustrative, not estimates of actual player behaviour.
function recoveryStress({rate,cap,cashback},late=[50,20,5,3,2]){
 const size=100,first=5000,second=3000,target=10000
 if(late.length!==5||late.some(n=>!Number.isInteger(n)||n<0)||late.reduce((n,x)=>n+x,0)>size)throw Error('Проверьте число возвратов')
 const q=quote(second,target,{rate,cap})
 if(!q.valid)throw Error('Для примера требуется допустимый апгрейд 3 000 → 10 000')
 const chance=q.threshold/q.size
 const initial=partnerShare(units(first))
 const afterWin=partnerShare(units(first+second-target))
 const afterLoss=partnerShare(units(first+second-refund(second,cashback)))
 const returning=late.reduce((n,x)=>n+x,0)
 const fair=(size-returning)*initial+returning*(chance*afterWin+(1-chance)*afterLoss)
 return holdDays.map((days,i)=>{
  const tooLate=late.slice(i).reduce((n,x)=>n+x,0)
  const excess=tooLate*chance*(initial-afterWin)
  return {days,chance,tooLate,affected:tooLate*chance,excess,fees:fair+excess}
 })
}




// Day t is the end of day t (UTC boundary before day t+1). The event tape
// lets us reuse the same player draws while settling across all hosts at once.
function portfolioStudy(c,policy){
 const p={...refDefaults,...policy},end=c.months*30,wait=Math.max(p.holdDays,Math.ceil(p.delayHours/24))
 const hosts=Math.min(10,c.users),fixed=units(c.cost),extra=units(p.expenses)
 const lossChanges=new Float64Array(end+1),cash=new Float64Array(end+1)
 const months=Array.from({length:c.months},()=>({}))
 const sums={},tail=[],net=[],ref=[],out=[],actual=[],prior=[]
 let opened,totals,candidates
 function start(){
  lossChanges.fill(0);cash.fill(0)
  opened=0;totals={};candidates=[]
 }
 function operation(person,day,loss,balance,rounds,withdrawal,funded){
  cash[day]+=withdrawal
  if(funded)person.funded=true
  lossChanges[day]+=loss-(person.booked||0)
  person.booked=loss
  if(!person.ref||!person.funded)return
  if(person.pending){person.pending.until=day;person.pending=null}
  if(balance<300&&rounds>=p.minRounds&&loss>0){
   const event={day,guest:person.number,rounds,loss,hours:wait*24,due:day+wait,until:Infinity,base:0}
   candidates.push(event);person.pending=event
  }
 }
 function month(index,incoming,outgoing,balance,bonus,volume,played,ahead,unique){
  const m=months[index]
  for(const [key,val] of Object.entries({incoming,outgoing,bonus,volume})){
   totals[key]=(totals[key]||0)+val
   m[key]=(m[key]||0)+coins(val)
  }
  m.played=(m.played||0)+played
  m.balance=(m.balance||0)+coins(balance)
  totals.balance=balance
  totals.ahead=ahead;totals.unique=unique
  totals[index]=incoming+opened-outgoing-balance
  opened=balance
 }
 function finish(){
  const due=[]
  let opening=0,openingCost=0
  const bases=new Map(),queue=new Uint32Array(hosts)
  let earned=0,committed=0,group=0,drawn=0,scheduled=0,saved=0,paid=0
  let approvals=0,previous=0,operating=0,fees=0
  const to=end+wait
  for(let day=1;day<=to;day++){
   if(day<=end){
    group+=lossChanges[day];drawn+=cash[day]
   }
   if(day<=end&&(day%p.periodDays===0||day===end)){
    const eligible=candidates.filter(r=>r.day<=day&&r.until>day)
    for(const r of eligible)r.base=bases.get(r.guest)||0
    const costs=Math.round(fixed*day/30)+Math.round(drawn*c.fee/100)
    const plan=refPlan(p,group-opening-(costs-openingCost)-extra,0,eligible)
    opening=group;openingCost=costs
    for(const a of plan.awards){
     bases.set(a.guest,a.loss)
     if(a.amount)due.push({...a,due:Math.max(day,a.due)})
    }
    due.sort((a,b)=>a.due-b.due||a.guest-b.guest)
   }
   while(scheduled<due.length&&due[scheduled].due===day){
    const a=due[scheduled++],host=a.guest%hosts
    committed+=a.amount;earned+=a.amount;approvals++
    if(queue[host]++<p.dailyLimit)paid+=a.amount
    else backlog.push([host,a.amount])
   }
   if(day<=end&&day%30===0){
    const i=day/30-1,m=months[i]
    const awards=committed-previous
    previous=committed
    // Terminal cashouts are included in final settlement only.
    const charge=Math.round((drawn-(day===end?totals.balance:0))*c.fee/100)-fees
    fees+=charge
    const result=coins(totals[i]-charge-fixed-extra*(Math.ceil(day/p.periodDays)-Math.ceil((day-30)/p.periodDays)))-awards
    operating+=result
    m.net=(m.net||0)+result
    m.total=(m.total||0)+operating
    m.awards=(m.awards||0)+awards
    m.losses=(m.losses||0)+Number(result<0)
   }
   if(day===end){saved=committed;totals.paid=paid}
   queue.fill(0)
   if(day<end&&backlog.length){
    backlog=backlog.filter(([host,amount])=>{
     if(queue[host]++>=p.dailyLimit)return true
     paid+=amount;return false
    })
   }
   if(day>=end&&scheduled===due.length)break
  }
  if(fees!==Math.round(totals.outgoing*c.fee/100))throw Error('Расходы на вывод не совпадают')
  if(drawn!==totals.outgoing+totals.balance||earned!==committed)throw Error('Ошибка сверки выплат')
  const charges=Math.round(drawn*c.fee/100),expenses=fixed*c.months+extra*Math.ceil(end/p.periodDays)
  const before=coins(totals.incoming-drawn-charges-expenses),result=before-committed
  if(Math.abs(operating+saved+coins(fees-charges)-before)>.0001)throw Error('Ошибка сверки месяцев')
  const metrics={incoming:coins(totals.incoming),withdrawn:coins(totals.outgoing),balance:coins(totals.balance),
   payout:coins(drawn),fees:coins(charges),expenses:coins(expenses),bonus:coins(totals.bonus),volume:coins(totals.volume),
   before,approved:saved,paid:totals.paid,reserve:saved-totals.paid,later:committed-saved,partners:committed,
   approvals,operating,result,winners:totals.ahead,players:totals.unique}
  for(const [k,v] of Object.entries(metrics))sums[k]=(sums[k]||0)+v
  net.push(result);tail.push(operating);ref.push(committed);out.push(coins(drawn));actual.push(coins(totals.outgoing));prior.push(before)
 }
 let backlog
 function report(){
  const avg=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,v/net.length]))
  const range=a=>{
   a.sort((a,b)=>a-b)
   const at=q=>a[Math.ceil(a.length*q)-1]
   return {p05:at(.05),median:at(.5),p95:at(.95),loss:100*a.filter(n=>n<0).length/a.length,zero:100*a.filter(n=>n===0).length/a.length}
  }
  return {means:avg(sums),series:months.map(avg),ranges:{result:range(net),operating:range(tail),before:range(prior),partners:range(ref),payout:range(out),withdrawn:range(actual)},hosts,wait,p}
 }
 return {start(){start();backlog=[]},operation,month,finish,report}
}

// Generated by node study-portfolio.mjs --snapshot
const forecastSample={"settings":{"rate":94,"cap":80,"cashback":2,"radar":93,"rates":[0,25,50,75,95,122,180,355],"weights":[1,1,1,1],"daily":1,"extraDaily":1,"extraChance":20,"bonusVersion":2,"refPolicy":{"periodDays":180,"holdDays":30,"budgetPct":25,"sharePct":50,"delayHours":24,"minRounds":10,"dailyLimit":10,"expenses":0}},"scenario":{"users":100,"days":10,"rounds":10,"stake":100,"deposit":2500,"gift":0,"topup":1000,"limit":2,"keep":2500,"claim":100,"fee":5,"cost":30000,"upgrade":50,"air":25,"multiple":2,"step":7,"invited":100,"orbitPct":0,"newcomers":100,"months":6,"retention":80,"runs":10000,"seed":4217,"mixed":0,"full":0,"refill":0},"portfolio":{"means":{"incoming":448614.9,"withdrawn":176501.785,"balance":39323.4243,"payout":215825.2093,"fees":10791.260465,"expenses":180000,"bonus":24629.1935,"volume":3667743.47,"before":41998.430235,"approved":3079.794,"paid":3079.794,"reserve":0,"later":5426.1041,"partners":8505.8981,"approvals":77.8487,"operating":40884.80745,"result":33492.532135,"winners":17.5843,"players":100},"series":[{"incoming":262191.6,"outgoing":55323.8043,"bonus":14937.44,"volume":999966.73,"played":100,"balance":151713.5423,"net":22388.063185,"total":22388.063185,"awards":0,"losses":0.0294},{"incoming":45636.1,"outgoing":42845.4165,"bonus":2882.5708,"volume":796181.54,"played":80.0704,"balance":101503.6413,"net":20858.313675,"total":43246.37686,"awards":0,"losses":0.0257},{"incoming":45966.3,"outgoing":27600.9719,"bonus":2306.2195,"volume":634467.64,"played":64.0525,"balance":77637.0552,"net":10851.865605,"total":54098.242465,"awards":0,"losses":0.1383},{"incoming":38636.9,"outgoing":20971.9772,"bonus":1844.8206,"volume":506913.4,"played":51.2414,"balance":61500.5928,"net":2752.78634,"total":56851.028805,"awards":0,"losses":0.3859},{"incoming":31211.1,"outgoing":16548.2496,"bonus":1475.8847,"volume":405456.63,"played":40.9928,"balance":49137.3868,"net":-3801.35608,"total":53049.672725,"awards":0,"losses":0.6838},{"incoming":24972.9,"outgoing":13211.3655,"bonus":1182.2579,"volume":324757.53,"played":32.8388,"balance":39323.4243,"net":-12164.865275,"total":40884.80745,"awards":3079.794,"losses":0.9548}],"ranges":{"result":{"p05":-778.6,"median":33452,"p95":67976.7,"loss":5.31,"zero":0},"operating":{"p05":1093.9,"median":40624.5,"p95":81322.85,"loss":4.58,"zero":0},"before":{"p05":-778.6,"median":41814,"p95":84969.7,"loss":5.31,"zero":0},"partners":{"p05":0,"median":8362,"p95":16993,"loss":0,"zero":5.31},"payout":{"p05":196388,"median":215711,"p95":236038,"loss":0,"zero":0},"withdrawn":{"p05":157384,"median":176269,"p95":196163,"loss":0,"zero":0}},"hosts":10,"wait":30,"p":{"periodDays":180,"holdDays":30,"budgetPct":25,"sharePct":50,"delayHours":24,"minRounds":10,"dailyLimit":10,"expenses":0}},"stable":{"means":{"incoming":618474.1,"withdrawn":114093.1053,"balance":119758.7871,"payout":233851.8924,"fees":11692.59462,"expenses":180000,"bonus":32938.457,"volume":5951931.71,"before":192929.61298,"approved":0,"paid":0,"reserve":0,"later":38585.425,"partners":38585.425,"approvals":90.9357,"operating":198917.552335,"result":154344.18798,"winners":9.0261,"players":100},"series":[{"incoming":262191.6,"outgoing":55323.8043,"bonus":14937.44,"volume":999966.73,"played":100,"balance":151713.5423,"net":22388.063185,"total":22388.063185,"awards":0,"losses":0.0294},{"incoming":56972.5,"outgoing":15732.0327,"bonus":3600.2889,"volume":994318.41,"played":100,"balance":126800.6673,"net":35366.740665,"total":57754.80385,"awards":0,"losses":0.0018},{"incoming":71759.8,"outgoing":11425.1825,"bonus":3600.5646,"volume":990529.27,"played":100,"balance":121240.8342,"net":35323.191475,"total":93077.995325,"awards":0,"losses":0.0012},{"incoming":75340.5,"outgoing":10657.2869,"bonus":3599.9923,"volume":989266.44,"played":100,"balance":120031.9226,"net":35359.260355,"total":128437.25568,"awards":0,"losses":0.0015},{"incoming":76111.1,"outgoing":10501.6268,"bonus":3600.0544,"volume":988955.76,"played":100,"balance":119891.9876,"net":35224.32686,"total":163661.58254,"awards":0,"losses":0.0016},{"incoming":76098.6,"outgoing":10453.1721,"bonus":3600.1168,"volume":988895.1,"played":100,"balance":119758.7871,"net":35255.969795,"total":198917.552335,"awards":0,"losses":0.0016}],"ranges":{"result":{"p05":116148.1,"median":154440.7,"p95":192206.6,"loss":0,"zero":0},"operating":{"p05":151381.45,"median":199007.05,"p95":246011.15,"loss":0,"zero":0},"before":{"p05":145185.1,"median":193050.2,"p95":240257.6,"loss":0,"zero":0},"partners":{"p05":29037,"median":38610,"p95":48051,"loss":0,"zero":0},"payout":{"p05":212408,"median":233721,"p95":255940,"loss":0,"zero":0},"withdrawn":{"p05":97202,"median":113884,"p95":131636,"loss":0,"zero":0}},"hosts":10,"wait":30,"p":{"periodDays":180,"holdDays":30,"budgetPct":25,"sharePct":50,"delayHours":24,"minRounds":10,"dailyLimit":10,"expenses":0}}}


const matchPreset=(now,ref)=>Object.keys(ref).every(key=>typeof ref[key]==='object'?now?.[key]&&matchPreset(now[key],ref[key]):now?.[key]===ref[key])
function savedForecast(s,c){
 if(!matchPreset(s,forecastSample.settings))return null
 const {scenario,portfolio,stable}=forecastSample
 if(matchPreset(c,scenario))return portfolio
 return matchPreset(c,{...scenario,retention:100})?stable:null
}
const roundView=v=>Math.round(v).toLocaleString('ru-RU').replaceAll('-','−')
const pctView=x=>Number(x.toFixed(2)).toLocaleString('ru-RU')+'%'
const signedView=x=>`<b class="${x<0?'minus':'plus'}">${x>0?'+':''}${roundView(x)}</b>`
const seriesKeys=[['total','За весь срок'],['net','По месяцам'],['awards','Реферерам']]
const dataCols=[['played','Играли'],['incoming','Взносы'],['outgoing','Выводы'],['balance','Остатки'],['awards','Начислено'],['net','Прибыль'],['total','Накоплено']]
function balanceGraph(series,key){
 const values=series.map(m=>m[key])
 const hi=Math.max(0,...values),lo=Math.min(0,...values)
 const y=v=>Math.round(15+136*(hi-v)/(hi-lo||1)),x=i=>300*(2*i+1)/series.length
 const coords=values.map((v,i)=>x(i)+','+y(v)).join(' ')
 const w=Math.min(54,300/series.length)
 return `<div class="bookPlot"><svg viewBox="0 0 600 168" preserveAspectRatio="none" role="img" aria-label="Динамика за период">
 ${[15,49,83,117,151].map(a=>`<path d="M0 ${a}H600" stroke="#30414c" stroke-dasharray="3 4"/>`).join('')}
 <path d="M0 ${y(0)}H600" stroke="#718591"/>
 ${key==='total'?`<polygon points="${x(0)},${y(0)} ${coords} ${x(series.length-1)},${y(0)}" fill="#6ed6b0" opacity=".09"/>
 <polyline points="${coords}" fill="none" stroke="#77ddba" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
 ${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#11202a" stroke="#77ddba" stroke-width="3"/>`).join('')}`:
 values.map((v,i)=>`<rect x="${x(i)-w/2}" y="${Math.min(y(v),y(0))}" width="${w}" height="${Math.abs(y(v)-y(0))}" fill="${v<0?'#f68c76':key==='awards'?'#ffb96a':'#77ddba'}"/>`).join('')}
 </svg><div class="bookAxis">${values.map((v,i)=>`<span>Мес. ${i+1}<b>${roundView(v)}</b></span>`).join('')}</div></div>`
}
function portfolioTable(data,c){
 const {means:m,ranges:r,series,p,hosts,wait}=data
 const rows=[['Взносы',m.incoming],['Выводы за срок',-m.withdrawn],['Остаток к выводу',-m.balance],['Комиссии',-m.fees],['Расходы',-m.expenses],['До наград',m.before],['Реферерам',-m.partners],['Чистый итог',m.result]]
 const firstLoss=series.findIndex(v=>v.net<0)
 const fraction=m.result>0?pctView(m.partners/m.result*100):'—'
 const metrics=[
 ['Итог площадки',signedView(m.result),'Убыток в '+pctView(r.result.loss)+' прогонов'],
 ['Выводы игроков',roundView(m.payout),'Включая остаток '+roundView(m.balance)],
 ['Награды реферерам',roundView(m.partners),'До конца срока выдано '+roundView(m.paid)],
 ['Игроки в плюсе',Number(m.winners.toFixed(1)).toLocaleString('ru-RU'),'Из '+roundView(m.players)+' сыгравших']
 ]
 return `<section class="book">
 <div class="bookTitle"><h2>Прогноз на ${c.months} мес.</h2><span>${roundView(c.runs)} прогонов · виртуальные монеты</span></div>
 <div class="bookLead">${metrics.map(([k,v,t])=>`<div>${k}<strong>${v}</strong><small>${t}</small></div>`).join('')}</div>
 <div class="bookBody"><div class="bookChart">
 <h3>Прибыль и начисления</h3>
 <div class="bookSwitch">${seriesKeys.map(([key,label],i)=>`<input type="radio" name="chartRange" form="chartView" id="book${i}" ${!i?'checked':''}><label for="book${i}">${label}</label>${balanceGraph(series,key)}`).join('')}</div>
 <p>${firstLoss>=0?'Первый убыточный месяц в среднем — '+(firstLoss+1)+'-й. ':'В среднем все месяцы закрылись без убытка. '}В последнем месяце играют ${roundView(series.at(-1).played)} чел. График отражает результат до финального вывода остатков.</p>
 </div><div class="bookLedger"><h3>Расчёт после закрытия</h3>
 ${rows.map(([t,v])=>`<div><span>${t}</span>${signedView(v)}</div>`).join('')}</div></div>
 <div class="bookSection"><h3>Движение монет по месяцам</h3>
 <div class="bookScroll"><table><thead><tr><th>Мес.</th>${dataCols.map(([,t])=>'<th>'+t+'</th>').join('')}<th>Риск убытка</th></tr></thead>
 <tbody>${series.map((m,i)=>`<tr><th>${i+1}</th>${dataCols.map(([k])=>`<td>${k==='net'||k==='total'?signedView(m[k]):roundView(m[k])}</td>`).join('')}<td>${pctView(m.losses*100)}</td></tr>`).join('')}</tbody></table></div>
 <p>К концу срока у площадки ${roundView(m.operating)} после резерва. При полном закрытии игроки выводят ещё ${roundView(m.balance)}. Остатки уже вычтены из прибыли. Дополнительно учитываем комиссию за их вывод и поздние награды.</p></div>
 <div class="bookSection"><h3>Реферальные выплаты</h3>
 <div class="bookStrip">${[['Выдано',m.paid],['В резерве',m.reserve],['После холда',m.later],['К чистому итогу',fraction]].map(([k,v])=>`<div>${k}<b>${typeof v==='string'?v:roundView(v)}</b></div>`).join('')}</div>
 <p>Холд ${p.holdDays} дн. · бюджет ${p.budgetPct}% · ставка до ${p.sharePct}% · минимум ${p.minRounds} раундов. Сверка каждые ${p.periodDays} дн. Фонд ограничен долей чистого итога каждого периода. В конце прогноза условно закрываем последний неполный период. Соотношение средних по всем прогонам может отличаться из-за убыточных периодов.</p>
 <p>${hosts} приглашающих забирают до ${p.dailyLimit} наград в сутки каждый. После финального вывода отслеживаем ещё ${wait} дн. без новых игр и затрат. Награды за пределами срока включены в итог.</p></div>
 <div class="bookSection"><h3>Разброс результатов</h3>
 <div class="bookScroll"><table><thead><tr><th>За весь срок</th><th>Нижние 5%</th><th>Медиана</th><th>Верхние 5%</th><th>Среднее</th></tr></thead>
 <tbody>${[['result','Прибыль'],['payout','Игрокам'],['partners','Реферерам']].map(([key,title])=>`<tr><th>${title}</th>${[r[key].p05,r[key].median,r[key].p95,m[key]].map(v=>'<td>'+roundView(v)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
 <p>Среднее по прогонам. Суммы округлены до монеты. Доля убыточных прогонов до наград — ${pctView(r.before.loss)}, после — ${pctView(r.result.loss)}. Расходы составляют ${roundView(c.cost)} в месяц плюс ${roundView(p.expenses)} из настроек рефералов за период. Не указывайте один расход дважды.</p></div>
 </section>`
}
function statementCsv(data,c){
 const {means,series,p}=data
 const lines=[['Месяц',...dataCols.map(([,title])=>title),'Доля убыточных прогонов, %'],
 ...series.map((r,i)=>[i+1,...dataCols.map(([k])=>r[k]),r.losses*100]),
 [],['Итог с закрытием','Монет'],['Игроков в плюсе',means.winners],['Взносы',means.incoming],['Выводы',means.withdrawn],['Остаток',means.balance],['Комиссии',means.fees],['Расходы',means.expenses],['Получили рефереры',means.paid],['В резерве',means.reserve],['После холда',means.later],['Всего наград',means.partners],['Прибыль',means.result],['Убыточных прогонов (%)',data.ranges.result.loss],[],['За весь срок','5%','Медиана','95%'],...[['Прибыль','result'],['Выводы с остатками','payout'],['Награды','partners']].map(([label,key])=>[label,...['p05','median','p95'].map(n=>data.ranges[key][n])]),[],['Параметр','Значение'],...Object.entries({...c,...p})]
 const csv=lines.map(row=>row.map(v=>typeof v==='number'?String(+v.toFixed(4)).replace('.',','):v).join(';')).join('\r\n')
 return '\ufeff'+csv
}
function statementFile(data,c){
 const csv=statementCsv(data,c)
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
 link.download='air-grade-'+c.months+'m.csv'
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}






function checkPayouts({rate,cashback,rates,weights},check,mode){
 if(!mode||mode==='upgrade')check(rate+cashback<=100,'Сумма коэффициента и кешбэка не должна превышать 100%')
 if(!mode||mode==='takeoff')for(let j=1;j<=7;j++){
  const live=sum(weights.slice(Math.max(0,j-4)))
  check(live*rates[j]<=100*sum(weights),'Средняя выплата выше входа на участке '+j+'. Измените множитель или веса.')
 }
}
function validateSettings(b,check){
 const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
 check(integer(b.rate,50,100)&&integer(b.cap,1,95)&&b.cap<b.rate&&integer(b.daily,1,100000),'Лимит должен быть меньше коэффициента. Проверьте значения.')
 const {cashback,chances,multipliers,rates,weights}=b
 const ordered=(arr,max,test)=>Array.isArray(arr)&&arr.length>0&&arr.length<=max&&arr.every((x,i)=>test(x)&&(!i||x>arr[i-1]))
 check(integer(cashback,0,100),'Кешбэк от 0 до 100%')
 check(ordered(chances,5,x=>integer(x,1,b.cap)),'Укажите до 5 шансов по возрастанию в пределах лимита')
 check(ordered(multipliers,5,x=>typeof x==='number'&&x>1&&x<=100&&Number(x.toFixed(2))===x),'До 5 множителей по возрастанию от 1,01 до 100')
 check(Array.isArray(weights)&&weights.length===4&&weights.every(x=>integer(x,1,1000)),'Укажите четыре веса от 1 до 1000')
 check(ordered(rates,8,x=>integer(x,0,10000))&&rates.length===8&&rates[0]===0,'Семь возрастающих выплат до 100×')
 checkPayouts(b,check)
 check(integer(b.radar,76,100),'Коэффициент Пеленга от 76 до 100%')
 const {extraDaily,extraChance}=b
 check(integer(extraDaily,0,100000)&&integer(extraChance,0,100),'Проверьте сумму и шанс доплаты')
 return {bonusVersion:2,extraDaily,extraChance,cashback,chances,multipliers,rates,weights,radar:b.radar}
}
const activityDefaults={online:true,feed:true,min:72,max:128,seconds:6}
function validateActivity({online,feed,min,max,seconds,realOnly},check){
 check(typeof online==='boolean'&&typeof feed==='boolean'&&[min,max,seconds].every(Number.isInteger)&&min>=0&&max>=min&&max<=99999&&seconds>=2&&seconds<=120,'Проверьте диапазон онлайна и интервал от 2 до 120 секунд')
 return {online,feed,min,max,seconds,...(realOnly===true?{realOnly:true}:{})}
}
// Reproducible simulation only. This generator never draws a game ticket.
function scenarioRandom(seed){
 let x=seed|0
 return ()=>{
  x=x+0x6D2B79F5|0
  let t=Math.imul(x^x>>>15,1|x)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
 }
}
function activityAt(now,s,items){
 const a=s.activity, tick=Math.floor(now/(a.seconds*1000))
 const k=Math.floor(tick/14),f=tick/14-k
 const wave=scenarioRandom(k)()*(1-f)+scenarioRandom(k+1)()*f
 const count=Math.round(a.min+(a.max-a.min)*wave)
 const rows=[],pool=items.filter(x=>x.enabled&&x.price>=20)
 if(count&&a.feed)for(let i=0;i<8;i++){
  const rand=scenarioRandom(tick-i),pick=n=>Math.floor(rand()*n)
  const name=['Nova','Frost','Yuki','Mira','Argo','Den','Lime','Rook','Max','Ray'][pick(10)]+(10+pick(90))
  const mode=pick(3),stake=[50,100,150,250,500][pick(5)]
  if(!mode&&pool.length){
   const x=pool[pick(pool.length)],amount=Math.min(quote(1,x.price,s).maxStake,Math.floor(x.price/(2+pick(3))))
   const q=quote(amount,x.price,s)
   rows.push({name,mode:'Апгрейд',item:x.id,stake:amount,pay:rand()*q.size<q.threshold?x.price:refund(amount,s.cashback)})
  }else if(mode===1){
   const step=4+pick(4),p=sum(s.weights.slice(step-4))/sum(s.weights)
   rows.push({name,mode:'Аирдроп',stake,pay:rand()<p?cargo(stake,step,s.rates):0})
  }else rows.push({name,mode:'Пеленг',stake,pay:distribution(presets[pick(4)],stake,s.radar).outcomes[pick(12)].payout})
 }
 return {tick,count,rows}
}
function settledStats(events){
 return [['Апгрейд','win','loss'],['Аирдроп','crash','delivery'],['Пеленг','radar']].map(([label,...kinds])=>{
  let rounds=0,staked=0,returned=0
  for(const {kind,details:d} of events)if(kinds.includes(kind)){
   rounds++
   staked+=units(d.stake)
   returned+=units(d.rebate||0)+units(kind==='win'?d.price:kind==='loss'?d.cashback:d.payout)
  }
  return {label,rounds,staked:coins(staked),returned:coins(returned),profit:coins(staked-returned)}
 })
}

const dailyDefaults={daily:1,extraDaily:1,extraChance:20,bonusVersion:2}
function upgradeBonus(s){
 if(s.bonusVersion===2)return null
 if((s.extraDaily===undefined&&s.daily===250)||(s.daily===5&&s.extraDaily===3&&s.extraChance===20))return dailyDefaults
 return {daily:s.daily,extraDaily:s.extraDaily??0,extraChance:s.extraChance??0,bonusVersion:2}
}
const scenarioFields=[
 ['users','Профили на старте',100,1,1000],['days','Игровых дней из 30',10,1,30],['rounds','Раундов в игровой день',10,1,100],
 ['stake','Вход в раунд',100,10,10000],['deposit','Первый взнос',2500,0,1000000],['gift','Бесплатный старт на игрока',0,0,1000000],['topup','Повторный взнос',1000,0,1000000],
 ['limit','Лимит довнесений за месяц',2,0,30],['keep','Оставлять к концу дня',2500,0,1000000],
 ['claim','Получают бонус за день, %',100,0,100],['fee','Расход на вывод, %',5,0,100],['cost','Прочие расходы за месяц',30000,0,100000000],
 ['upgrade','Апгрейд, % раундов',50,0,100],['air','Аирдроп, % раундов',25,0,100],['multiple','Цена цели, × вход',2,2,100],['step','Выход на участке',7,1,7],
 ['invited','Приглашённых, %',100,0,100],['orbitPct','Орбита в Пеленге, %',0,0,100],
 ['newcomers','Новичков в первый месяц, %',100,0,100],
 ['months','Горизонт, мес.',6,1,12],['retention','Возвращаются в следующий месяц, %',80,0,100],
 ['runs','Прогонов',1000,100,10000],['seed','Зерно симуляции',4217,1,2147483647]
]
const baseline={...Object.fromEntries(scenarioFields.map(([key,,value])=>[key,value])),mixed:1,full:0,refill:0}
const indicators={net:'Результат после затрат',partnerCost:'Реферальные выплаты',partnerAdjustment:'Из них сверх доли на конец месяца',gross:'Игровой доход',volume:'Оборот',paid:'Выплаты в игре',incoming:'Взносы игроков',outgoing:'Выводы за месяц',liability:'Остатки у игроков',exposure:'Выводы с полным закрытием',bonus:'Все бонусы и защита',rebates:'Из них защита новичков',claims:'Получений за месяц',extras:'Выпало доплат',costs:'Расходы',sessions:'Сыграно раундов',more:'Игроков с довнесением',cashed:'Игроков с выводом',up:'Всех профилей в плюсе',even:'Всех профилей в нуле',down:'Всех профилей в минусе',short:'Не доиграли план'}
// Only simulation behaviour differs by profile. Live draws never use player history.
const profiles=[
 {name:'Только бонус',weight:10,pace:0,layout:0},
 {name:'Нерегулярные',weight:30,pace:.5,layout:0},
 {name:'Регулярные',weight:45,pace:1,layout:1},
 {name:'Активные',weight:15,pace:2,layout:3}
]
async function monteCarlo(s,c=baseline,progress){
 for(const [key,label,,min,max] of scenarioFields)
  if(!Number.isInteger(c[key])||c[key]<min||c[key]>max)throw Error('Проверьте поле «'+label+'»')
 const {stake,users,rounds,days,runs,step,mixed,full,months}=c
 if(![0,1].includes(c.refill)||![0,1].includes(mixed)||![0,1].includes(full))throw Error('Проверьте режим расчёта')
 if(c.upgrade+c.air>100)throw Error('Суммарная доля режимов выше 100%')
 if(users*rounds*days*runs*months>650000000||users*runs*months>6000000)throw Error('Уменьшите горизонт, число игроков, прогонов или раундов')
 const price=stake*c.multiple,q=quote(stake,price,s)
 if(c.upgrade&&!q.valid)throw Error('Цена цели не подходит для текущего лимита шанса')
 const {daily,extraDaily=0,extraChance=0}=s
 const maxDaily=daily+(extraChance?extraDaily:0)
 const paidLoss=units(refund(stake,s.cashback)),paidWin=units(price)
 const orbitPay=distribution(['orbit',0],stake,s.radar).outcomes.map(x=>units(x.payout))
 const payouts=presets.flatMap(p=>distribution(p,stake,s.radar).outcomes.map(x=>units(x.payout)))
 const groups=(mixed?profiles:[{name:'Все',weight:100,pace:1,layout:null}]).map((p,index)=>{
  const exit=mixed&&index===1?Math.min(step,4):step
  const [upg,drop,rad]=economics(stake,price,exit,presets[0],s)
  const margin=(c.upgrade*upg.margin+c.air*drop.margin+(100-c.upgrade-c.air)*rad.margin)/stake
  return {...p,margin,plan:Math.round(rounds*p.pace),survive:sum(s.weights.slice(Math.max(0,exit-4)))/sum(s.weights),
   flightPay:units(cargo(stake,exit,s.rates)),players:0,positive:0,profit:0,games:0}
 })
 const samples=Object.fromEntries(Object.keys(indicators).map(k=>[k,[]]))
 const bet=units(stake),basePay=units(daily),extraPay=units(extraDaily),keep=units(c.keep),top=units(c.topup)
 let losses=0,nonPositive=0
 const budgets=[]
 const audit=recoveryComparison(),book=portfolioStudy(c,s.refPolicy)
 const history=Array.from({length:months},()=>({active:0,played:0,winners:0,unique:0,ahead:0,net:[],total:[],rebates:0,cash:0,balance:0,volume:0,entered:0}))
 const projectSeed=(index,month)=>(c.seed+Math.imul(index,0x9E3779B1)+Math.imul(month,0x243f6a89))|0
 for(let run=0;run<runs;run++){
  audit.start();book.start()
  const seats=new Array(users)
  let cumulative=0,unique=0,ahead=0,opening=0
  for(let month=0;month<months;month++){
   let partnerCost=0,partnerAdjustment=0,active=0,entered=0,played=0,winners=0,incoming=0,rebates=0,bonus=0,outgoing=0,liability=0,paid=0,sessions=0,more=0,cashed=0,up=0,even=0,short=0,claims=0,extras=0
   for(let i=0;i<users;i++){
    let p=seats[i]
    if(month&&!p)continue
    const id=projectSeed(run*users+i,month)
    // Departure happens before the next month. Cash out the balance once, including the fee.
    if(month&&scenarioRandom(id^0x5ca7a9bf)()*100>=c.retention){
     audit.leave(p,month*30)
     if(p.wallet)book.operation(p,month*30+1,-p.delta,0,p.games,p.wallet,false)
     outgoing+=p.wallet
     seats[i]=p=null
     if(!c.refill)continue
    }
    const behaviour=scenarioRandom(id),rng=scenarioRandom(id^0x547fe8a1),rewards=scenarioRandom(id^0x171babc3)
    const chooseLayout=scenarioRandom(id^0x210b7c15)
    const profile=behaviour()*100
    let initial=0
    const carried=p?.wallet??0
    if(!p){
     let idx=0,bound=groups[0].weight
     while(profile>=bound)bound+=groups[++idx].weight
     const group=groups[idx]
     const protectedStart=month>0||c.newcomers===100||(c.newcomers>0&&scenarioRandom(id^0x4824c703)()*100<c.newcomers)
     initial=group.plan?units(c.deposit):0
     incoming+=initial;bonus+=units(c.gift);entered++
     seats[i]=p={number:month*users+i,partnerPaid:0,ref:scenarioRandom(id^0x293d53a1)()*100<c.invited,start:month*30,group,protectedStart,wallet:initial+units(c.gift),games:0,delta:0}
    }
    active++
    const {group}=p
    const {plan,layout,flightPay,survive}=group
    let wallet=p.wallet,added=0,taken=0,count=0,daysLeft=days
    for(let day=0;day<30;day++){
     const claim=rewards()*100<c.claim,lucky=rewards()*100<extraChance
     const beforeCount=count,beforeAdded=added
     if(claim){
      const extra=extraPay&&extraChance&&(full||lucky)?extraPay:0
      wallet+=basePay+extra;bonus+=basePay+extra;claims++
      if(extra)extras++
     }
     const play=behaviour()*(30-day)<daysLeft
     if(play)daysLeft--
     if(play)for(let n=0;n<plan;n++){
      while(wallet<bet&&added<c.limit&&top){wallet+=top;incoming+=top;added++}
      if(wallet<bet)break
      const m=rng()*100,r=rng()
      const pay=m<c.upgrade?(r*q.size<q.threshold?paidWin:paidLoss):
        m<c.upgrade+c.air?(r<survive?flightPay:0):c.orbitPct&&chooseLayout()*100<c.orbitPct?orbitPay[Math.floor(r*12)]:payouts[layout===null?Math.floor(r*48):layout*12+Math.floor(r*12)]
      const slot=p.games+count+1
      const rebate=p.protectedStart&&slot<=3?welcomeUnits(slot,bet,pay):0
      wallet+=pay+rebate-bet;paid+=pay;count++
      rebates+=rebate;bonus+=rebate
      if(p.ref&&wallet<300&&slot>=10&&month*30+day>p.start){
       // Simulated instant settlement. Exclude amounts already withdrawn.
       const netLoss=-p.delta+initial+added*top+carried-taken-wallet
       const amount=partnerShare(netLoss,p.partnerPaid)
       partnerCost+=units(amount);p.partnerPaid+=amount
      }
     }
     const cash=claim||(play&&plan)?Math.max(0,wallet-keep):0
     wallet-=cash;taken+=cash
     if(claim||count!==beforeCount||added!==beforeAdded||cash||(!day&&(initial||month*30===p.start&&c.gift))){
      book.operation(p,month*30+day+1,-p.delta+initial+added*top+carried-taken-wallet,wallet,p.games+count,cash,!!initial||!!added)
     }
     if(p.ref&&(claim||count!==beforeCount||added!==beforeAdded||cash)){
      const date=month*30+day
      audit.activity(p,date)
      if(wallet<300&&p.games+count>=10&&date>p.start)
       audit.empty(p,date,-p.delta+initial+added*top+carried-taken-wallet)
     }
    }
    sessions+=count;outgoing+=taken;liability+=wallet
    if(count<plan*days)short++
    if(taken)cashed++
    if(added)more++
    const delta=taken+wallet-carried-initial-added*top
    if(delta>0)up++
    if(delta===0)even++
    if(count){played++;winners+=Number(delta>0)}
    // Departed players remain in lifetime statistics. Bonus-only profiles are never counted as players.
    if(!p.games&&count)unique++
    if(p.games&&p.delta>0)ahead--
    p.delta+=delta;p.games+=count;p.wallet=wallet
    if(p.games&&p.delta>0)ahead++
    if(!month){
     if(p.partnerPaid)partnerAdjustment+=units(Math.max(0,p.partnerPaid-partnerShare(-p.delta)))
     group.players++;group.positive+=Number(delta>0);group.profit+=delta;group.games+=count
    }
   }
   const volume=sessions*bet,gross=volume-paid,costs=units(c.cost)+Math.round(outgoing*c.fee/100)
   if(opening+incoming-outgoing-liability!==gross-bonus)throw Error('Нарушен баланс модели')
   opening=liability
   const net=gross-bonus-costs-partnerCost
   cumulative+=net
   audit.month(net+partnerCost)
   book.month(month,incoming,outgoing,liability,bonus,volume,played,ahead,unique)
   if(month===months-1){
    for(const seat of seats)if(seat)audit.leave(seat,months*30)
    audit.finish(Math.round(liability*c.fee/100))
    for(const seat of seats)if(seat?.wallet)book.operation(seat,months*30,-seat.delta,0,seat.games,seat.wallet,false)
    book.finish()
   }
   const row=history[month]
   row.active+=active;row.entered+=entered;row.played+=played;row.winners+=winners;row.unique+=unique;row.ahead+=ahead
   row.rebates+=coins(rebates);row.balance+=coins(liability);row.cash+=coins(outgoing);row.volume+=coins(volume)
   row.net.push(coins(net));row.total.push(coins(cumulative))
   if(month)continue
   if(net<0)losses++
   if(net<=0)nonPositive++
   budgets.push(coins(gross-costs-partnerCost-rebates-units(c.gift)*users)/(users*30))
   const record={sessions,more,cashed,up,even,down:users-up-even,short,claims,extras}
   for(const [k,v] of Object.entries({net,partnerCost,partnerAdjustment,gross,volume,paid,incoming,outgoing,liability,rebates,exposure:outgoing+liability,bonus,costs}))record[k]=coins(v)
   for(const k in samples)samples[k].push(record[k])
  }
  if(progress&&(run+1)%Math.max(1,Math.floor(runs/100))===0)await progress(run+1,runs)
 }
 function stats(a){
  a.sort((x,y)=>x-y)
  const at=p=>a[Math.ceil(runs*p)-1]
  return {avg:sum(a)/runs,p01:at(.01),p05:at(.05),median:at(.5),p95:at(.95),loss:100*a.filter(v=>v<0).length/runs}
 }
 const timeline=history.map(({net,total,...sums},index)=>({
  month:index+1,net:stats(net),total:stats(total),
  ...Object.fromEntries(Object.entries(sums).map(([k,v])=>[k,v/runs]))
 }))
 const summary=Object.fromEntries(Object.entries(samples).map(([key,a])=>[key,stats(a)]))
 const games=sum(groups.map(g=>g.games))
 const margin=games?sum(groups.map(g=>g.games*g.margin))/games:0
 const cohorts=groups.map(g=>({name:g.name,players:g.players/runs,positive:g.positive/runs,delta:g.players?coins(g.profit)/g.players:0}))
 budgets.sort((a,b)=>a-b)
 const budget={mean:sum(budgets)/runs,p01:budgets[Math.ceil(runs*.01)-1],maxDaily,expense:users*30*maxDaily}
 return {portfolio:book.report(),recovery:audit.report(),closing:audit.budget(),timeline,summary,margin,lossPercent:100*losses/runs,positivePercent:100*(runs-nonPositive)/runs,budget,cohorts}
}
function journalSummary(days,now,archive,events){
 const from=days?(Math.floor(now/86400000)+1-days)*86400000:0
 const rows=settledStats(events.filter(e=>e.ts>=from))
 for(const [stamp,old] of Object.entries(archive)){
  if(Number(stamp)<from)continue
  rows.forEach((v,i)=>{
   for(const k of ['staked','returned','profit'])v[k]=coins(units(v[k])+units(old[i][k]))
   v.rounds+=old[i].rounds
  })
 }
 return rows
}






const growthKeys=['users','retention','runs','seed','days','rounds','stake','deposit','gift','topup','limit','keep','claim','fee','cost','invited','newcomers','upgrade','air','multiple','step','orbitPct']
const growthFields=[
 ['maximum','Проверить до, чел./мес.',45,1,200],['pricePerUser','Цена привлечения, мон.',0,0,1000000],
 ['targetPct','Цель без убыточных месяцев, %',95,1,100],
 ...growthKeys.map(k=>scenarioFields.find(f=>f[0]===k)),
 ['passive','Только бонусы, %',10,0,100],['casual','Половина раундов, %',30,0,100],['heavy','Двойной темп, %',15,0,100]
]
const growthDefaults={...Object.fromEntries(growthFields.map(([k,,v])=>[k,v])),mixed:0,first:1,runs:10000}
function growthSettings(s){
 const {rate,cap,cashback,radar,daily,extraDaily,extraChance,rates,weights,refPolicy}=s
 return {rate,cap,cashback,radar,daily,extraDaily,extraChance,rates,weights,refPolicy}
}
function growthRandom(seed){
 let x=seed|0
 return ()=>{
  x=x+0x6D2B79F5|0
  let t=Math.imul(x^x>>>15,1|x)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
 }
}
// One closed referral period. Add nested cohorts to the same starting sample,
// so the row for +N shares all existing participants with the row for +(N-1).
async function growthStudy(s,c,progress){
 for(const [k,l,,lo,hi] of growthFields){
  if(!Number.isInteger(c[k])||c[k]<lo||c[k]>hi)throw Error('Проверьте поле «'+l+'»')
 }
 if(![0,1].includes(c.mixed)||![0,1].includes(c.first)||c.upgrade+c.air>100||c.mixed&&c.passive+c.casual+c.heavy>100)throw Error('Проверьте состав и доли режимов')
 const p=s.refPolicy,months=Math.ceil(p.periodDays/30),R=c.runs
 const first=Math.min(c.first,months-1),lastDays=p.periodDays-30*(months-1)
 const workload=(c.users*months+c.maximum*months*(months+1)/2)*R
 if(workload*Math.max(30,c.rounds*c.days)>2600000000||workload>40000000)throw Error('Слишком много раундов. Уменьшите число прогонов или верхнюю границу.')
 const stake=c.stake,bet=units(stake),q=quote(stake,stake*c.multiple,s)
 if(c.upgrade&&!q.valid)throw Error('Измените цену цели или лимит апгрейда')
 const win=units(stake*c.multiple),loss=units(refund(stake,s.cashback))
 const pay=presets.flatMap(a=>distribution(a,stake,s.radar).outcomes.map(x=>units(x.payout)))
 const orbit=distribution(['orbit',0],stake,s.radar).outcomes.map(o=>units(o.payout))
 const rows=Array.from({length:c.maximum+1},(_,n)=>({n,all:0,end:0,profit:0,fee:0,surplus:0,withdraw:0,active:0,net:Array(months).fill(0),win:Array(months).fill(0),out:[]}))
 const gross=new Float64Array(months),cash=new Float64Array(months),active=new Float64Array(months)
 const flightChances=s.rates.map((_,j)=>sum(s.weights.slice(Math.max(0,j-4)))/sum(s.weights))
 const keep=units(c.keep),top=units(c.topup)
 let demands=0
 function player(index,joined){
  let wallet=0,rounds=0,plan=c.rounds,layout=null,delta=0,short=false,funded=false,invited=false,protectedStart=true
  for(let m=joined;m<months;m++){
   const id=(c.seed+Math.imul(index,0x9E3779B1)+Math.imul(m,0x243f6a89))|0
   if(m>joined&&growthRandom(id^0x5ca7a9bf)()*100>=c.retention){cash[m]+=wallet;break}
   const behaviour=growthRandom(id),spin=growthRandom(id^0x547fe8a1),rewards=growthRandom(id^0x171babc3)
   const layoutRoll=growthRandom(id^0x210b7c15),kind=behaviour()*100
   if(m===joined){
    invited=growthRandom(id^0x293d53a1)()*100<c.invited
    protectedStart=m>0||growthRandom(id^0x4824c703)()*100<c.newcomers
    if(c.mixed){
     short=kind>=c.passive&&kind<c.passive+c.casual
     const heavy=kind>=100-c.heavy
     plan=kind<c.passive?0:short?Math.round(c.rounds/2):heavy?c.rounds*2:c.rounds
     layout=heavy?3:short?0:1
    }
   }
   const step=short?Math.min(c.step,4):c.step,flight=units(cargo(stake,step,s.rates))
   const initial=m===joined&&plan?units(c.deposit):0,opening=wallet,prev=rounds
   const days=m===months-1?lastDays:30
   let added=0,taken=0,left=Math.round(c.days*days/30)
   wallet+=initial+(m===joined?units(c.gift):0)
   for(let day=0;day<days;day++){
    const claim=rewards()*100<c.claim,lucky=rewards()*100<s.extraChance
    if(claim)wallet+=units(s.daily+(lucky?s.extraDaily:0))
    const play=behaviour()*(days-day)<left
    if(play){
     left--
     for(let i=0;i<plan;i++){
      while(wallet<bet&&added<c.limit&&top){added++;wallet+=top}
      if(wallet<bet)break
      const mode=spin()*100,r=spin()
      const v=mode<c.upgrade?(r*q.size<q.threshold?win:loss):mode<c.upgrade+c.air?(r<flightChances[step]?flight:0):c.orbitPct&&layoutRoll()*100<c.orbitPct?orbit[Math.floor(r*12)]:pay[layout===null?Math.floor(r*48):layout*12+Math.floor(r*12)]
      rounds++
      wallet+=v-bet+(protectedStart&&rounds<=3?welcomeUnits(rounds,bet,v):0)
     }
    }
    if((claim||play&&plan)&&wallet>keep){taken+=wallet-keep;wallet=keep}
   }
   if(initial||added)funded=true
   active[m]+=Number(rounds>prev)
   const g=opening+initial+added*top-wallet-taken
   gross[m]+=g;delta+=g
   cash[m]+=taken+(m===months-1?wallet:0)
  }
  if(invited&&funded&&rounds>=p.minRounds)demands+=refPortion(delta,p.sharePct)
 }
 let last=Date.now()
 for(let run=0;run<R;run++){
  gross.fill(0);cash.fill(0);active.fill(0);demands=0
  for(let i=0;i<c.users;i++)player(run*c.users+i,0)
  for(const row of rows){
   const n=row.n
   if(n)for(let m=first;m<months;m++)player(m<10&&n<100?10000000+run*1000+m*100+n:30000000+run*8192+m*256+n,m)
   let all=true,b=0,totalCash=0
   for(let m=0;m<months;m++){
    const monthly=gross[m]-Math.round(cash[m]*c.fee/100)-units(c.cost*(m===months-1?lastDays:30)/30+(m>=first?n*c.pricePerUser:0)+(m===0?p.expenses:0))
    b+=monthly;totalCash+=cash[m]
    row.net[m]+=monthly/300;row.win[m]+=Number(monthly>0)
    if(monthly<=0)all=false
   }
   const f=Math.min(demands,refCap(b,p.budgetPct)),result=b/300-f
   row.all+=Number(all);row.end+=Number(result>0)
   row.profit+=result;row.fee+=f;row.surplus+=b/300;row.withdraw+=totalCash/300;row.active+=active[months-1]
   row.out.push(result)
  }
  if(progress&&Date.now()-last>60){await progress(run+1,R);last=Date.now()}
 }
 for(const row of rows){
  for(const key of ['profit','fee','surplus','withdraw','active'])row[key]/=R
  for(const key of ['all','end'])row[key]=row[key]*100/R
  row.win=row.win.map(v=>v*100/R)
  row.net=row.net.map(v=>v/R)
  row.out.sort((a,b)=>a-b)
  row.p05=row.out[Math.ceil(R*.05)-1]
  delete row.out
 }
 return {rows,first,months}
}

// Generated by node study-growth.mjs --snapshot
const growthSample={"settings":{"rate":94,"cap":80,"cashback":2,"radar":93,"daily":1,"extraDaily":1,"extraChance":20,"rates":[0,25,50,75,95,122,180,355],"weights":[1,1,1,1],"refPolicy":{"periodDays":180,"holdDays":30,"budgetPct":25,"sharePct":50,"delayHours":24,"minRounds":10,"dailyLimit":10,"expenses":0}},"params":{"maximum":45,"pricePerUser":0,"targetPct":95,"users":100,"retention":80,"runs":10000,"seed":4217,"days":10,"rounds":10,"stake":100,"deposit":2500,"gift":0,"topup":1000,"limit":2,"keep":2500,"claim":100,"fee":5,"cost":30000,"invited":100,"newcomers":100,"upgrade":50,"air":25,"multiple":2,"step":7,"orbitPct":0,"passive":10,"casual":30,"heavy":15,"mixed":0,"first":1},"model":{"rows":[{"n":0,"all":1.86,"end":94.69,"profit":33492.532135,"fee":8505.8981,"surplus":41998.430235,"withdraw":215825.2093,"active":32.8388,"net":[22388.063185,20858.313675,10851.865605,2752.78634,-3801.35608,-11051.24249],"win":[97.06,97.43,86.17,61.41,31.62,7.07],"p05":-778.6},{"n":1,"all":3.49,"end":97.05,"profit":38793.670145,"fee":9769.168,"surplus":48562.838145,"withdraw":226126.5351,"active":36.1959,"net":[22388.063185,21380.539215,11880.017875,4201.28266,-2053.047025,-9234.017765],"win":[97.06,97.65,87.99,66.92,39.22,11.46],"p05":4628.85},{"n":2,"all":6.36,"end":98.26,"profit":44102.910405,"fee":11064.7112,"surplus":55167.621605,"withdraw":236414.1699,"active":39.5664,"net":[22388.063185,21919.57459,12944.751865,5631.354705,-263.256475,-7452.866265],"win":[97.06,97.84,89.7,71.97,47.99,17.07],"p05":9704.85},{"n":3,"all":10.37,"end":99.05,"profit":49370.38569,"fee":12362.4714,"surplus":61732.85709,"withdraw":246739.3742,"active":42.9254,"net":[22388.063185,22442.486485,13992.255045,7070.09258,1494.455315,-5654.49552],"win":[97.06,98.01,90.96,76.92,55.66,24.21],"p05":14267.05},{"n":4,"all":16.15,"end":99.44,"profit":54605.093425,"fee":13662.0528,"surplus":68267.146225,"withdraw":257065.7655,"active":46.2972,"net":[22388.063185,22959.99278,15038.719135,8457.84392,3262.71955,-3840.192345],"win":[97.06,98.1,92.24,80.91,63.11,32.12],"p05":19043.95},{"n":5,"all":23.02,"end":99.73,"profit":59848.575725,"fee":14967.4631,"surplus":74816.038825,"withdraw":267374.1535,"active":49.6521,"net":[22388.063185,23481.416135,16073.952115,9916.58619,5005.39545,-2049.37425],"win":[97.06,98.3,93.38,84.25,69.37,40.45],"p05":24113},{"n":6,"all":30.71,"end":99.83,"profit":65099.99235,"fee":16277.27,"surplus":81377.26235,"withdraw":277728.893,"active":53.0109,"net":[22388.063185,24013.20209,17134.59959,11349.00723,6777.2864,-284.896145],"win":[97.06,98.47,94.39,87.23,75.66,48.51],"p05":28345},{"n":7,"all":38.4,"end":99.96,"profit":70360.58893,"fee":17590.901,"surplus":87951.48993,"withdraw":288067.5334,"active":56.3805,"net":[22388.063185,24550.919055,18159.7201,12792.51901,8530.507985,1529.760595],"win":[97.06,98.59,95.3,89.75,80.19,56.08],"p05":33287.3},{"n":8,"all":46.39,"end":99.96,"profit":75622.93421,"fee":18906.0444,"surplus":94528.97861,"withdraw":298374.5918,"active":59.7444,"net":[22388.063185,25079.82852,19185.043775,14217.116745,10309.515005,3349.41138],"win":[97.06,98.75,95.96,91.79,84.61,63],"p05":38138.9},{"n":9,"all":53.91,"end":99.97,"profit":80946.023435,"fee":20236.2403,"surplus":101182.263735,"withdraw":308627.9393,"active":63.1082,"net":[22388.063185,25616.93697,20225.680525,15670.3672,12083.153365,5198.06249],"win":[97.06,98.81,96.43,93.28,87.79,69.4],"p05":42608.85},{"n":10,"all":60.59,"end":99.99,"profit":86161.9267,"fee":21539.8853,"surplus":107701.812,"withdraw":318956.56,"active":66.4854,"net":[22388.063185,26132.5145,21244.02306,17121.90807,13840.24529,6975.057895],"win":[97.06,98.86,96.94,94.78,90.44,74.88],"p05":47620.55},{"n":11,"all":66.94,"end":100,"profit":91504.34761,"fee":22875.4693,"surplus":114379.81691,"withdraw":329192.7458,"active":69.859,"net":[22388.063185,26667.98716,22287.698615,18581.6217,15628.677335,8825.768915],"win":[97.06,98.95,97.42,95.9,92.57,79.88],"p05":52426.25},{"n":12,"all":72.77,"end":100,"profit":96845.96183,"fee":24210.872,"surplus":121056.83383,"withdraw":339443.0154,"active":73.2018,"net":[22388.063185,27184.20899,23352.70759,20079.535275,17411.8481,10640.47069],"win":[97.06,99.05,97.83,96.85,94.41,83.94],"p05":57545.3},{"n":13,"all":77.28,"end":100,"profit":102136.732795,"fee":25533.5683,"surplus":127670.301095,"withdraw":349698.8561,"active":76.5417,"net":[22388.063185,27733.72858,24383.341315,21517.12126,19195.805655,12452.2411],"win":[97.06,99.13,98.05,97.56,95.91,87.21],"p05":62328.6},{"n":14,"all":81.05,"end":100,"profit":107480.643525,"fee":26869.5418,"surplus":134350.185325,"withdraw":359957.8235,"active":79.9091,"net":[22388.063185,28266.17639,25423.55606,22963.91059,20982.79741,14325.68169],"win":[97.06,99.27,98.37,98.1,96.88,89.71],"p05":67523.7},{"n":15,"all":84.3,"end":100,"profit":112748.839015,"fee":28186.5911,"surplus":140935.430115,"withdraw":370272.9237,"active":83.2773,"net":[22388.063185,28766.739195,26463.38293,24413.498335,22744.134445,16159.612025],"win":[97.06,99.3,98.58,98.39,97.74,92.21],"p05":72747.85},{"n":16,"all":86.61,"end":100,"profit":118017.769015,"fee":29503.8205,"surplus":147521.589515,"withdraw":380586.2957,"active":86.6542,"net":[22388.063185,29298.959015,27490.235225,25837.56707,24475.58836,18031.17666],"win":[97.06,99.4,98.74,98.68,98.39,93.67],"p05":77760.65},{"n":17,"all":88.91,"end":100,"profit":123345.97913,"fee":30835.8705,"surplus":154181.84963,"withdraw":390848.6194,"active":90.0338,"net":[22388.063185,29819.775485,28527.42995,27279.74492,26266.458815,19900.377275],"win":[97.06,99.4,99.02,99,98.82,95.08],"p05":82328},{"n":18,"all":90.7,"end":100,"profit":128616.60544,"fee":32153.5361,"surplus":160770.14154,"withdraw":401147.8652,"active":93.3858,"net":[22388.063185,30334.91768,29563.62831,28707.9087,28038.93624,21736.687425],"win":[97.06,99.46,99.21,99.18,99.13,96.3],"p05":87008.6},{"n":19,"all":92.14,"end":100,"profit":133868.905635,"fee":33466.6076,"surplus":167335.513235,"withdraw":411438.7493,"active":96.753,"net":[22388.063185,30840.563595,30582.965185,30173.50076,29788.426615,23561.993895],"win":[97.06,99.5,99.32,99.42,99.42,97.28],"p05":91591.9},{"n":20,"all":93.33,"end":100,"profit":139104.15391,"fee":34775.4217,"surplus":173879.57561,"withdraw":421765.4518,"active":100.1247,"net":[22388.063185,31357.652585,31634.240875,31620.16137,31538.26783,25341.189765],"win":[97.06,99.55,99.49,99.57,99.58,97.97],"p05":96874.5},{"n":21,"all":94.05,"end":100,"profit":144337.78189,"fee":36083.8246,"surplus":180421.60649,"withdraw":432084.9462,"active":103.4995,"net":[22388.063185,31878.17201,32673.65808,33054.728475,33288.30878,27138.67596],"win":[97.06,99.57,99.56,99.65,99.65,98.46],"p05":102102.25},{"n":22,"all":94.76,"end":100,"profit":149624.61032,"fee":37405.5344,"surplus":187030.14472,"withdraw":442358.4336,"active":106.8748,"net":[22388.063185,32413.241655,33669.19243,34512.837445,35082.621415,28964.18859],"win":[97.06,99.62,99.61,99.71,99.75,98.9],"p05":107074.75},{"n":23,"all":95.2,"end":100,"profit":154885.323,"fee":38720.7106,"surplus":193606.0336,"withdraw":452649.968,"active":110.2316,"net":[22388.063185,32943.79762,34697.89041,35938.864155,36840.936205,30796.482025],"win":[97.06,99.65,99.68,99.79,99.81,99.13],"p05":111537.7},{"n":24,"all":95.6,"end":100,"profit":160113.29283,"fee":40027.7042,"surplus":200140.99703,"withdraw":462983.4314,"active":113.5966,"net":[22388.063185,33450.126655,35768.05546,37346.879695,38588.48703,32599.385005],"win":[97.06,99.66,99.71,99.89,99.85,99.36],"p05":116280.45},{"n":25,"all":95.9,"end":100,"profit":165334.425195,"fee":41332.9809,"surplus":206667.406095,"withdraw":473332.7561,"active":116.9629,"net":[22388.063185,33972.400715,36787.50233,38774.570705,40348.293905,34396.575255],"win":[97.06,99.7,99.78,99.92,99.87,99.51],"p05":120915.55},{"n":26,"all":96.12,"end":100,"profit":170676.762825,"fee":42668.5754,"surplus":213345.338225,"withdraw":483620.7255,"active":120.3336,"net":[22388.063185,34498.6933,37847.45292,40228.387955,42160.706395,36222.03447],"win":[97.06,99.72,99.78,99.95,99.93,99.63],"p05":126552.35},{"n":27,"all":96.43,"end":100,"profit":175935.144215,"fee":43983.168,"surplus":219918.312215,"withdraw":493947.3217,"active":123.7046,"net":[22388.063185,35015.75094,38905.548755,41656.76176,43920.631245,38031.55633],"win":[97.06,99.79,99.8,99.98,100,99.75],"p05":131376.05},{"n":28,"all":96.56,"end":100,"profit":181177.98312,"fee":45293.8776,"surplus":226471.86072,"withdraw":504268.5136,"active":127.0638,"net":[22388.063185,35534.02711,39920.734015,43113.930555,45700.504795,39814.60106],"win":[97.06,99.81,99.84,100,100,99.81],"p05":136311.7},{"n":29,"all":96.66,"end":100,"profit":186433.29779,"fee":46607.7017,"surplus":233040.99949,"withdraw":514570.2862,"active":130.4228,"net":[22388.063185,36053.510165,40932.98779,44553.183,47479.238265,41634.017085],"win":[97.06,99.84,99.87,100,100,99.85],"p05":141220.6},{"n":30,"all":96.65,"end":100,"profit":191709.736515,"fee":47926.8168,"surplus":239636.553315,"withdraw":524872.1397,"active":133.7885,"net":[22388.063185,36585.72251,41951.42173,45968.93274,49263.16381,43479.24934],"win":[97.06,99.84,99.87,100,100,99.85],"p05":146048.75},{"n":31,"all":96.75,"end":100,"profit":196953.179535,"fee":49237.6748,"surplus":246190.854335,"withdraw":535219.5673,"active":137.1545,"net":[22388.063185,37091.827635,42988.65258,47392.768845,51015.278675,45314.263415],"win":[97.06,99.86,99.92,100,100,99.88],"p05":151085.45},{"n":32,"all":96.82,"end":100,"profit":202214.97792,"fee":50553.134,"surplus":252768.11192,"withdraw":545510.3696,"active":140.5101,"net":[22388.063185,37620.24371,43994.99393,48832.64539,52799.807565,47132.35814],"win":[97.06,99.89,99.94,100,99.99,99.91],"p05":155985.7},{"n":33,"all":96.84,"end":100,"profit":207465.415685,"fee":51865.7387,"surplus":259331.154385,"withdraw":555819.1863,"active":143.869,"net":[22388.063185,38145.16877,45035.94839,50285.37263,54566.5945,48910.00691],"win":[97.06,99.89,99.93,100,99.99,99.95],"p05":161164.9},{"n":34,"all":96.86,"end":100,"profit":212766.228375,"fee":53190.9379,"surplus":265957.166275,"withdraw":566094.9845,"active":147.2412,"net":[22388.063185,38659.37318,46070.21686,51734.56618,56387.8875,50717.05937],"win":[97.06,99.9,99.94,100,100,99.94],"p05":165614.75},{"n":35,"all":96.9,"end":100,"profit":217981.59577,"fee":54494.78,"surplus":272476.37577,"withdraw":576431.8326,"active":150.5908,"net":[22388.063185,39192.74807,47102.560555,53168.275255,58128.54042,52496.188285],"win":[97.06,99.91,99.96,100,100,99.96],"p05":170114.45},{"n":36,"all":96.94,"end":100,"profit":223217.215755,"fee":55803.6854,"surplus":279020.901155,"withdraw":586729.9989,"active":153.9528,"net":[22388.063185,39714.12356,48133.004005,54598.073765,59924.862515,54262.774125],"win":[97.06,99.89,99.98,100,100,100],"p05":174526.95},{"n":37,"all":96.98,"end":100,"profit":228461.59321,"fee":57114.7847,"surplus":285576.37791,"withdraw":597045.9258,"active":157.3249,"net":[22388.063185,40240.079575,49170.31264,56037.258905,61687.99435,56052.669255],"win":[97.06,99.92,99.99,100,100,100],"p05":179868.6},{"n":38,"all":96.98,"end":100,"profit":233748.263955,"fee":58436.451,"surplus":292184.714955,"withdraw":607340.8429,"active":160.7026,"net":[22388.063185,40782.825255,50215.05873,57456.37353,63458.92522,57883.469035],"win":[97.06,99.92,99.99,100,100,100],"p05":184528.55},{"n":39,"all":97,"end":100,"profit":239025.454655,"fee":59755.7407,"surplus":298781.195355,"withdraw":617630.1949,"active":164.065,"net":[22388.063185,41315.509335,51265.37055,58886.352065,65236.752705,59689.147515],"win":[97.06,99.93,100,100,100,100],"p05":190040.55},{"n":40,"all":96.99,"end":100,"profit":244310.327245,"fee":61076.9626,"surplus":305387.289845,"withdraw":627948.5811,"active":167.4363,"net":[22388.063185,41857.044575,52309.435695,60336.790085,67011.573185,61484.38312],"win":[97.06,99.92,100,100,100,100],"p05":194652.7},{"n":41,"all":97,"end":100,"profit":249547.15972,"fee":62386.1678,"surplus":311933.32752,"withdraw":638301.4976,"active":170.803,"net":[22388.063185,42388.471915,53336.71162,61782.78527,68759.150675,63278.144855],"win":[97.06,99.93,100,100,100,100],"p05":199385.35},{"n":42,"all":97,"end":100,"profit":254831.7144,"fee":63707.3064,"surplus":318539.0208,"withdraw":648577.504,"active":174.1633,"net":[22388.063185,42906.24434,54345.90511,63249.10194,70515.7106,65133.995625],"win":[97.06,99.93,100,100,100,100],"p05":204733.2},{"n":43,"all":97.01,"end":100,"profit":260043.03095,"fee":65010.1428,"surplus":325053.17375,"withdraw":658926.025,"active":177.5361,"net":[22388.063185,43413.53128,55365.864435,64673.49856,72254.198935,66958.017355],"win":[97.06,99.94,100,100,100,100],"p05":209437.85},{"n":44,"all":97.01,"end":100,"profit":265297.613365,"fee":66323.7868,"surplus":331621.400165,"withdraw":669237.1427,"active":180.8885,"net":[22388.063185,43946.66234,56412.34994,66128.08463,73997.75515,68748.48492],"win":[97.06,99.95,100,100,100,100],"p05":214240.15},{"n":45,"all":97,"end":100,"profit":270548.361545,"fee":67636.4782,"surplus":338184.839745,"withdraw":679538.3431,"active":184.2531,"net":[22388.063185,44451.714825,57433.0064,67575.870705,75757.95473,70578.2299],"win":[97.06,99.94,100,100,100,100],"p05":219620.45}],"first":1,"months":6}}



const growNumber=v=>Math.round(v).toLocaleString('ru-RU')
const growPct=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2})+'%'
function growthResult(m,c,n){
 const r=m.rows[n],hit=m.rows.find(v=>v.all>=c.targetPct)
 const high=Math.max(1,...r.net.map(Math.abs))
 const metric=(t,v,d)=>`<div>${t}<strong>${v}</strong><small>${d}</small></div>`
 return `<div class="growTarget"><div><span>Цель · ${c.targetPct}% серий без убыточных месяцев</span>
 <h3>${hit?'Порог — '+hit.n+' новых в месяц':'Цель не достигнута до '+c.maximum+' новых в месяц'}</h3></div>
 <button type="button" data-grow="threshold" ${hit?'':'disabled'}>Показать порог</button></div>
 <div class="bookLead">
 ${metric('Все месяцы в плюсе',growPct(r.all),growNumber(c.runs)+' прогонов')}
 ${metric('В плюсе за срок',growPct(r.end),'Играют к концу · '+growNumber(r.active))}
 ${metric('Итог площадки',growNumber(r.profit),'Нижние 5% · '+growNumber(r.p05))}
 ${metric('Реферерам',growNumber(r.fee),'До наград · '+growNumber(r.surplus))}
 </div>
 <div class="bookSection"><h3>Результат по месяцам до наград</h3>
 <div class="growLines">${r.net.map((v,i)=>`<div><span>${i+1} мес.</span><div><i style="left:${50+Math.min(0,v)/high*50}%;width:${Math.abs(v)/high*50}%;background:${v<0?'#ff957e':'#77ddba'}"></i></div><b>${growNumber(v)}</b><span>${growPct(r.win[i])}</span></div>`).join('')}</div>
 <p>Справа — доля прибыльных прогонов месяца. Порог — первое число новичков, при котором все месяцы одновременно прибыльны в заданной доле прогонов.</p>
 <p>За период привлечено ${growNumber(n*(m.months-m.first))} профилей. Затраты на привлечение — ${growNumber(n*(m.months-m.first)*c.pricePerUser)}. Игроки вывели с остатками ${growNumber(r.withdraw)} мон.</p></div>`
}
const growRead=form=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]))
const growKey=(s,c)=>JSON.stringify([growthSettings(s),Object.values(c)])
function growthPanel(storage,notify){
 let c={...growthDefaults},n=25,selected=1,cache=null,job=0
 const slot=()=> 'air-growth-'+selected
 function lookup(s,c){
  const k=growKey(s,c)
  if(cache?.key===k)return cache.model
  if(k===growKey(growthSample.settings,growthSample.params))return growthSample.model
 }
 function view(s,portable){
  const fields=keys=>keys.map(k=>{
   const [,title,,min,max]=growthFields.find(v=>v[0]===k)
   return `<label>${title}<input type="number" step="1" min="${min}" max="${max}" required inputmode="numeric" name="${k}" value="${c[k]}"></label>`
  }).join('')
  const pick=(k,label,a,b)=>`<label>${label}<select name="${k}"><option value="0" ${!c[k]?'selected':''}>${a}</option><option value="1" ${c[k]?'selected':''}>${b}</option></select></label>`
  const p=s.refPolicy,model=lookup(s,c)
  const threshold=model?.rows.find(r=>r.all>=c.targetPct)
  const detail=(label,list)=>`<details><summary>${label}</summary><div class="fields">${fields(list)}</div></details>`
  n=Math.min(n,c.maximum)
  return `<section class="bookForm growthPanel tuning">
  <div class="bookTitle"><h2>Привлечение игроков</h2><button data-a="tab-${portable?5:9}" type="button">Правила рефералов</button></div>
  <div class="bookNote">Один период · ${p.periodDays} дн. · до ${p.sharePct}% потери · лимит ${p.budgetPct}% чистой прибыли · холд ${p.holdDays} дн.</div>
  <div class="growQuick"><b id="growthHint">${threshold?'Порог · '+threshold.n+' новичков в месяц при цели '+c.targetPct+'%':'Настройте сценарий'}</b><button type="button" data-grow="compact">Свернуть параметры</button></div>
  <form class="growForm" data-form="growth">
  <fieldset><div class="fields">${pick('mixed','Аудитория','Регулярные','Смешанная') }${pick('first','Привлекать с','Первого месяца','Второго месяца')}${fields(['users','retention','pricePerUser','maximum','targetPct','runs'])}</div>
  ${detail('Взносы, выводы и затраты',['deposit','gift','topup','limit','keep','fee','cost','invited'])}
  ${detail('Раунды и режимы',['days','rounds','stake','claim','upgrade','air','multiple','step','orbitPct','newcomers','seed'])}
  ${detail('Состав смешанной аудитории',['passive','casual','heavy'])}
  <p>Оставшаяся доля смешанной аудитории играет в обычном темпе. Бонусы и коэффициенты берутся из настроек игр. Затраты на период из рефералов (${growNumber(p.expenses)}) учитываются один раз сверх месячных расходов.</p>
  <div class="growActions"><select id="growthSlot" aria-label="Сценарий">${[1,2,3].map(i=>`<option value="${i}" ${i===selected?'selected':''}>Сценарий ${i}</option>`).join('')}</select>
  <button type="button" data-grow="save">Сохранить</button><button type="button" data-grow="load">Загрузить</button><button type="button" data-grow="reset">Сбросить</button>
  <button class="primary" type="submit">Рассчитать</button></div></fieldset>
  <div class="growActions"><output id="growStatus" role="status">${model?'Расчёт готов · '+growNumber(c.runs)+' прогонов':'Нажмите «Рассчитать» для новых параметров'}</output><button type="button" data-grow="cancel" hidden>Остановить</button></div>
  </form>
  <div id="growDisplay" class="book" ${model?'':'hidden'}>
  <div class="bookTitle"><label for="growN">Новых профилей в месяц &nbsp;<b id="growValue">${n}</b></label><button type="button" data-grow="export">Скачать CSV</button></div>
  <input id="growN" type="range" min="0" max="${c.maximum}" value="${n}">
  <div id="growResults">${model?growthResult(model,c,n):''}</div>
  <p>Одна строка графика — 30 дней или остаток срока. На закрытии все выводят остатки, выплата реферерам учитывается полностью, включая ожидание холда. Задержка и лимит выдачи влияют на сроки получения. Сценарии сохраняются в этом браузере, они не меняют правила игр. Прогноз не гарантирует прибыль.</p></div>
  </section>`
 }
 function update(s,form){
  const model=lookup(s,c)
  const box=document.querySelector('#growDisplay')
  box.hidden=!model
  const threshold=model?.rows.find(v=>v.all>=c.targetPct)
  document.querySelector('#growthHint').textContent=threshold?'Порог · '+threshold.n+' новичков в месяц при цели '+c.targetPct+'%':model?'Цель не достигнута':'Настройте сценарий'
  if(!model)return
  const range=document.querySelector('#growN')
  range.max=c.maximum;range.value=n=Math.min(c.maximum,n)
  document.querySelector('#growValue').textContent=n
  document.querySelector('#growResults').innerHTML=growthResult(model,c,n)
 }
 function input(s,x){
  if(x.id==='growN'){n=+x.value;update(s);return true}
  if(!x.closest('[data-form=growth]'))return false
  if(x.id==='growthSlot'){selected=+x.value;return true}
  document.querySelector('#growDisplay').hidden=true
  document.querySelector('#growthHint').textContent='Параметры изменены'
  document.querySelector('#growStatus').textContent='Параметры изменены. Пересчитайте прогноз.'
  return true
 }
 function params(form){
  const raw=growRead(form)
  return Object.fromEntries(Object.keys(growthDefaults).map(k=>[k,raw[k]]))
 }
 async function calculate(s,form){
  const id=++job,config=params(form)
  const output=form.querySelector('output'),stop=form.querySelector('[data-grow=cancel]')
  form.querySelector('fieldset').disabled=true;stop.hidden=false
  document.querySelector('#growDisplay').hidden=true
  output.textContent='Подготовка расчёта…'
  try{
   const model=await growthStudy(s,config,async(i,total)=>{
    if(!form.isConnected||id!==job)throw Error('Расчёт остановлен')
    output.textContent='Прогоны · '+growNumber(i)+' / '+growNumber(total)
    await new Promise(resolve=>setTimeout(resolve,0))
   })
   if(id!==job||!form.isConnected)throw Error('Расчёт остановлен')
   c=config
   cache={key:growKey(s,c),model}
   update(s)
   output.textContent='Готово · '+growNumber(c.runs)+' прогонов'
  }catch(e){output.textContent=e.message}
  finally{form.querySelector('fieldset').disabled=false;stop.hidden=true}
 }
 function action(k,s,refresh){
  const form=document.querySelector('[data-form=growth]')
  const model=lookup(s,c)
  if(k==='compact'){
   const fields=form.querySelector('fieldset')
   fields.hidden=!fields.hidden
   document.querySelector('[data-grow=compact]').textContent=fields.hidden?'Развернуть параметры':'Свернуть параметры'
   return
  }
  if(k==='cancel'){job++;return}
  if(k==='threshold'&&model){n=model.rows.find(r=>r.all>=c.targetPct)?.n??n;update(s);return}
  if(k==='save'){
   if(!form.reportValidity())return
   try{storage.setItem(slot(),JSON.stringify(params(form)));notify('Сценарий '+selected+' сохранён')}catch{notify('Не удалось сохранить сценарий')}
  }
  if(k==='load'||k==='reset'){
   try{
    const raw=k==='reset'?growthDefaults:JSON.parse(storage.getItem(slot()))
    if(!raw||Object.keys(growthDefaults).some(key=>!Number.isSafeInteger(raw[key])))throw Error()
    c=Object.fromEntries(Object.keys(growthDefaults).map(key=>[key,raw[key]]))
    n=Math.min(25,c.maximum);refresh()
   }catch{notify('В этой ячейке нет сохранённого сценария')}
  }
  if(k==='export'&&model){
   const rows=[['Новых в месяц','Все месяцы в плюсе %','Прибыльный период %','До наград','Реферерам','Прибыль','P05','Выводы с остатками','Играют к концу',...model.rows[0].net.map((_,i)=>'До наград М'+(i+1))],...model.rows.map(r=>[r.n,r.all,r.end,r.surplus,r.fee,r.profit,r.p05,r.withdraw,r.active,...r.net]),[],...Object.entries(c),...Object.entries(s.refPolicy)]
   const csv=rows.map(row=>row.map(v=>typeof v==='number'?String(+v.toFixed(4)).replace('.',','):v).join(';')).join('\r\n')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
   a.download='air-grade-growth.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
 }
 return {view,input,calculate,action}
}



const providers={steam:'Steam',telegram:'Telegram',google:'Google'}
const insignia={
 steam:'<circle cx="12" cy="12" r="11.5" fill="#204866"/><g fill="none" stroke="white" stroke-width="1.5"><circle cx="16" cy="8" r="4.3"/><circle cx="16" cy="8" r="2.1"/><circle cx="8.5" cy="16.5" r="3.2"/><path d="M1 13l8 3.5M11.5 8.5l-3.6 5M16 12.5l-4.7 4" stroke-width="2.5"/></g>',
 telegram:'<circle cx="12" cy="12" r="11.5" fill="#269fdb"/><path fill="#fff" d="M5 11.6l13-5.1q1.1-.4.8 1l-2.1 10.1q-.2 1.1-1.3.4l-4.2-3.2q-.8-.5 0-1.2l4.7-4.4q.4-.5-.3-.2l-6.7 4.2q-.6.3-1.2.1l-2.6-.8q-1-.4-.1-.9"/>',
 google:'<path fill="#4285F4" d="M23 12.3q0-1.1-.2-2H12v4.3h6.2a5.4 5.4 0 0 1-2.3 3.5v2.8h3.7q3.4-3.1 3.4-8.6"/><path fill="#34A853" d="M12 23.5q4.7 0 7.6-2.6l-3.7-2.8q-1.6 1-3.9 1a7 7 0 0 1-6.6-4.8H1.6V17A11.5 11.5 0 0 0 12 23.5"/><path fill="#FBBC05" d="M5.4 14.3a7 7 0 0 1 0-4.6V7H1.6a11.5 11.5 0 0 0 0 10z"/><path fill="#EA4335" d="M12 .5A11.5 11.5 0 0 0 1.6 7l3.8 2.7a7 7 0 0 1 6.6-4.8q2.7 0 4.5 1.8l3.3-3.2Q16.6.5 12 .5"/>'
}
function providerMark(name){
 return '<svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">'+insignia[name]+'</svg>'
}
function playerKind(s){
 return s.portable?'Демопрофиль':s.auth?.signedIn?'Выполнен вход':'Гостевой профиль'
}
function playerEditor(s,{esc,image}){
 const avatar=s.player.avatar??11
 const ids=[...new Set([avatar,11,10,63,59,25,65,56,84,118,127,203,269])]
 return `<form data-form="profile" class="playerForm">
 <label>Имя игрока<input name="name" required minlength="2" maxlength="20" value="${esc(s.player.name)}" autocomplete="nickname"></label>
 <fieldset><legend>Аватар</legend><div class="avatars">${ids.map(i=>`<label title="${esc(s.items[i].name)}"><input type="radio" name="avatar" value="${i}" ${avatar===i?'checked':''}>${image(i)}</label>`).join('')}</div></fieldset>
 ${s.portable?'':'<label class="showName"><input type="checkbox" name="showName" '+(s.referral?.showName?'checked':'')+'> Показывать мой ник в общей ленте за последние сутки</label>'}
 <button class="primary">Сохранить</button></form>`
}
function landscape(){
 return `<svg class="skyline" aria-hidden="true" viewBox="0 0 1280 270" preserveAspectRatio="xMidYMid slice">
 <defs>
 <linearGradient id="passSky" x2="0" y2="1"><stop stop-color="#1f4059"/><stop offset=".48" stop-color="#729ca8"/><stop offset=".72" stop-color="#f8b989"/><stop offset="1" stop-color="#b95e47"/></linearGradient>
 <linearGradient id="mist" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#0e1e2c"/><stop offset=".31" stop-color="#112437" stop-opacity=".85"/><stop offset=".63" stop-color="#102435" stop-opacity="0"/><stop offset="1" stop-color="#0d1d2c" stop-opacity=".88"/></linearGradient>
 <pattern id="trees" width="38" height="65" patternUnits="userSpaceOnUse"><path d="M7 64V40L0 44l5-12H2L7 16l5 16h-3l6 12-6-4v24M24 64V37l-9 5 7-15h-5l7-21 7 21h-5l8 16-8-6v27" fill="#112735"/></pattern>
 </defs>
 <path fill="url(#passSky)" d="M0 0h1280v270H0z"/>
 <circle cx="778" cy="120" r="69" fill="#ffb787" opacity=".14"/><circle cx="778" cy="120" r="48" fill="#ffd7a6"/>
 <path d="M460 84h165l43 5H523Zm344 5h118l83-9H884Zm-210 37h149l-21 4h-90Z" fill="#ffe1c1" opacity=".45"/>
 <path d="M0 95L235 70 427 156 590 59 688 132 719 122 793 170 879 103 978 120 1034 42 1280 132V270H0Z" fill="#557689"/>
 <path d="M450 143L590 59l98 73-64-30-10 7-27-19-22 25-2-22Zm350 26 79-66 49 9-45 3-13 18-3-10Z" fill="#c6d6d1"/>
 <path d="M0 113L288 46 502 146 580 161 628 143 782 211 946 123 1020 87 1082 57 1280 108V270H0Z" fill="#345568"/>
 <path d="M0 180L418 109 651 198 701 190 786 217 983 152 1084 128 1280 105V270H0Z" fill="#213f52"/>
 <path d="M0 270V180l380-39 202 45 175 60 162-37 240-86 121 18v129" fill="#112735"/>
 <path d="M0 215h635l95 55H0Zm890 0h390v55H850Z" fill="url(#trees)"/>
 <path d="M0 0h1280v270H0z" fill="url(#mist)"/>
 <g class="flyby" fill="#142a3a" transform="translate(693 69) rotate(-13)"><path d="M-104 1h95" stroke="#ffe5ce" stroke-width="1" opacity=".5"/><path d="M-25-3l5-9 4 1 1 8 15-1-8-15 5-1L9-4h13l9 4-9 3H9L-4 18l-5-1L0 3l-15-1-3 6-4-1z"/></g></svg>`
}
function playerView(s,ui,view,game){
 const {esc,btn,icon,image,cost,num,tier,gradeClass,events,games}=ui
 const p=s.player,route=s.portable?'#/':'/'
 const all=[...s.inventory].sort((a,b)=>b.price-a.price||a.id-b.id)
 const featured=all.find(x=>x.id===p.pin)??all[0]
 const total=all.reduce((a,x)=>a+x.price,0)
 const rows=settledStats(s.events)
 const rounds=rows.reduce((a,r)=>a+r.rounds,0)
 const byGame=all.filter(x=>!game||s.items[x.item].game===games[game])
 const tile=x=>{
  const it=s.items[x.item]
  return btn('piece-'+x.id,`<div class="art">${image(x.item,true)}</div><span class="game">${it.game} ${p.pin===x.id?'★':''}</span>${tier(it)}<span class="iname">${esc(it.name)}</span>${cost(x.price)}`,'card'+gradeClass(it),'title="'+esc(it.name)+'"')
 }
 const tabs=['Предметы · '+all.length,'Раунды','История']
 const auth=s.auth
 const collection=`<div class="collectionTools"><h2>Инвентарь</h2><select aria-label="Игра" id="shelfGame">${games.map((n,i)=>'<option value="'+i+'" '+(game===i?'selected':'')+'>'+n+'</option>').join('')}</select></div>
 <div class="shelf">${byGame.map(tile).join('')}</div>${!byGame.length?'<p>В этом разделе пока нет предметов.</p>':''}`
 const performance=`<h2>Раунды · ${rounds}</h2><p>Завершённые игры среди последних ${s.events.length} событий. В итог входят предметы, кешбэк и стартовая защита.</p>
 ${rows.map((r,i)=>`<div class="modeLine">${icon(['up','plane','target'][i])}<b>${r.label}<small>Раундов · ${r.rounds}</small></b><span>Вход ${cost(r.staked)}</span><span>Итог <strong class="${r.profit>0?'low':'gain'}">${num(-r.profit||0)}</strong></span></div>`).join('')}`
 return `<section class="passport">
 <div class="passCover">${landscape()}
 <div class="identity"><button class="portrait" data-a="editplayer" aria-label="Изменить аватар">${image(p.avatar??11)}</button>
 <div><small>${playerKind(s)} · ID ${p.id}</small><h1>${esc(p.name)}</h1>${btn('editplayer','Изменить профиль','editPlayer')}</div></div>
 ${featured?`<button class="trophy${gradeClass(s.items[featured.item])}" data-a="piece-${featured.id}">${image(featured.item)}<span><small>${p.pin===featured.id?'На витрине':'Самое ценное'}</small><b>${esc(s.items[featured.item].name)}</b>${cost(featured.price)}</span></button>`:''}</div>
 <div class="passStrip"><div>Баланс${cost(p.balance)}</div><div>Инвентарь${cost(total)}</div><div>Защита<strong>${Math.max(0,3-p.rounds)} из 3</strong></div><a href="${route}rewards">${icon('gift',18)}Награды</a></div>
 <div class="passLayout"><div class="locker">
 <div class="passTabs">${tabs.map((t,i)=>btn('shelf-'+i,t,view===i?'chosen':'','aria-pressed="'+(view===i)+'"')).join('')}</div>
 ${view===0?collection:view===1?performance:events(s.events)}</div>
 <section class="connections"><h2>${auth?.signedIn?'Способы входа':'Вход в профиль'}</h2>
 <p>${s.portable?'Этот демопрофиль сохранён в браузере. Вход через внешние аккаунты доступен на сервере.':auth.signedIn?(auth.linked.length===3?'Все три способа входа подключены.':'Здесь можно привязать дополнительные аккаунты для входа.'):'При первом входе сохраним гостевой прогресс. Если вы уже входили, откроем ваш прежний профиль.'}</p>
 ${Object.entries(providers).map(([k,label])=>{
  const linked=auth?.linked.includes(k)
  const ready=auth?.available[k]&&!linked
  return `<button class="provider" data-a="connect-${k}" ${ready?'':'disabled'}>${providerMark(k)}${label}<span>${linked?'Подключён':ready?(auth.signedIn?'Привязать':'Войти')+' ↗':s.portable?'Только на сервере':'Не настроен'}</span></button>`
 }).join('')}
 ${s.portable?'':auth.signedIn?btn('playerout','Выйти из аккаунта','leaveAccount'):'<details><summary>Вход NorthFox</summary><form data-form="player-login"><label>Пароль<input type="password" name="password" autocomplete="current-password" required></label><button>Войти</button></form></details>'}
 <a class="inviteLink" href="${route}referrals">${icon('crew',20)}Пригласить друзей <b>до ${s.rules.refPolicy?.sharePct??50}%</b></a>
 <a class="passAdmin" href="${route}admin">${icon('shield',17)}${s.portable?'Демо-админка':'Админ-панель'}</a></section></div></section>`
}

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
function sky(canvas,step,from=step,ending='',seed=0){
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

// Reusable struck coin. Edge notches and facets remain sharp at 16 px.
const mint=`<svg width="0" height="0" class="defs" aria-hidden="true"><defs>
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
const coin='<i class="coin" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mint"/></svg></i>'
function instrument(odds){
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
async function spin(result,fast,audio){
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



const bytes=t=>new TextEncoder().encode(t)
async function verify(d){
 if(![1,2].includes(d.version??1))return false
 const {mode,client,nonce,secret,commitment,ticket}=d.proof
 const raw=await crypto.subtle.digest('SHA-256',bytes(secret))
 if(Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('')!==commitment)return false
 const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const size=mode==='daily'?100:mode==='radar'?12:mode==='upgrade'?(d.version===2?d.price*100:10000):sum(d.weights)
 let result=null
 for(let i=0;result===null;i++){
  const block=await crypto.subtle.sign('HMAC',key,bytes(message(mode,client,nonce,i)))
  result=sample(new Uint8Array(block),size)
 }
 if(result!==ticket)return false
 if(mode==='daily'){
  if(![d.daily,d.extraDaily,d.extraChance].every(Number.isInteger)||d.daily<1||d.daily>100000||d.extraDaily<0||d.extraDaily>100000||d.extraChance<0||d.extraChance>100)return false
  const calculated=dailyPrize(d.proof,d)
  return d.version===2&&d.payout===calculated.payout&&d.extra===calculated.extra
 }
 if(d.slot!==undefined||d.rebate!==undefined){
  if(!Number.isInteger(d.slot)||d.slot<0||d.slot>3||withWelcome(d,d.slot).rebate!==d.rebate)return false
 }
 if(mode==='radar'){
  if(!validArray(d.centers))return false
  const o=echo(d.centers,ticket,d.stake,d.radar,d.version??1)
  return d.hits===o.hits&&d.payout===o.payout
 }
 if(mode==='flight'){
  const stop=failure(ticket,d.weights)
  return d.commitment===commitment&&d.stop===stop&&d.step>=1&&d.step<=7&&d.step<=stop&&d.lost===(stop===d.step)&&d.payout===(d.lost?0:cargo(d.stake,d.step,d.rates,d.version??1))
 }
 const q=quote(d.stake,d.price,d)
 if(mode!=='upgrade'||!q.valid)return false
 if(d.version===2){
  const expected=upgradeResult(d.proof,d.stake,d.price,{...d,cashback:d.percent})
  return ['odds','threshold','size','roll','win','cashback'].every(k=>d[k]===expected[k])
 }
 const odds=Math.min(d.cap*100,Math.floor(d.stake*d.rate*100/d.price))
 return odds===d.odds&&ticket===d.roll&&d.win===(ticket<odds)&&d.cashback===(d.win?0:Math.floor(refund(d.stake,d.percent)))
}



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
const radarState={centers:[0,4,8],active:0,stake:100}
function tune(action,n){
 if(action==='antenna')radarState.active=n
 if(action==='orbit'){radarState.centers=['orbit',isOrbit(radarState.centers)?radarState.centers[1]:radarState.centers[0]];return}
 if(action==='sector'&&isOrbit(radarState.centers)){radarState.centers[1]=n;return}
 if(action==='sector'){
  radarState.centers[radarState.active]=n
  radarState.active=(radarState.active+1)%3
 }
 if(action==='pattern'){radarState.centers=[...presets[n]];radarState.active=0}
}
const radarHelp='<p>Выберите антенну A, B или C и нажмите на сектор. Каждая антенна ловит сигнал в выбранном секторе и двух соседних. Цветные дуги показывают покрытие.</p><p>Маяк с равной вероятностью появляется в одном из 12 секторов. Совпадение нескольких антенн увеличивает выплату. При промахе действует только доступная стартовая защита. Суммы в таблице уже включают вход.</p><p>Орбита работает без антенн. Нажмите на призовой сектор. Три противоположных сектора дают промах, восемь возвращают вход. Все 12 равновероятны.</p>'
const names=['Охват','Баланс','Фокус','В точку']
function radarView(s,cost,btn,icon,events){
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
function updatePay(s,cost){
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
async function scan(d,fast){
 const g=document.querySelector('#scan'),angle=720+30*d.proof.ticket
 if(!g||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const animation=g.animate([{transform:'rotate(0deg)'},{transform:'rotate('+angle+'deg)'}],{duration:fast?420:1900,easing:'cubic-bezier(.18,.42,.25,1)',fill:'forwards'})
 await animation.finished
 document.querySelector('#coverage').textContent='№'+code(d.proof.ticket)
 document.querySelector('[data-a="sector-'+d.proof.ticket+'"] .slice').style.fill=d.hits?'#369f73':'#a54a3c'
 await new Promise(resolve=>setTimeout(resolve,fast?200:700))
}
function calculator(){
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
function compute(s){
 const node=document.querySelector('#model')
 if(!node)return
 const val=id=>+document.getElementById('sim'+id).value
 const stake=val('Stake')
 if(![stake,val('Price')].every(Number.isInteger)||stake<10||stake>10000||val('Price')<1||val('Price')>1000000){node.textContent='Проверьте вход и цену цели';return}
 node.innerHTML='<div><b>Режим</b><b>Выплата</b><b>Прибыль</b><b>Маржа</b></div>'+economics(stake,val('Price'),val('Step'),presets[val('Layout')],s.rules).map(r=>'<div><span>'+r.label+'</span>'+(r.pay===null?'<small>Цель недоступна</small>':'<span>'+number(r.pay)+'</span><strong>'+number(r.margin)+'</strong><span>'+number(r.margin*100/stake)+'%</span>')+'</div>').join('')
}



// Standalone browser simulator. No remote requests, credentials or real wallet.


function demoStore(storage,items,starter){
 const key='air-portable-v1'
 const defaults={refPolicy:refDefaults,activity:activityDefaults,cap:80,rate:94,cashback:2,radar:93,rates,weights,...dailyDefaults,rev:1,chances:[10,25,50,75,80],multipliers:[1.5,2,3,5,10]}
 const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('')
 const encode=t=>new TextEncoder().encode(t)
 const create=()=>({player:{id:1,name:'NorthFox',balance:100000,claimed:0,rounds:0,avatar:11,pin:null},inventory:starter.map((item,id)=>({id:id+1,item,price:items[item].price})),events:[],next:starter.length+1,serial:1,flight:null})
 const check=(ok,msg='Проверьте выбранные значения')=>{if(!ok)throw Error(msg)}
 const fresh=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
 const hash=async t=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(t))))
 // Serialize the entire read/draw/write transaction, including asynchronous Web Crypto.
 let queue=Promise.resolve()
 function transact(fn){
  if(globalThis.navigator?.locks?.request)return globalThis.navigator.locks.request(key,fn)
  const next=queue.then(()=>fn())
  queue=next.catch(()=>{})
  return next
 }
 return (path,b={})=>transact(()=>local(path,b))
 async function local(path,b){
  if(path==='reset'){storage.removeItem(key);return}
  const before=storage.getItem(key)
  const u=JSON.parse(before||'null')||create()
  const migrate=u.options&&upgradeBonus(u.options)
  if(migrate)u.options={...u.options,...migrate,rev:u.options.rev+1}
  let options={...defaults,...u.options,refPolicy:{...refDefaults,...u.options?.refPolicy}}
  const conflict=()=>{throw Object.assign(Error('Состояние изменилось. Проверьте сумму и выбор.'),{status:409})}
  if(path!=='state'&&b.last!==undefined&&b.last!==(u.events[0]?.id||0))conflict()
  if(path!=='state'&&b.rev!==undefined&&b.rev!==options.rev)conflict()
  const now=Date.now(),player=u.player
  const older=player.rounds===undefined
  if(older)player.rounds=u.events.length>=100?3:Math.min(3,u.events.filter(e=>['win','loss','radar','takeoff'].includes(e.kind)).length)
  const reserve=()=>player.rounds<3?++player.rounds:0
  const add=item=>{const id=u.next++;u.inventory.push({id,item,price:items[item].price});return id}
  const record=(amount,kind,details={})=>{
   check(addCoins(player.balance,amount)>=0,'Недостаточно монет')
   player.balance=addCoins(player.balance,amount)
   u.events.unshift({id:(u.events[0]?.id||0)+1,owner:1,ts:now,name:player.name,amount,kind,details})
   if(u.events.length>100){
    const e=u.events.pop(),stamp=Math.floor(e.ts/86400000)*86400000
    u.archive??={}
    u.archive[stamp]=journalSummary(0,now,u.archive[stamp]?{[stamp]:u.archive[stamp]}:{},[e])
   }
  }
  u.secret??=fresh()
  const draw=async(mode,size)=>{
   const {secret,serial:nonce}=u,commitment=await hash(secret),{client}=b
   if(b.commitment!==commitment||b.nonce!==nonce)conflict()
   check(typeof client==='string'&&/^[\p{L}\p{N}_.-]{1,64}$/u.test(client))
   const hmac=await crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
   let ticket=null
   for(let i=0;ticket===null;i++){
    const block=await crypto.subtle.sign('HMAC',hmac,encode(message(mode,client,nonce,i)))
    ticket=sample(new Uint8Array(block),size)
   }
   u.secret=fresh();u.serial++
   return {secret,nonce,client,commitment,mode,ticket}
  }
  let result
  const bet=()=>check(Number.isInteger(b.stake)&&b.stake>=10&&b.stake<=10000&&b.stake<=player.balance,'Проверьте баланс и сумму')
  if(path==='takeoff'||path==='upgrade')checkPayouts(options,check,path)
  switch(path){
   case 'state':break
   case 'admin/settings':case 'admin/activity':case 'admin/referrals':{
    const patch=path==='admin/referrals'?{refPolicy:validateRefPolicy(b,check)}:path==='admin/settings'?{...validateSettings(b,check),cap:b.cap,rate:b.rate,daily:b.daily}:{activity:validateActivity(b,check)}
    u.options=options={...options,...patch,rev:options.rev+1}
    record(0,'settings',patch);break
   }
   case 'profile':{
    check(Number.isInteger(b.avatar)&&items[b.avatar]&&typeof b.name==='string'&&/^[\p{L}\p{N}_ -]{2,20}$/u.test(b.name.trim()),'Проверьте аватар и имя из 2–20 символов')
    player.name=b.name.trim();player.avatar=b.avatar;break
   }
   case 'pin':{
    check(b.id===null||u.inventory.some(i=>i.id===b.id),'Этого предмета уже нет')
    player.pin=b.id;break
   }
   case 'name':check(b.name.trim().length>=2&&b.name.length<=20);player.name=b.name.trim();break
   case 'daily':{
    check(now-player.claimed>=86400000,'Бонус уже получен')
    result=dailyPrize(await draw('daily',100),options)
    player.claimed=now;record(result.payout,'daily',result);break
   }
   case 'buy':check(Number.isInteger(b.item)&&items[b.item]&&items[b.item].enabled!==0);record(-items[b.item].price,'buy',{item:b.item});result={received:add(b.item)};break
   case 'sell':{
    const x=u.inventory.find(x=>x.id===b.id)
    check(x);record(x.price,'sell',{item:x.item});u.inventory=u.inventory.filter(y=>y!==x);break
   }
   case 'upgrade':{
    check(Array.isArray(b.ids)&&Number.isInteger(b.target)&&items[b.target]&&items[b.target].enabled!==0)
    const source=u.inventory.filter(x=>b.ids.includes(x.id))
    check(source.length===b.ids.length&&source.length<=6&&Number.isInteger(b.extra)&&b.extra>=0&&b.extra<=player.balance)
    const stake=sum(source.map(x=>x.price))+b.extra,price=items[b.target].price
    const {odds,valid,size}=quote(stake,price,options)
    check(valid&&odds===b.odds)
    const proof=await draw('upgrade',size)
    result=withWelcome({...upgradeResult(proof,stake,price,options),item:b.target},reserve())
    const {win,cashback}=result
    u.inventory=u.inventory.filter(x=>!source.includes(x))
    if(win)result.received=add(b.target)
    record(addCoins(addCoins(cashback,result.rebate),-b.extra),win?'win':'loss',result);break
   }
   case 'radar':{
    bet();check(validArray(b.centers))
    const {stake,centers}=b,{radar}=options,proof=await draw('radar',12)
    result=withWelcome({version:2,proof,stake,centers,radar,...echo(centers,proof.ticket,stake,radar)},reserve())
    record(addCoins(addCoins(result.payout,result.rebate),-stake),'radar',result);break
   }
   case 'takeoff':{
    bet();check(!u.flight)
    const {weights,rates}=options
    const proof=await draw('flight',sum(weights))
    u.flight={slot:reserve(),version:2,stake:b.stake,flight:crypto.randomUUID(),nonce:proof.nonce,step:0,weights,rates,commitment:proof.commitment}
    u.pending=proof;record(-b.stake,'takeoff',{...u.flight});result={step:0};break
   }
   case 'land':case 'advance':{
    const f=u.flight
    if(!f||b.flight!==f.flight||b.step!==f.step)conflict()
    const step=f.step+Number(path==='advance'),stop=failure(u.pending.ticket,f.weights)
    check(step>=1&&step<=7)
    f.step=step;result={step}
    if(path==='advance'&&step<7&&step!==stop)break
    const lost=step===stop,payout=lost?0:cargo(f.stake,step,f.rates,f.version??1)
    result={...f,stop,lost,payout,proof:u.pending}
    if(f.slot!==undefined)result=withWelcome(result,f.slot)
    record(addCoins(payout,result.rebate??0),lost?'crash':'delivery',result);u.flight=null;delete u.pending;break
   }
   default:throw Error('Доступно в серверной версии')
  }
  if(player.pin!=null&&!u.inventory.some(x=>x.id===player.pin))player.pin=null
  const fair={nonce:u.serial,commitment:await hash(u.secret)}
  if(storage.getItem(key)!==before)conflict()
  if(path!=='state'||!before||migrate||older)storage.setItem(key,JSON.stringify(u))
  return {state:{portable:true,starterValue:sum(starter.map(i=>items[i].price)),items,player,archive:u.archive||{},flight:u.flight,inventory:u.inventory,events:u.events,rules:options,draws:[],fair,now},result}
 }
}

const storage=(()=>{try{localStorage.setItem('portable-probe','1');localStorage.removeItem('portable-probe');return localStorage}catch{const data={};return {getItem:k=>data[k],setItem:(k,v)=>data[k]=v,removeItem:k=>delete data[k]}}})()
const local=demoStore(storage,[{"name":"Deep Ruby Thompson","price":193,"tone":"purple","game":"Rust","file":"p0.png","id":0,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Comics AR","price":1069,"tone":"gold","game":"Rust","file":"p1.png","id":1,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Ramen Large Wood Box","price":93,"tone":"red","game":"Rust","file":"p2.png","id":2,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Chaos Arbiter","price":203,"tone":"red","game":"Dota 2","file":"p3.png","id":3,"enabled":1,"grade":"Immortal","source":"Dota 2 · items_game"},{"name":"Mythical UFO Flight Helmet","price":3300,"tone":"gold","game":"Unturned","file":"p4.png","id":4,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"No Mercy SAR","price":123,"tone":"blue","game":"Rust","file":"p5.png","id":5,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Chameleon DBS","price":75,"tone":"purple","game":"Rust","file":"p6.png","id":6,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Oaths of the Dragonborn Shoulders","price":91,"tone":"blue","game":"Dota 2","file":"p7.png","id":7,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Snowman Furnace","price":89,"tone":"blue","game":"Rust","file":"p8.png","id":8,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Golden Eye of Ix'yxa","price":24,"tone":"purple","game":"Dota 2","file":"p9.png","id":9,"enabled":1,"grade":"Immortal","source":"Dota 2 · items_game"},{"name":"Mythical Burning Bike Mask","price":700,"tone":"purple","game":"Unturned","file":"p10.png","id":10,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Cute Panda Furnace","price":39,"tone":"gold","game":"Rust","file":"p11.png","id":11,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Radioactive Dusk Zubeknakov","price":8000,"tone":"red","game":"Unturned","file":"p12.png","id":12,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Forest Camo Bag","price":540,"tone":"green","game":"Rust","file":"p13.png","id":13,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Wyrmwrought Flare","price":42,"tone":"red","game":"Dota 2","file":"p14.png","id":14,"enabled":1,"grade":"Immortal","source":"Dota 2 · items_game"},{"name":"Mythical Sky Lantern Keytar","price":900,"tone":"gold","game":"Unturned","file":"p15.png","id":15,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Chrome Wave DBS","price":65,"tone":"blue","game":"Rust","file":"p16.png","id":16,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"No Mercy Wood Jacket","price":128,"tone":"blue","game":"Rust","file":"p17.png","id":17,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Radioactive Millennium Fusilaut","price":4000,"tone":"gold","game":"Unturned","file":"p18.png","id":18,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"First Night of the Summer Child","price":62,"tone":"blue","game":"Dota 2","file":"p19.png","id":19,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Aristocrat Hide Poncho","price":106,"tone":"gold","game":"Rust","file":"p20.png","id":20,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Mythical Blossoming Green Split Hoodie","price":1000,"tone":"green","game":"Unturned","file":"p21.png","id":21,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Rocket Door","price":34,"tone":"blue","game":"Rust","file":"p22.png","id":22,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Dead Reckoning Chest","price":17,"tone":"gold","game":"Dota 2","file":"p23.png","id":23,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Seasons Beatings","price":46,"tone":"red","game":"Rust","file":"p24.png","id":24,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Mythical Snowflake Blast Helmet","price":3000,"tone":"gold","game":"Unturned","file":"p25.png","id":25,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Requiem for Red Wolf Clan Wolves","price":34,"tone":"purple","game":"Dota 2","file":"p26.png","id":26,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Burning White Grizzly","price":300,"tone":"blue","game":"Unturned","file":"p27.png","id":27,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Meta Tigrus Eaglefire","price":1500,"tone":"blue","game":"Unturned","file":"p28.png","id":28,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Helm of the Burning Nightmare","price":10,"tone":"blue","game":"Dota 2","file":"p29.png","id":29,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Radioactive Frostshot Crossbow","price":3500,"tone":"gold","game":"Unturned","file":"p30.png","id":30,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Bow of the Frostfangs","price":13,"tone":"blue","game":"Dota 2","file":"p31.png","id":31,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Blue Hoodie","price":10,"tone":"blue","game":"Rust","file":"p32.png","id":32,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Red Jacket","price":10,"tone":"red","game":"Rust","file":"p33.png","id":33,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Forest Camo Bandana","price":14,"tone":"green","game":"Rust","file":"p34.png","id":34,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Mythical Glitched Tommy Shirt","price":1000,"tone":"blue","game":"Unturned","file":"p35.png","id":35,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Wide Angle","price":24,"tone":"blue","game":"Dota 2","file":"p36.png","id":36,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Mythical Golden Butterflies Thug Jacket","price":1200,"tone":"blue","game":"Unturned","file":"p37.png","id":37,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Oni Magi - Weapon","price":14,"tone":"blue","game":"Dota 2","file":"p38.png","id":38,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Mythical Melting Sheriff Hat","price":300,"tone":"blue","game":"Unturned","file":"p39.png","id":39,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Victorious Fighting Scoundrel - Head","price":31,"tone":"blue","game":"Dota 2","file":"p40.png","id":40,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Mythical Electrostatic Divergent Scythe","price":3600,"tone":"gold","game":"Unturned","file":"p41.png","id":41,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Radioactive Comic Boom Bulldog","price":3500,"tone":"gold","game":"Unturned","file":"p42.png","id":42,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Mythical Bubbling Beachside Sneakers","price":650,"tone":"blue","game":"Unturned","file":"p43.png","id":43,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Radioactive Crimson Core Peacemaker","price":3500,"tone":"red","game":"Unturned","file":"p44.png","id":44,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Helm of the Mistral Fiend","price":10,"tone":"blue","game":"Dota 2","file":"p45.png","id":45,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Mythical Lucky Coins Tinkerer Goggles","price":400,"tone":"blue","game":"Unturned","file":"p46.png","id":46,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Green Jacket","price":10,"tone":"green","game":"Rust","file":"p47.png","id":47,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Bandana of the Bone Ruin Bandits","price":10,"tone":"blue","game":"Dota 2","file":"p48.png","id":48,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Forest Camo Pants","price":10,"tone":"blue","game":"Rust","file":"p49.png","id":49,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Mythical Burning Pink Comfy Sweater","price":1100,"tone":"blue","game":"Unturned","file":"p50.png","id":50,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Plush Pepe #1234","price":10000,"tone":"green","game":"Telegram","file":"p51.webp","id":51,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Durov’s Cap #1234","price":5600,"tone":"purple","game":"Telegram","file":"p52.webp","id":52,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Heart Locket #1234","price":7500,"tone":"gold","game":"Telegram","file":"p53.webp","id":53,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Eternal Rose #1234","price":680,"tone":"red","game":"Telegram","file":"p54.webp","id":54,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Diamond Ring #1234","price":550,"tone":"purple","game":"Telegram","file":"p55.webp","id":55,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Jelly Bunny #1234","price":850,"tone":"blue","game":"Telegram","file":"p56.webp","id":56,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Santa Hat #1234","price":395,"tone":"blue","game":"Telegram","file":"p57.webp","id":57,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Snoop Dogg #1234","price":1180,"tone":"blue","game":"Telegram","file":"p58.webp","id":58,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Toy Bear #1234","price":965,"tone":"purple","game":"Telegram","file":"p59.webp","id":59,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Vintage Cigar #1234","price":1440,"tone":"gold","game":"Telegram","file":"p60.webp","id":60,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Magic Potion #1234","price":1840,"tone":"gold","game":"Telegram","file":"p61.webp","id":61,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Astral Shard #1234","price":2600,"tone":"gold","game":"Telegram","file":"p62.webp","id":62,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Tempered Mask","price":16008,"tone":"gold","game":"Rust","file":"sef988945c09bcd.png","id":63,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Big Grin","price":93427,"tone":"gold","game":"Rust","file":"s90eec55081b42a.png","id":64,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Glowing Skull","price":11634,"tone":"gold","game":"Rust","file":"s80a887c1f53c94.png","id":65,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Alien Red","price":12583,"tone":"gold","game":"Rust","file":"s9f84fef862fc4e.png","id":66,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Fire jacket","price":48745,"tone":"gold","game":"Rust","file":"s12dec1e2e1503d.png","id":67,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Horror Bag","price":96451,"tone":"gold","game":"Rust","file":"s87b30c1eb7265a.png","id":68,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Neon Dragon Garage Door","price":39012,"tone":"gold","game":"Rust","file":"sd4b0bc6290d8a1.png","id":69,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Glory AK47","price":24819,"tone":"gold","game":"Rust","file":"sa14565da506fd3.png","id":70,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Tempered Mp5","price":47077,"tone":"gold","game":"Rust","file":"se080ce7ba7105f.png","id":71,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Dragon Rage Gloves","price":110,"tone":"gold","game":"Rust","file":"sa31b54364ab28b.png","id":72,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Forest Raiders Hoodie","price":1635,"tone":"gold","game":"Rust","file":"s18cbff057f4443.png","id":73,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Stainless Facemask","price":7698,"tone":"gold","game":"Rust","file":"s65b295ee828437.png","id":74,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Tempered AK47","price":887,"tone":"blue","game":"Rust","file":"s6d0fde50bc1e38.png","id":75,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Blackout Hoodie","price":1858,"tone":"green","game":"Rust","file":"s44fe864ce5862b.png","id":76,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Blackout Facemask","price":593,"tone":"purple","game":"Rust","file":"s63fd46c7979128.png","id":77,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Whiteout Facemask","price":1790,"tone":"red","game":"Rust","file":"s63595b6c357f8b.png","id":78,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Whiteout Hoodie","price":1647,"tone":"green","game":"Rust","file":"se2b1eab1afce9e.png","id":79,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Whiteout Chestplate","price":740,"tone":"green","game":"Rust","file":"s91add53f232273.png","id":80,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Frostbite","price":9258,"tone":"gold","game":"Rust","file":"sa068aa9b039521.png","id":81,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Banana Eoka","price":10948,"tone":"gold","game":"Rust","file":"s971136ea329370.png","id":82,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Tempered Chest Plate","price":64,"tone":"blue","game":"Rust","file":"s19ce6740c96195.png","id":83,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Legendary Gold Facemask","price":8362,"tone":"gold","game":"Rust","file":"s80486af77dc112.png","id":84,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Dragon Rage Chestplate","price":241,"tone":"green","game":"Rust","file":"sf2f35f46714970.png","id":85,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Creepy Clown Bandana","price":66510,"tone":"gold","game":"Rust","file":"s615f1459a5b25c.png","id":86,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Press Vest","price":2425,"tone":"gold","game":"Rust","file":"sa1533532f190a2.png","id":87,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Spooky Large Box","price":104,"tone":"green","game":"Rust","file":"sd59897941173b1.png","id":88,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Demonic Pistol","price":3825,"tone":"gold","game":"Rust","file":"s8ac8269fe8fba7.png","id":89,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Metalhunter Facemask","price":296,"tone":"red","game":"Rust","file":"s6d38f4da9962e4.png","id":90,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"No Mercy Hoodie","price":1674,"tone":"purple","game":"Rust","file":"s18e2c60ba6a3c7.png","id":91,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"No Mercy Facemask","price":1026,"tone":"green","game":"Rust","file":"s34b4a5e3d27eee.png","id":92,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Christmas Lights","price":12645,"tone":"gold","game":"Rust","file":"s8e01320d625092.png","id":93,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Gold Rock","price":12946,"tone":"gold","game":"Rust","file":"s05fed95ff2314c.png","id":94,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Alien Relic SMG","price":153000,"tone":"gold","game":"Rust","file":"s4e644eabab397b.png","id":95,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"8-BIT AR","price":65,"tone":"blue","game":"Rust","file":"s907229295ce4a5.png","id":96,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Tempered Bow","price":286,"tone":"red","game":"Rust","file":"sc3deb609ef73a4.png","id":97,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Tempered Python","price":212,"tone":"gold","game":"Rust","file":"s2e178746871946.png","id":98,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"High Quality Crate","price":199,"tone":"green","game":"Rust","file":"s75c5768510ac05.png","id":99,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"High Quality Bag","price":876,"tone":"purple","game":"Rust","file":"s1da5c10feec555.png","id":100,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Weapon Barrel","price":679,"tone":"red","game":"Rust","file":"sa6fd5d284b2264.png","id":101,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Santa Beard","price":157,"tone":"purple","game":"Rust","file":"s56fe7963ec122b.png","id":102,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Mummy Wraps","price":503,"tone":"green","game":"Rust","file":"s71cc21e7bd4860.png","id":103,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Whiteout Boots","price":212,"tone":"blue","game":"Rust","file":"sc153b4a3dc3963.png","id":104,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Skull","price":231,"tone":"gold","game":"Rust","file":"see2866428a3bdd.png","id":105,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Arctic Camo Poncho","price":404,"tone":"green","game":"Rust","file":"s3105710e476d34.png","id":106,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Dragon Rocket Launcher","price":346,"tone":"blue","game":"Rust","file":"s05812d5c08b60e.png","id":107,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Heat Seeker SAR","price":376,"tone":"green","game":"Rust","file":"s55257591dc7f16.png","id":108,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Thundergold Facemask","price":563,"tone":"red","game":"Rust","file":"sf663af0e163b10.png","id":109,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Silly Horse Mask","price":221,"tone":"purple","game":"Rust","file":"sbfa445da58c13b.png","id":110,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Tempered Thompson","price":144,"tone":"red","game":"Rust","file":"s9a84425a1acae7.png","id":111,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Temple Facemask","price":139,"tone":"red","game":"Rust","file":"s9c485495fb9244.png","id":112,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Hazma","price":190,"tone":"purple","game":"Rust","file":"s1dd46e2c4ac4e3.png","id":113,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Hazma Armored Door","price":186,"tone":"blue","game":"Rust","file":"s057cb4937d3218.png","id":114,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Snowman","price":133,"tone":"red","game":"Rust","file":"s5d101f6e3144bd.png","id":115,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Heat Seeker Mp5","price":438,"tone":"red","game":"Rust","file":"scdba36c7b7bcd3.png","id":116,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Chinese Lantern","price":176,"tone":"green","game":"Rust","file":"scdf09ddf1cbf77.png","id":117,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Mask of the Warboss","price":1,"tone":"gold","game":"Dota 2","file":"s2f94a96c51983b.png","id":118,"enabled":1,"grade":"Uncommon","source":"Dota 2 · items_game"},{"name":"Furious Nethergeist - Shoulder","price":1,"tone":"purple","game":"Dota 2","file":"s3896497d087477.png","id":119,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Tangled Tropics - Weapon","price":1,"tone":"red","game":"Dota 2","file":"s99ad8973dd7393.png","id":120,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Luminous Scarab Back","price":1,"tone":"green","game":"Dota 2","file":"s948469e559cae4.png","id":121,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Epaulets of Hell's Ambassador","price":1,"tone":"green","game":"Dota 2","file":"s71539a829c8e0f.png","id":122,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Oaths of the Beloved - Armor","price":1,"tone":"purple","game":"Dota 2","file":"s040d009407ab1d.png","id":123,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Oni Magi - Belt","price":12,"tone":"green","game":"Dota 2","file":"s42fb07cca366af.png","id":124,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"The Rose of Ristul - Shoulder","price":3,"tone":"gold","game":"Dota 2","file":"s42a655b161f67f.png","id":125,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Fury of the Thunderhawk - Arms","price":1,"tone":"green","game":"Dota 2","file":"s3ae0a5fa82ffba.png","id":126,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Eye of the Fateweaver Orb","price":1,"tone":"blue","game":"Dota 2","file":"s9ebf8372a77c5a.png","id":127,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Helm of the Crystal Path","price":1,"tone":"gold","game":"Dota 2","file":"sc18d99414e66d4.png","id":128,"enabled":1,"grade":"Uncommon","source":"Dota 2 · items_game"},{"name":"Luminous Scarab Head","price":1,"tone":"green","game":"Dota 2","file":"s275f8c694c161a.png","id":129,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Volcanic Sanctuary - Back","price":1,"tone":"blue","game":"Dota 2","file":"sb84ffdea9ecc3a.png","id":130,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Fury of the Thunderhawk - Head","price":1,"tone":"blue","game":"Dota 2","file":"se5d26c43e0fefd.png","id":131,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Fury of the Thunderhawk - Back","price":1,"tone":"blue","game":"Dota 2","file":"s2f00737e977c11.png","id":132,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Lineage Pauldron of the Ram's Head","price":1,"tone":"blue","game":"Dota 2","file":"s0130b536787649.png","id":133,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Melange of the Firelord - Head","price":1,"tone":"red","game":"Dota 2","file":"s31747c08c2ad84.png","id":134,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Hymn of the Pious Plague Hood","price":3,"tone":"gold","game":"Dota 2","file":"s129bff017d4394.png","id":135,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Surgical Precision Apron","price":2,"tone":"blue","game":"Dota 2","file":"s4c91b521bfc02a.png","id":136,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Pauldrons of the Mistral Fiend","price":1,"tone":"gold","game":"Dota 2","file":"sa0dde731e47760.png","id":137,"enabled":1,"grade":"Uncommon","source":"Dota 2 · items_game"},{"name":"King of Fools - Head","price":1,"tone":"green","game":"Dota 2","file":"s92f9fc80d401fa.png","id":138,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Cape of the Mistral Fiend","price":1,"tone":"green","game":"Dota 2","file":"sf73f2463caaeed.png","id":139,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Ol' Chopper's Grizzled Face","price":1,"tone":"red","game":"Dota 2","file":"sfbf46bd3c12684.png","id":140,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Crimson Agony","price":1,"tone":"red","game":"Dota 2","file":"s897f04ae246c87.png","id":141,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Distinguished Forgemaster - Weapon","price":1,"tone":"green","game":"Dota 2","file":"sdad3649a47b9e0.png","id":142,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Claws of Cicatrix Regalia","price":1,"tone":"gold","game":"Dota 2","file":"s348d9da3aa25b8.png","id":143,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Volcanic Sanctuary - Misc","price":1,"tone":"blue","game":"Dota 2","file":"sba4ee5669d1e94.png","id":144,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Lineage Blade of Broken Scale","price":3,"tone":"purple","game":"Dota 2","file":"sf47e2561b708f7.png","id":145,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Victorious Fighting Scoundrel - Armor","price":45,"tone":"purple","game":"Dota 2","file":"sfe266cb6831332.png","id":146,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Winter Lineage Eyes of the Abysm","price":4,"tone":"red","game":"Dota 2","file":"sa151271aaf52b1.png","id":147,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Melange of the Firelord - Weapon","price":1,"tone":"green","game":"Dota 2","file":"s76607d02380d76.png","id":148,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Luminous Scarab Tail","price":1,"tone":"gold","game":"Dota 2","file":"s198d0dd709af2e.png","id":149,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Winter Lineage Legs of the Abysm","price":1,"tone":"green","game":"Dota 2","file":"s21992ceff2fc0a.png","id":150,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Heinous Exultation - Belt","price":1,"tone":"blue","game":"Dota 2","file":"s7fdf869e81f239.png","id":151,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Horns of Blight","price":1,"tone":"blue","game":"Dota 2","file":"sb0a47c60a57503.png","id":152,"enabled":1,"grade":"Uncommon","source":"Dota 2 · items_game"},{"name":"Tangled Tropics - Armor","price":1,"tone":"purple","game":"Dota 2","file":"s16544ea8a0c87d.png","id":153,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Sky-High Warship Bomb","price":1,"tone":"red","game":"Dota 2","file":"s93892c5ecb93a9.png","id":154,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Oaths of the Beloved - Legs","price":1,"tone":"purple","game":"Dota 2","file":"sdd41f0b5497b54.png","id":155,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Oaths of the Beloved - Belt","price":1,"tone":"purple","game":"Dota 2","file":"s52314759e1ed09.png","id":156,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Eyes in the Endless Dark - Serpent Wards","price":1,"tone":"blue","game":"Dota 2","file":"s34bec6cb5a957b.png","id":157,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Oaths of the Beloved - Head","price":1,"tone":"blue","game":"Dota 2","file":"s0299a794fa6bda.png","id":158,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Melange of the Firelord - Shoulder","price":1,"tone":"red","game":"Dota 2","file":"s43642d3af23222.png","id":159,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Distinguished Forgemaster - Misc","price":1,"tone":"red","game":"Dota 2","file":"s6a014233a97001.png","id":160,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Distinguished Forgemaster - Forge","price":1,"tone":"green","game":"Dota 2","file":"sde77aba8d6bd8c.png","id":161,"enabled":1,"grade":"Common","source":"Dota 2 · items_game"},{"name":"Tangled Tropics - Shoulder","price":1,"tone":"gold","game":"Dota 2","file":"sc821118f09db49.png","id":162,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Pauldrons of the Northern Shore","price":8,"tone":"green","game":"Dota 2","file":"s26a3ad382a1ece.png","id":163,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Tangled Tropics - Head","price":1,"tone":"purple","game":"Dota 2","file":"sb7b2d8b04a1e32.png","id":164,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Jester King Shoulder","price":5,"tone":"blue","game":"Dota 2","file":"s4e0ffef4854f98.png","id":165,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Spitters of the Ferocious Toxicant","price":1,"tone":"gold","game":"Dota 2","file":"sa5fd9c097a2d04.png","id":166,"enabled":1,"grade":"Mythical","source":"Dota 2 · items_game"},{"name":"Eyes in the Endless Dark - Arms","price":1,"tone":"green","game":"Dota 2","file":"s71fc1cba11c4d8.png","id":167,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Spring Lineage Wake of the Stygian Maw","price":1,"tone":"red","game":"Dota 2","file":"sc3eed1321ecd40.png","id":168,"enabled":1,"grade":"Rare","source":"Dota 2 · items_game"},{"name":"Shell Shiv","price":1,"tone":"purple","game":"Dota 2","file":"s049678f4f97e95.png","id":169,"enabled":1,"grade":"Uncommon","source":"Dota 2 · items_game"},{"name":"Mythical Golden Confetti Classic Plaid Shirt","price":60,"tone":"green","game":"Unturned","file":"s7c6576146addb7.png","id":170,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Radioactive Phantox Teklowvka","price":2500,"tone":"gold","game":"Unturned","file":"s5f66a690c608a2.png","id":171,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Mythical Glitched Popstar Ponytails","price":750,"tone":"purple","game":"Unturned","file":"s7e2b144ca361f7.png","id":172,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Melting Hooded Hoodlum","price":1125,"tone":"green","game":"Unturned","file":"s987ec2c402e1c6.png","id":173,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Falling Icicles Mining Helmet","price":1500,"tone":"purple","game":"Unturned","file":"s04fe9f3f073976.png","id":174,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Crystal Shards Golf Bag","price":800,"tone":"gold","game":"Unturned","file":"sa2be7de9b035aa.png","id":175,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Aftermath Grizzly","price":32,"tone":"green","game":"Unturned","file":"s47d0cdf208b1ac.png","id":176,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Knitted Sweater Grizzly","price":35,"tone":"gold","game":"Unturned","file":"s3cce98cef35098.png","id":177,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Mythical Wealthy Runic Cape","price":525,"tone":"green","game":"Unturned","file":"s182057de273e52.png","id":178,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Soul Shattered Tank Hat","price":400,"tone":"green","game":"Unturned","file":"s923ba7d1d564f9.png","id":179,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Firefly Overloaded Grizzly","price":130,"tone":"gold","game":"Unturned","file":"s9f2caafec692c6.png","id":180,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Brass Reign Grizzly w- Killcounter","price":35,"tone":"green","game":"Unturned","file":"s48a4703b4b68c5.png","id":181,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Darkheart Grizzly","price":51,"tone":"green","game":"Unturned","file":"se164b8f6032ad0.png","id":182,"enabled":1,"grade":"Legendary","source":"Unturned · EconInfo"},{"name":"Cosmic Blue Grizzly","price":67,"tone":"green","game":"Unturned","file":"s4a29eb210ac6e8.png","id":183,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Radioactive Retro Sport Crossbow","price":3500,"tone":"gold","game":"Unturned","file":"s71633f806042d4.png","id":184,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Mythical Fire Dragon Lilytop","price":1000,"tone":"gold","game":"Unturned","file":"s3738b01e5aa723.png","id":185,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Buffed Blue Breacher Pants","price":1500,"tone":"purple","game":"Unturned","file":"s12b6d08cc6ba46.png","id":186,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Bubbling Bandito Mask","price":200,"tone":"purple","game":"Unturned","file":"s73e469e08d3646.png","id":187,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Energized Honeycomb Snayperskya w- Player Killcounter","price":262,"tone":"red","game":"Unturned","file":"s7343f901172f5e.png","id":188,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Thorny Roses Sky Commander Jacket","price":650,"tone":"gold","game":"Unturned","file":"s1dcbe62853e3ca.png","id":189,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Burning Timberline Shirt","price":700,"tone":"blue","game":"Unturned","file":"s156203c594f43b.png","id":190,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Radioactive DEC-STORM Peacemaker","price":3500,"tone":"gold","game":"Unturned","file":"sd9d5fb565d0b21.png","id":191,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Mythical Cosmic Obsidian Nightraider w- Killcounter","price":450,"tone":"blue","game":"Unturned","file":"s012da6b04c0e84.png","id":192,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Holiday Spirit Candycane Baseball Bat","price":53,"tone":"gold","game":"Unturned","file":"s394f4fc40625e1.png","id":193,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Melting Guitar Case","price":675,"tone":"green","game":"Unturned","file":"se8a3070758b17c.png","id":194,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Brass Reign Grizzly","price":35,"tone":"blue","game":"Unturned","file":"s84239eccd99dd4.png","id":195,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Mythical Bubbling Jacky Ekho","price":350,"tone":"gold","game":"Unturned","file":"sa1c411e5c5e5f5.png","id":196,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Musical Construction Cap","price":293,"tone":"gold","game":"Unturned","file":"s94d95b7a7dcef0.png","id":197,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Thorny Roses Soda Cap","price":1125,"tone":"gold","game":"Unturned","file":"s4a5fd76482dade.png","id":198,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Cryptic Runes Chopstick Ponytail","price":700,"tone":"purple","game":"Unturned","file":"s40db9cefabd3ac.png","id":199,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Glitched Study Specs","price":700,"tone":"purple","game":"Unturned","file":"se04e0690dba4f2.png","id":200,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Crimson Navigator Unkempt Ponytail","price":6375,"tone":"gold","game":"Unturned","file":"sec68cee5e09d27.png","id":201,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Bubbling Popstar Ponytails","price":650,"tone":"green","game":"Unturned","file":"s8cdc1b12a71181.png","id":202,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Blossoming Enforcer Gas Mask","price":750,"tone":"gold","game":"Unturned","file":"sda68dc64bd1f3e.png","id":203,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Wealthy Interplanetary Grizzly","price":200,"tone":"purple","game":"Unturned","file":"s9a23e3a61a98c5.png","id":204,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Thorny Roses Throttle Trousers","price":500,"tone":"red","game":"Unturned","file":"sf8a83d728144d0.png","id":205,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Radioactive Runic Canned Beans","price":1500,"tone":"green","game":"Unturned","file":"s229b569a29ee05.png","id":206,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Enchanted Puffy Vest","price":500,"tone":"gold","game":"Unturned","file":"s19c21bef9de0f3.png","id":207,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Mythical Musical Sporty Sneakers","price":600,"tone":"blue","game":"Unturned","file":"s6dc5cfd5b4a7ed.png","id":208,"enabled":1,"grade":"Mythical","source":"Unturned · EconInfo"},{"name":"Bamboo Pool Cue","price":35,"tone":"green","game":"Unturned","file":"s3681e970ee9a76.png","id":209,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Roman Soldier Cloak","price":35,"tone":"red","game":"Unturned","file":"s519778631119f8.png","id":210,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Beachside Sneakers","price":5,"tone":"green","game":"Unturned","file":"sc797fd50b92765.png","id":211,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"White Tuxedo Top","price":2,"tone":"green","game":"Unturned","file":"s67835e4e9ed222.png","id":212,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Green Checkered Pants","price":2,"tone":"green","game":"Unturned","file":"s1d8a592173f086.png","id":213,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Infernal Skull","price":45,"tone":"gold","game":"Unturned","file":"sca9775736b632b.png","id":214,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Sky Lantern Forestfall Shadowstalker","price":125,"tone":"green","game":"Unturned","file":"s1e1a76758d1df2.png","id":215,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Ornamental Augewehr","price":3,"tone":"red","game":"Unturned","file":"s54b38ad35b2169.png","id":216,"enabled":1,"grade":"Rare","source":"Unturned · EconInfo"},{"name":"Journalist T-Shirt","price":35,"tone":"blue","game":"Unturned","file":"sf50b9c1f1c71bf.png","id":217,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Swashbuckler Bottom","price":14,"tone":"red","game":"Unturned","file":"s4605a5e35a6fbc.png","id":218,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Constellation Heartbreaker","price":32,"tone":"green","game":"Unturned","file":"s2c925e751286e1.png","id":219,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Queen's Guard Top","price":8,"tone":"gold","game":"Unturned","file":"s9271efd11966e6.png","id":220,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Mime's Baguette","price":50,"tone":"gold","game":"Unturned","file":"sf643ca346fff6a.png","id":221,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Mexican Soccer Jersey","price":3,"tone":"gold","game":"Unturned","file":"sdfd3174956c5e7.png","id":222,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Blue Checkered Pants","price":2,"tone":"gold","game":"Unturned","file":"s173f0ea29d1fae.png","id":223,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"On-Off Switch","price":49,"tone":"green","game":"Unturned","file":"s8eb54b7f618c3d.png","id":224,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Arctic Devil's Bane","price":1,"tone":"green","game":"Unturned","file":"s7df216fa3f227f.png","id":225,"enabled":1,"grade":"Common","source":"Unturned · EconInfo"},{"name":"Green Augewehr","price":10,"tone":"purple","game":"Unturned","file":"saa1329ea2b0ef1.png","id":226,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Palm Letterman Jacket","price":55,"tone":"purple","game":"Unturned","file":"s1782db435365cc.png","id":227,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Lilytop","price":5,"tone":"blue","game":"Unturned","file":"se3853c4e9a1787.png","id":228,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Snow Sled","price":25,"tone":"purple","game":"Unturned","file":"s416a7d6a141450.png","id":229,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Plumeria","price":16,"tone":"purple","game":"Unturned","file":"s4603d7a80e6a83.png","id":230,"enabled":1,"grade":"Epic","source":"Unturned · EconInfo"},{"name":"Bounty-Hunter Hat","price":30,"tone":"gold","game":"Unturned","file":"se2281c04ccbddf.png","id":231,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Runic Shirt","price":3,"tone":"green","game":"Unturned","file":"se37f472020eadc.png","id":232,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Divine Duneman Gem Necklace","price":50,"tone":"green","game":"Unturned","file":"s8c1c33b76a8a84.png","id":233,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Decked Out Yellow Katana","price":300,"tone":"red","game":"Unturned","file":"s2a1d68cc60f35d.png","id":234,"enabled":1,"grade":"Mythical","source":"По названию эффекта Unturned"},{"name":"Red Split Tee","price":2,"tone":"red","game":"Unturned","file":"s1bf80a315b8170.png","id":235,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Traditional Carpat Cap","price":50,"tone":"purple","game":"Unturned","file":"s6606d3b19f621d.png","id":236,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Journalist Messenger Bag","price":46,"tone":"purple","game":"Unturned","file":"s6269cfaa9c8350.png","id":237,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Italian Jersey","price":1,"tone":"green","game":"Unturned","file":"sfcd50f6efb68a3.png","id":238,"enabled":1,"grade":"Common","source":"Unturned · EconInfo"},{"name":"Posh Hooligan's Cap","price":45,"tone":"red","game":"Unturned","file":"s6a96cdaeb42f6d.png","id":239,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Guan Yu's Pants","price":15,"tone":"purple","game":"Unturned","file":"se88017b7f0e57a.png","id":240,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"English Soccer Jersey","price":2,"tone":"green","game":"Unturned","file":"s160bc36e0d9602.png","id":241,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Cobweb Bluntforce","price":3,"tone":"purple","game":"Unturned","file":"sd2918e3888e252.png","id":242,"enabled":1,"grade":"Rare","source":"Unturned · EconInfo"},{"name":"Journalist Glasses","price":35,"tone":"red","game":"Unturned","file":"sdf70ce839552e9.png","id":243,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Mercenary Heavy Helmet","price":25,"tone":"blue","game":"Unturned","file":"s0ccbfd5082aafc.png","id":244,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Laptop Bag","price":45,"tone":"green","game":"Unturned","file":"s4c5c6da8bd32e5.png","id":245,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Strawberry Sweater","price":7,"tone":"green","game":"Unturned","file":"sebde38b5600599.png","id":246,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Corrosive Peacemaker","price":4,"tone":"purple","game":"Unturned","file":"sba5ddeef46ddc9.png","id":247,"enabled":1,"grade":"Rare","source":"Unturned · EconInfo"},{"name":"Vampire Hunter Top","price":8,"tone":"red","game":"Unturned","file":"scf54eed6b301f8.png","id":248,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Snow Globe","price":45,"tone":"green","game":"Unturned","file":"s189c3988087ffa.png","id":249,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Yellow Ski Pants","price":3,"tone":"blue","game":"Unturned","file":"s8bd733bfefa0b9.png","id":250,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Cottontail Ops Vest","price":15,"tone":"blue","game":"Unturned","file":"sdcf7c3c1ebb59a.png","id":251,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Divine Duneman Shirt","price":35,"tone":"purple","game":"Unturned","file":"s98cba20455736a.png","id":252,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Italian Soccer Jersey","price":3,"tone":"red","game":"Unturned","file":"s6634f8725991f6.png","id":253,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Green Crop Top","price":2,"tone":"purple","game":"Unturned","file":"sfb1f0cce2121ab.png","id":254,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Black Split Hoodie","price":2,"tone":"gold","game":"Unturned","file":"s0444d5501b8252.png","id":255,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"Aprix Stealth Bandit Pants","price":35,"tone":"purple","game":"Unturned","file":"sb4c7a595f4a67c.png","id":256,"enabled":1,"grade":"Premium","source":"Unturned · EconInfo"},{"name":"Penguin Shirt","price":2,"tone":"blue","game":"Unturned","file":"s3b1c8edabbde77.png","id":257,"enabled":1,"grade":"Uncommon","source":"Unturned · EconInfo"},{"name":"B-Day Candle #1234","price":6175,"tone":"gold","game":"Telegram","file":"se3ce4fbe394018.webp","id":258,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Berry Box #1234","price":6650,"tone":"gold","game":"Telegram","file":"sb830fbd62802c8.webp","id":259,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Big Year #1234","price":5741,"tone":"gold","game":"Telegram","file":"sd6dbb4d26564da.webp","id":260,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Bonded Ring #1234","price":1795,"tone":"blue","game":"Telegram","file":"sf420f687b13ce7.webp","id":261,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Bow Tie #1234","price":4752,"tone":"gold","game":"Telegram","file":"s3cb7e0d5efcba9.webp","id":262,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Bunny Muffin #1234","price":5102,"tone":"gold","game":"Telegram","file":"sd9b2802d660083.webp","id":263,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Candy Cane #1234","price":4497,"tone":"gold","game":"Telegram","file":"sc90d81ee12ebe5.webp","id":264,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Cookie Heart #1234","price":2787,"tone":"gold","game":"Telegram","file":"sbc9ae4aaa16799.webp","id":265,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Crystal Ball #1234","price":5406,"tone":"gold","game":"Telegram","file":"s9f0bb177565d67.webp","id":266,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Desk Calendar #1234","price":772,"tone":"red","game":"Telegram","file":"s052df186310769.webp","id":267,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Easter Egg #1234","price":4114,"tone":"gold","game":"Telegram","file":"scfecd9cc7b9286.webp","id":268,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Electric Skull #1234","price":402,"tone":"green","game":"Telegram","file":"s7fdfbd75620117.webp","id":269,"enabled":1,"grade":"Common","source":"Ранг AIR по исходной цене"},{"name":"Evil Eye #1234","price":2072,"tone":"purple","game":"Telegram","file":"s24030800e8f8e6.webp","id":270,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Flying Broom #1234","price":3613,"tone":"gold","game":"Telegram","file":"s742c2ce73f211a.webp","id":271,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Genie Lamp #1234","price":2700,"tone":"gold","game":"Telegram","file":"sc03b9db5630efb.webp","id":272,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Ginger Cookie #1234","price":599,"tone":"purple","game":"Telegram","file":"s0c7e26b80ad649.webp","id":273,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Heroic Helmet #1234","price":3879,"tone":"gold","game":"Telegram","file":"s3f3ebbb14541ea.webp","id":274,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Hex Pot #1234","price":5447,"tone":"gold","game":"Telegram","file":"sce9b9bb69adc47.webp","id":275,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Holiday Drink #1234","price":5058,"tone":"gold","game":"Telegram","file":"s9fa98c0f3150ca.webp","id":276,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Homemade Cake #1234","price":6328,"tone":"gold","game":"Telegram","file":"sa56cc737ee3770.webp","id":277,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Hypno Lollipop #1234","price":7133,"tone":"gold","game":"Telegram","file":"s9896b01ac5685e.webp","id":278,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Ion Gem #1234","price":6203,"tone":"gold","game":"Telegram","file":"s2324043ce88ca0.webp","id":279,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Kissed Frog #1234","price":6369,"tone":"gold","game":"Telegram","file":"s783ca5b91eb8b7.webp","id":280,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Light Sword #1234","price":4317,"tone":"gold","game":"Telegram","file":"sd60b65189ee155.webp","id":281,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Loot Bag #1234","price":5352,"tone":"gold","game":"Telegram","file":"s8f715e014fe8b1.webp","id":282,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Love Candle #1234","price":5477,"tone":"gold","game":"Telegram","file":"sbb5e5da2aaec27.webp","id":283,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Love Potion #1234","price":7320,"tone":"gold","game":"Telegram","file":"s76f1a2a6575b8c.webp","id":284,"enabled":1,"grade":"Legendary","source":"Ранг AIR по исходной цене"},{"name":"Lunar Snake #1234","price":1879,"tone":"green","game":"Telegram","file":"s5fb1df93dcf1b4.webp","id":285,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Mad Pumpkin #1234","price":2800,"tone":"gold","game":"Telegram","file":"sc9763c2ae87014.webp","id":286,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Mini Oscar #1234","price":4045,"tone":"gold","game":"Telegram","file":"s68328bd6e9ee2c.webp","id":287,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Nail Bracelet #1234","price":5149,"tone":"gold","game":"Telegram","file":"s71cd00ff76c22a.webp","id":288,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Neko Helmet #1234","price":2789,"tone":"gold","game":"Telegram","file":"s4a770ad4d06db8.webp","id":289,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Party Sparkler #1234","price":1591,"tone":"blue","game":"Telegram","file":"s196a3a5db3203e.webp","id":290,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Perfume Bottle #1234","price":5805,"tone":"gold","game":"Telegram","file":"s3166e7f92d87a1.webp","id":291,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Pet Snake #1234","price":1961,"tone":"green","game":"Telegram","file":"s164530c96d21e2.webp","id":292,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Precious Peach #1234","price":3569,"tone":"gold","game":"Telegram","file":"s875331bc1dc263.webp","id":293,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Restless Jar #1234","price":2937,"tone":"gold","game":"Telegram","file":"s18f89a20b866d9.webp","id":294,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Sakura Flower #1234","price":1954,"tone":"red","game":"Telegram","file":"s6e071535028e4c.webp","id":295,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Scared Cat #1234","price":5851,"tone":"gold","game":"Telegram","file":"s6b5f9b49512f36.webp","id":296,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Signet Ring #1234","price":6428,"tone":"gold","game":"Telegram","file":"s5bbd6ed2fd508b.webp","id":297,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Star Notepad #1234","price":1494,"tone":"purple","game":"Telegram","file":"sb0396986dac154.webp","id":298,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Swiss Watch #1234","price":3914,"tone":"gold","game":"Telegram","file":"s65e338b6f4459e.webp","id":299,"enabled":1,"grade":"Epic","source":"Ранг AIR по исходной цене"},{"name":"Top Hat #1234","price":3353,"tone":"gold","game":"Telegram","file":"s2198292e854421.webp","id":300,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"},{"name":"Trapped Heart #1234","price":725,"tone":"purple","game":"Telegram","file":"sdf8343b86f4917.webp","id":301,"enabled":1,"grade":"Uncommon","source":"Ранг AIR по исходной цене"},{"name":"Witch Hat #1234","price":2612,"tone":"gold","game":"Telegram","file":"s0f48e8df25ec7c.webp","id":302,"enabled":1,"grade":"Rare","source":"Ранг AIR по исходной цене"}],[2,3,6,10,17,8,55,5,9,11,27,19])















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
let S,selected=[],target=null,extra=0,shop=false,fast=storage.quick==='1',busy=false,tab=0,muted=storage.silent==='1',toastId,clockDiff=0,audio
const item=id=>S.items[id]
const image=(id,lazy=false)=>`<img ${lazy?'loading="lazy" decoding="async"':''} class="pic p${id} g${games.indexOf(item(id).game)}" src="${asset(item(id).file)}" alt="${esc(item(id).name)}">`
const route=()=>location.hash.slice(1)||'/radar'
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
async function request(path="state",data={}){return local(path,{last:S?.events[0]?.id||0,rev:S?.rules.rev,...data})}
function adopt(state){
  if(!order.length)order=shuffle(state.items.map(x=>x.id))
 if(!state.rules.radar){state.oldVersion=true;state.rules.radar=93}
 if(!S){
  const home=Number(storage.getItem?.(state.portable?'air-demo-home':'air-server-home'))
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
const clientKey='portable-client'
let client=storage[clientKey]||crypto.randomUUID()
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
 <p>Секрет симулятора</p><code>${p.secret}</code>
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
  const prior=storage['portable-proof-'+d.owner+'-'+d.proof.nonce]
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
 stream.innerHTML=`<div class="streamBar"><a href="#/admin" title="Активны в последние 60 секунд · Настройки"><span>${label}<b>${countLabel}</b>${a.online&&!a.realOnly?'<small>Демо · '+num(count)+'</small>':''}</span></a>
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
const growth=growthPanel(storage,toast)
function growthAdmin(){return growth.view(S.rules,S.portable)}
function showFund(form){
 const value=k=>form.elements.namedItem(k).valueAsNumber
 $('#fundPreview').textContent=fundPreview(value('budgetPct'),value('expenses'),$('#fundExample').valueAsNumber,num)
}
function refAdmin(){return referralAdmin(S,num)}
function adminTabs(names){
 const home=Number(storage.getItem?.(S.portable?'air-demo-home':'air-server-home'))
 return '<div class="adminNav"><div class="tabs">'+names.map((t,i)=>btn('tab-'+i,t,i===tab?'active':'')).join('')+'</div><label>При открытии<select id="adminHome">'+names.map((t,i)=>'<option value="'+i+'" '+(home===i?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div>'
}
function demoAdmin(){
 const pages=[scenarioForm,overview,settingsForm,activityForm,calculator,refAdmin,growthAdmin]
 $('main').innerHTML=`<section class="page"><div><h1>Демо-админка</h1><p>Настройки и статистика этого браузера</p></div>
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
  $('header').innerHTML=`<a class="brand" href="#/"><img src="${asset("air.png")}" alt="">AIR<span>GRADE</span></a>
  <nav>${nav.map(([url,i,t])=>`<a class="${route()===url?'active':''}" href="#${url}">${icon(i)}${t}</a>`).join('')}</nav>
  <div class="account">${ib('sound',muted?'mute':'sound',muted?'Включить звук':'Выключить звук')}
  ${btn('fund',cost(S.player.balance)+'<b>'+icon('plus',17)+'</b>','balance','aria-label="Баланс и бонусы"')}
  <a class="profile" href="#/account" title="Открыть профиль" aria-label="${S.portable||S.auth?.signedIn?'Открыть профиль':'Войти или открыть гостевой профиль'}" ${route()==='/account'?'aria-current="page"':''}><span class="avatar">${image(S.player.avatar??11)}</span><span class="player">${esc(S.player.name)}<small>${S.portable?'Демо':S.auth?.signedIn?'Профиль':'Войти'}</small></span>${icon('user',16)}</a></div>`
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
 else if(route()==='/admin')demoAdmin()
 else if(route()==='/rewards')rewards()
 else $('main').innerHTML=`<section class="page"><h1>История</h1>${events(S.events)}</section>`
 $('main').insertAdjacentHTML('afterbegin',welcomeNote())
 renderStream(true)
 $('main').insertAdjacentHTML('beforeend',`<footer><span>NorthFox · Автономное демо · Без вывода</span><a href="#/admin">${icon('shield',16)}Демо-админка</a></footer>`)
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
 return '<a class="inviteLink" href="#/referrals">'+icon('crew')+'Пригласить друзей <b>до '+S.rules.refPolicy.sharePct+'%</b></a>'
}
function bonuses(){
 const when=S.player.claimed+86400000
 return `<div class="box"><h3>Ежедневный бонус ${cost(S.rules.daily)}</h3><p>Раз в 24 часа без ставки. ${S.rules.extraDaily&&S.rules.extraChance?'Дополнительно +'+num(S.rules.extraDaily)+' мон. с шансом '+S.rules.extraChance+'%.':''} Проверка доступна в истории.</p>${when>S.now?`<p>Через <time data-end="${when}">${countdown(when)}</time></p>`:btn('daily','Забрать бонус','primary')+btn('fair','Проверка розыгрыша №'+S.fair.nonce)}</div>
`
}
function rewards(){
  $('main').innerHTML='<section class="page"><h1>Награды</h1>'+inviteLink()+bonuses()+'<div class="box"><h2>Демопрофиль</h2><p>Все три режима работают на этом устройстве. После сброса снова будет 100 000 монет и 12 предметов. Текущий прогресс в демо будет удалён.</p>'+btn('resetdemo','Сбросить демопрофиль')+'</div></section>'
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
   const key='portable-proof-'+S.player.id+'-'
   storage[key+S.fair.nonce]=terms({proof:{...S.fair,client,mode:path==='takeoff'?'flight':path},stake:path==='upgrade'?base()+data.extra:data.stake,centers:data.centers,item:data.target,price:item(data.target)?.price,percent:S.rules.cashback,slot:nextSlot(),...S.rules})
   storage.removeItem(key+(S.fair.nonce-150))
  }
  if(drawsTicket&&!storage[clientKey])client=crypto.randomUUID()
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
  if(path==='invite'){delete storage.pendingInvite;history.replaceState(null,'','/referrals')}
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
 if(busy&&e.target.closest('a')){e.preventDefault();return}
 const action=e.target.closest('[data-grow]')
 if(action?.dataset.grow&&!busy){growth.action(action.dataset.grow,S.rules,render);return}
 const button=e.target.closest('[data-a]')
 if(!button||busy)return
 const [a,v]=button.dataset.a.split('-'),n=Number(v)
 switch(a){
  case 'radarhelp':modal('Пеленг',radarHelp);break
  case 'orbit':case 'pattern':case 'antenna':case 'sector':tune(a,n);render();break
  case 'resetdemo':modal('Начать заново?',btn('confirmreset','Сбросить баланс и историю','primary')+btn('close','Отмена'));break
  case 'confirmreset':local('reset').then(()=>location.reload()).catch(e=>toast(e.message));break
  case 'rules':flightRules();break
  case 'fair':roundInfo();break
  case 'newseed':$('dialog [name=client]').value=crypto.randomUUID();break
  case 'autoseed':delete storage[clientKey];client=crypto.randomUUID();dialog.close();break
  case 'checkround':checkRound(button);break
  case 'shuffle':shuffle(order);filters[0].sort=0;panel(0);break
  case 'random':
   if(!base()&&!extra){shuffle(order);filters[1].sort=0;panel(1);break}
   pick(2,false,true);showPick();break
  case 'verify':verifyFlight(button);break
  case 'preset':flightStake=n;$('[name=stake]').value=n;refreshCargo();break
  case 'advance':case 'land':if(S.flight)send(a,{flight:S.flight.flight,step:S.flight.step},'');break
  case 'close':dialog.close();break
  case 'sound':muted=!muted;storage.silent=muted?'1':'0';head();break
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
  case 'fund':modal('Демобаланс',bonuses()+'<p>Монеты доступны только в локальной версии. Прогресс сохраняется в этом браузере.</p>');break
  case 'help':modal('Как играть?',`<p>Выберите до шести предметов в инвентаре и более дорогую цель. Чтобы использовать только баланс, уберите выбранные скины крестиком и нажмите на сумму рядом с ползунком. Можно купить предметы за демомонеты или добавить монеты ползунком.</p><p>Шанс равен сумме входа, делённой на цену цели и умноженной на ${S.rules.rate}%. Максимум — ${S.rules.cap}%. Кнопки цены подбирают ближайший предмет по множителю, кнопки шанса — по вероятности. Например, 2x при входе 100 означает цель за 200. Проверьте фактический шанс на шкале. При проигрыше вернётся ${S.rules.cashback}% входа. Ранг AIR определяется стартовой ценой, источник редкости указан в подсказке.</p><p>Оранжевый сектор означает выигрыш. Если случайное число от 0 до 100 (не включая 100) меньше шанса, вы получите цель. Входные предметы и добавленные монеты списываются в любом случае.</p><p>В режиме «Быстро» сокращается анимация. Все цены условные.</p>`);break
  case 'fast':fast=!fast;storage.quick=fast?'1':'0';board();break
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
  storage.setItem(S.portable?'air-demo-home':'air-server-home',e.target.value)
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
  storage[clientKey]=client=b.client;dialog.close();return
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
  if(!S.portable&&inviteCode())storage.pendingInvite=inviteCode()
  if(!S.portable&&storage.pendingInvite&&S.auth.signedIn&&route()==='/account'&&S.referral.eligible&&/auth=(login|linked)/.test(location.search)){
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
window.addEventListener('hashchange',()=>{dialog.close();if(S&&!busy)render();scrollTo(0,0)})
init()

const routeSteps=['Взлёт','Набор высоты','Плато','Перевал','Граница зоны','Гроза','Турбулентность','Сброс груза']
let flightStake=100
function flightRules(){
 const {rates,weights}=S.flight||S.rules
 modal('Правила рейса',`<p>Первые четыре участка безопасны. Дальше можно забрать груз или продолжить. Множитель показывает всю выплату с учётом входа. ${S.flight&&(S.flight.version??1)===1?'Для этого старого рейса сумма округляется вниз.':'Выплаты сохраняют дробную часть.'}</p>
 <p>Перед рейсом симулятор фиксирует секрет. Из него и вашего значения вычисляется один из четырёх исходов. Веса исходов по порядку — ${weights.join(' / ')}. При последнем исходе доставка автоматическая после седьмого участка.</p>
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

import {refCap,refFields,refSample,refPortion,refSplit} from './partners.mjs'
import {partnerPosition} from './community.mjs'
import {units} from './math.mjs'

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
export function inviteCode(){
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
export function crewEstimate(incoming,outgoing,assets,previous){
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
export function updateCrewExample(index,cost,num,p){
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
export function fundPreview(pct,expenses,gross,num){
 if(![pct,expenses,gross].every(Number.isSafeInteger)||pct<0||pct>100||expenses<0)return 'Проверьте значения'
 const cap=refCap(units(gross-expenses),pct)
 return 'Фонд до '+num(cap)+' мон. · площадке от '+num(gross-expenses-cap)+' мон.'
}
export function referralAdmin(s,num){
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
export function referralView(s,{cost,esc,icon,num}){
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

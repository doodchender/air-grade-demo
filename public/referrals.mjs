import {partnerShare} from './community.mjs'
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
export function crewEstimate(incoming,outgoing,previous){
 if(![incoming,outgoing,previous].every(n=>Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(units(n))))return null
 const loss=Math.max(0,incoming-outgoing)
 return {loss,payment:partnerShare(units(loss),previous)}
}
export function referralView(s,{cost,esc,icon,num}){
 const r=s.referral||{},demo=s.portable
 const code=demo?'NORTHFOX':r.code
 const base=location.protocol==='file:'?'https://doodchender.github.io/air-grade-demo/':(location.origin||'')+(demo?location.pathname||'/':'/')
 const link=demo?base+'?ref='+code+'#/referrals':code?base+'referrals?ref='+code:''
 const route=demo?'#/':'/'
 return `<section class="crewPage">
 <div class="crewHero">
 <div class="horizon"></div>${dropScene()}
 <div class="brief"><small>AIR GRADE &nbsp; / &nbsp; ЭКИПАЖ</small><h1>Пригласи друзей</h1>
 <p><b>50%</b> от чистого проигрыша приглашённого игрока. При потере 50 000 монет награда составит 25 000.</p>
 ${code?`<div class="share"><input aria-label="Ссылка на приглашение" readonly value="${esc(link)}" id="crewUrl"><button class="primary" data-a="copyinvite">Копировать</button></div>`:`<a class="signCrew" href="/account${inviteCode()?'?ref='+inviteCode():''}">Войти и получить ссылку ↗</a>`}
 <small>${demo?'Демо-ссылка открывает пример. Привязка и начисления работают на сервере.':code?'Ваш код · '+code:'Сначала войдите через Steam, Telegram или Google.'}</small></div></div>
 ${demo?'':`<div class="crewStats"><div>Приглашено<b>${r.invited||0}</b></div><div>Начислено${cost(r.earned||0)}</div><div>Доступно${cost(r.available||0)}</div><button data-a="refreshref">Обновить</button><button class="primary" data-a="commission" ${r.available?'':'disabled'}>Забрать</button></div>`}
 ${!demo&&r.joined?'<p class="joined">Код приглашения уже принят.</p>':!demo&&r.code&&r.eligible?`<form data-form="invite" class="enterCode"><label>Вас пригласили?<input placeholder="Код друга" name="code" value="${esc(inviteCode()||localStorage.pendingInvite||'')}" required minlength="16" maxlength="16" autocomplete="off"></label><button>Принять приглашение</button></form>`:''}
 <div class="crewGrid"><article><h2>Как это работает</h2>
 <ol><li><b>Отправьте ссылку</b>Друг входит в новый профиль и подтверждает код до первой операции. У каждого игрока один пригласивший.</li>
 <li><b>Сервер сверяет результат</b>Нужно 10 завершённых раундов и 24 часа после привязки. На момент расчёта осталось меньше одной монеты, нет предметов и открытого рейса.</li>
 <li><b>Получите разницу</b>Считаем половину всех взносов за вычетом списаний и остатка. Бесплатный старт, подарки и оборот в базу не входят. Округляем вниз и вычитаем уже начисленное. До 10 начислений за 24 часа на пригласившего.</li></ol></article>
 <article class="crewCalc"><h2>Расчёт награды</h2><p>Пример для пустого баланса и инвентаря. Введите суммы за всё время в целых монетах.</p>
 <label>Все взносы<input type="number" id="crewLoss" min="0" step="1" value="50000" inputmode="numeric"></label>
 <label>Выведено или списано<input type="number" id="crewOut" min="0" step="1" value="0" inputmode="numeric"></label>
 <label>Уже начислено вам<input type="number" id="crewPaid" min="0" step="1" value="0" inputmode="numeric"></label>
 <div>Чистый проигрыш<output id="crewAmount">${num(50000)}</output></div>
 <div>К начислению<strong id="crewAward">${cost(partnerShare(units(50000)))}</strong></div>
 <small>Виртуальные монеты без вывода. Пример не меняет баланс.</small>
 <a href="${route}account">${icon('user',17)}Мой профиль</a></article></div></section>`
}

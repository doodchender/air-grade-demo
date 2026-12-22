import {settledStats} from './operations.mjs'

export const providers={steam:'Steam',telegram:'Telegram',google:'Google'}
const insignia={
 steam:'<circle cx="12" cy="12" r="11.5" fill="#204866"/><g fill="none" stroke="white" stroke-width="1.5"><circle cx="16" cy="8" r="4.3"/><circle cx="16" cy="8" r="2.1"/><circle cx="8.5" cy="16.5" r="3.2"/><path d="M1 13l8 3.5M11.5 8.5l-3.6 5M16 12.5l-4.7 4" stroke-width="2.5"/></g>',
 telegram:'<circle cx="12" cy="12" r="11.5" fill="#269fdb"/><path fill="#fff" d="M5 11.6l13-5.1q1.1-.4.8 1l-2.1 10.1q-.2 1.1-1.3.4l-4.2-3.2q-.8-.5 0-1.2l4.7-4.4q.4-.5-.3-.2l-6.7 4.2q-.6.3-1.2.1l-2.6-.8q-1-.4-.1-.9"/>',
 google:'<path fill="#4285F4" d="M23 12.3q0-1.1-.2-2H12v4.3h6.2a5.4 5.4 0 0 1-2.3 3.5v2.8h3.7q3.4-3.1 3.4-8.6"/><path fill="#34A853" d="M12 23.5q4.7 0 7.6-2.6l-3.7-2.8q-1.6 1-3.9 1a7 7 0 0 1-6.6-4.8H1.6V17A11.5 11.5 0 0 0 12 23.5"/><path fill="#FBBC05" d="M5.4 14.3a7 7 0 0 1 0-4.6V7H1.6a11.5 11.5 0 0 0 0 10z"/><path fill="#EA4335" d="M12 .5A11.5 11.5 0 0 0 1.6 7l3.8 2.7a7 7 0 0 1 6.6-4.8q2.7 0 4.5 1.8l3.3-3.2Q16.6.5 12 .5"/>'
}
export function providerMark(name){
 return '<svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">'+insignia[name]+'</svg>'
}
function playerKind(s){
 return s.portable?'Демопрофиль':s.auth?.signedIn?'Выполнен вход':'Гостевой профиль'
}
export function playerEditor(s,{esc,image}){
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
export function playerView(s,ui,view,game){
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

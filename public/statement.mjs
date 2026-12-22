import {forecastSample} from './forecast.mjs'
const matchPreset=(now,ref)=>Object.keys(ref).every(key=>typeof ref[key]==='object'?now?.[key]&&matchPreset(now[key],ref[key]):now?.[key]===ref[key])
export function savedForecast(s,c){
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
export function portfolioTable(data,c){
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
export function statementCsv(data,c){
 const {means,series,p}=data
 const lines=[['Месяц',...dataCols.map(([,title])=>title),'Доля убыточных прогонов, %'],
 ...series.map((r,i)=>[i+1,...dataCols.map(([k])=>r[k]),r.losses*100]),
 [],['Итог с закрытием','Монет'],['Игроков в плюсе',means.winners],['Взносы',means.incoming],['Выводы',means.withdrawn],['Остаток',means.balance],['Комиссии',means.fees],['Расходы',means.expenses],['Получили рефереры',means.paid],['В резерве',means.reserve],['После холда',means.later],['Всего наград',means.partners],['Прибыль',means.result],['Убыточных прогонов (%)',data.ranges.result.loss],[],['За весь срок','5%','Медиана','95%'],...[['Прибыль','result'],['Выводы с остатками','payout'],['Награды','partners']].map(([label,key])=>[label,...['p05','median','p95'].map(n=>data.ranges[key][n])]),[],['Параметр','Значение'],...Object.entries({...c,...p})]
 const csv=lines.map(row=>row.map(v=>typeof v==='number'?String(+v.toFixed(4)).replace('.',','):v).join(';')).join('\r\n')
 return '\ufeff'+csv
}
export function statementFile(data,c){
 const csv=statementCsv(data,c)
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
 link.download='air-grade-'+c.months+'m.csv'
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}

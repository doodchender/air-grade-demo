import {growthStudy,growthSettings,growthFields,growthDefaults} from './growth.mjs'
import {growthSample} from './growth-sample.mjs'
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
export function growthPanel(storage,notify){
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

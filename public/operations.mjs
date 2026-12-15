import {quote,refund,cargo,units,coins,sum} from './math.mjs'
import {presets,distribution,economics} from './economy.mjs'
export function validateSettings(b,check){
 const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
 check(integer(b.rate,50,100)&&integer(b.cap,1,95)&&b.cap<b.rate&&integer(b.daily,1,100000),'Лимит должен быть меньше коэффициента. Проверьте значения.')
 const {cashback,chances,multipliers,rates,weights}=b
 const ordered=(arr,max,test)=>Array.isArray(arr)&&arr.length>0&&arr.length<=max&&arr.every((x,i)=>test(x)&&(!i||x>arr[i-1]))
 check(integer(cashback,0,100),'Кешбэк от 0 до 100%')
 check(ordered(chances,5,x=>integer(x,1,b.cap)),'Укажите до 5 шансов по возрастанию в пределах лимита')
 check(ordered(multipliers,5,x=>typeof x==='number'&&x>1&&x<=100&&Number(x.toFixed(2))===x),'До 5 множителей по возрастанию от 1,01 до 100')
 check(Array.isArray(weights)&&weights.length===4&&weights.every(x=>integer(x,1,1000)),'Укажите четыре веса от 1 до 1000')
 check(ordered(rates,8,x=>integer(x,0,10000))&&rates.length===8&&rates[0]===0,'Семь возрастающих выплат до 100×')
 check(integer(b.radar,76,100),'Коэффициент Пеленга от 76 до 100%')
 return {cashback,chances,multipliers,rates,weights,radar:b.radar}
}
export const activityDefaults={online:true,feed:true,min:72,max:128,seconds:6}
export function validateActivity({online,feed,min,max,seconds},check){
 check(typeof online==='boolean'&&typeof feed==='boolean'&&[min,max,seconds].every(Number.isInteger)&&min>=0&&max>=min&&max<=99999&&seconds>=2&&seconds<=120,'Проверьте диапазон онлайна и интервал от 2 до 120 секунд')
 return {online,feed,min,max,seconds}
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
export function activityAt(now,s,items){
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
export function settledStats(events){
 return [['Апгрейд','win','loss'],['Аирдроп','crash','delivery'],['Пеленг','radar']].map(([label,...kinds])=>{
  let rounds=0,staked=0,returned=0
  for(const {kind,details:d} of events)if(kinds.includes(kind)){
   rounds++
   staked+=units(d.stake)
   returned+=units(kind==='win'?d.price:kind==='loss'?d.cashback:d.payout)
  }
  return {label,rounds,staked:coins(staked),returned:coins(returned),profit:coins(staked-returned)}
 })
}

export const scenarioFields=[
 ['users','Игроки',100,1,1000],['days','Активных дней за месяц',20,1,30],['rounds','Раундов в день',10,1,100],
 ['stake','Вход в раунд',100,10,10000],['deposit','Первый взнос',2500,0,1000000],['gift','Бесплатный старт на игрока',0,0,1000000],['topup','Повторный взнос',1000,0,1000000],
 ['limit','Лимит довнесений за месяц',2,0,30],['keep','Оставлять к концу дня',2500,0,1000000],
 ['claim','Шанс забрать бонус в день, %',20,0,100],['fee','Расход на вывод, %',0,0,100],['cost','Прочие расходы за месяц',0,0,100000000],
 ['upgrade','Апгрейд, % раундов',50,0,100],['air','Аирдроп, % раундов',25,0,100],['multiple','Цена цели, × вход',2,2,100],['step','Выход на участке',7,1,7],
 ['runs','Прогонов',2000,100,10000],['seed','Зерно симуляции',4217,1,2147483647]
]
export const baseline=Object.fromEntries(scenarioFields.map(([key,,value])=>[key,value]))
export const indicators={net:'Результат после затрат',gross:'Игровой доход',volume:'Оборот',paid:'Выплаты в игре',incoming:'Взносы игроков',outgoing:'Выводы за месяц',liability:'Остатки у игроков',exposure:'Выводы с полным закрытием',bonus:'Бонусы',costs:'Расходы',sessions:'Сыграно раундов',more:'Игроков с довнесением',cashed:'Игроков с выводом',up:'Игроков в плюсе',short:'Не доиграли план'}
export async function monteCarlo(s,c=baseline,progress){
 for(const [key,label,,min,max] of scenarioFields)
  if(!Number.isInteger(c[key])||c[key]<min||c[key]>max)throw Error('Проверьте поле «'+label+'»')
 const {stake,users,rounds,days,runs,step}=c
 if(c.upgrade+c.air>100)throw Error('Суммарная доля режимов выше 100%')
 if(users*rounds*days*runs>250000000)throw Error('Уменьшите число прогонов или раундов до 250 млн игр суммарно')
 const price=stake*c.multiple,q=quote(stake,price,s)
 if(c.upgrade&&!q.valid)throw Error('Цена цели не подходит для текущего лимита шанса')
 const rng=scenarioRandom(c.seed),draw=()=>rng()*100
 const paidLoss=units(refund(stake,s.cashback)),paidWin=units(price),flightPay=units(cargo(stake,step,s.rates))
 const survive=sum(s.weights.slice(Math.max(0,step-4)))/sum(s.weights)
 const payouts=presets.flatMap(p=>distribution(p,stake,s.radar).outcomes.map(x=>units(x.payout)))
 const [upg,drop,rad]=economics(stake,price,step,presets[0],s)
 const margin=(c.upgrade*upg.margin+c.air*drop.margin+(100-c.upgrade-c.air)*rad.margin)/stake
 const samples=Object.fromEntries(Object.keys(indicators).map(k=>[k,[]]))
 const bet=units(stake),daily=units(s.daily),keep=units(c.keep),top=units(c.topup)
 let losses=0
 for(let run=0;run<runs;run++){
  let incoming=units(c.deposit)*users,bonus=units(c.gift)*users,outgoing=0,liability=0,paid=0,sessions=0,more=0,cashed=0,up=0,short=0
  for(let i=0;i<users;i++){
   let wallet=units(c.deposit+c.gift),added=0,taken=0,count=0
   for(let day=0;day<days;day++){
    if(draw()<c.claim){wallet+=daily;bonus+=daily}
    for(let n=0;n<rounds;n++){
     while(wallet<bet&&added<c.limit&&top){wallet+=top;incoming+=top;added++}
     if(wallet<bet)break
     const m=draw()
     const pay=m<c.upgrade?(rng()*q.size<q.threshold?paidWin:paidLoss):
       m<c.upgrade+c.air?(rng()<survive?flightPay:0):payouts[Math.floor(rng()*payouts.length)]
     wallet+=pay-bet;paid+=pay;count++
    }
    const cash=Math.max(0,wallet-keep)
    wallet-=cash;taken+=cash
   }
   sessions+=count;outgoing+=taken;liability+=wallet
   if(count<rounds*days)short++
   if(taken)cashed++
   if(added)more++
   if(taken+wallet>units(c.deposit)+added*top)up++
  }
  const volume=sessions*bet,gross=volume-paid,costs=units(c.cost)+Math.round(outgoing*c.fee/100)
  if(incoming-outgoing-liability!==gross-bonus)throw Error('Нарушен баланс модели')
  const net=gross-bonus-costs
  if(net<0)losses++
  const record={sessions,more,cashed,up,short}
  for(const [k,v] of Object.entries({net,gross,volume,paid,incoming,outgoing,liability,exposure:outgoing+liability,bonus,costs}))record[k]=coins(v)
  for(const k in samples)samples[k].push(record[k])
  if(progress&&(run+1)%Math.max(1,Math.floor(runs/40))===0)await progress(run+1,runs)
 }
 const summary={}
 for(const [k,a] of Object.entries(samples)){
  a.sort((x,y)=>x-y)
  const at=p=>a[Math.ceil(runs*p)-1]
  summary[k]={avg:sum(a)/runs,p05:at(.05),median:at(.5),p95:at(.95)}
 }
 return {summary,margin,lossPercent:100*losses/runs}
}

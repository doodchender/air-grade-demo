import {portfolioStudy} from './portfolio.mjs'
import {recoveryComparison} from './recovery.mjs'
import {partnerShare} from './community.mjs'
import {welcomeUnits,quote,refund,cargo,units,coins,sum} from './math.mjs'
import {presets,distribution,economics} from './economy.mjs'
export function checkPayouts({rate,cashback,rates,weights},check,mode){
 if(!mode||mode==='upgrade')check(rate+cashback<=100,'Сумма коэффициента и кешбэка не должна превышать 100%')
 if(!mode||mode==='takeoff')for(let j=1;j<=7;j++){
  const live=sum(weights.slice(Math.max(0,j-4)))
  check(live*rates[j]<=100*sum(weights),'Средняя выплата выше входа на участке '+j+'. Измените множитель или веса.')
 }
}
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
 checkPayouts(b,check)
 check(integer(b.radar,76,100),'Коэффициент Пеленга от 76 до 100%')
 const {extraDaily,extraChance}=b
 check(integer(extraDaily,0,100000)&&integer(extraChance,0,100),'Проверьте сумму и шанс доплаты')
 return {bonusVersion:2,extraDaily,extraChance,cashback,chances,multipliers,rates,weights,radar:b.radar}
}
export const activityDefaults={online:true,feed:true,min:72,max:128,seconds:6}
export function validateActivity({online,feed,min,max,seconds,realOnly},check){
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
   returned+=units(d.rebate||0)+units(kind==='win'?d.price:kind==='loss'?d.cashback:d.payout)
  }
  return {label,rounds,staked:coins(staked),returned:coins(returned),profit:coins(staked-returned)}
 })
}

export const dailyDefaults={daily:1,extraDaily:1,extraChance:20,bonusVersion:2}
export function upgradeBonus(s){
 if(s.bonusVersion===2)return null
 if((s.extraDaily===undefined&&s.daily===250)||(s.daily===5&&s.extraDaily===3&&s.extraChance===20))return dailyDefaults
 return {daily:s.daily,extraDaily:s.extraDaily??0,extraChance:s.extraChance??0,bonusVersion:2}
}
export const scenarioFields=[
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
export const baseline={...Object.fromEntries(scenarioFields.map(([key,,value])=>[key,value])),mixed:1,full:0,refill:0}
export const indicators={net:'Результат после затрат',partnerCost:'Реферальные выплаты',partnerAdjustment:'Из них сверх доли на конец месяца',gross:'Игровой доход',volume:'Оборот',paid:'Выплаты в игре',incoming:'Взносы игроков',outgoing:'Выводы за месяц',liability:'Остатки у игроков',exposure:'Выводы с полным закрытием',bonus:'Все бонусы и защита',rebates:'Из них защита новичков',claims:'Получений за месяц',extras:'Выпало доплат',costs:'Расходы',sessions:'Сыграно раундов',more:'Игроков с довнесением',cashed:'Игроков с выводом',up:'Всех профилей в плюсе',even:'Всех профилей в нуле',down:'Всех профилей в минусе',short:'Не доиграли план'}
// Only simulation behaviour differs by profile. Live draws never use player history.
const profiles=[
 {name:'Только бонус',weight:10,pace:0,layout:0},
 {name:'Нерегулярные',weight:30,pace:.5,layout:0},
 {name:'Регулярные',weight:45,pace:1,layout:1},
 {name:'Активные',weight:15,pace:2,layout:3}
]
export async function monteCarlo(s,c=baseline,progress){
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
export function journalSummary(days,now,archive,events){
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

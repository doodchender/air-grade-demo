import {distribution,presets} from './economy.mjs'
import {quote,units,welcomeUnits,refund,cargo,sum} from './math.mjs'
import {refCap,refPortion} from './partners.mjs'
import {scenarioFields} from './operations.mjs'

const growthKeys=['users','retention','runs','seed','days','rounds','stake','deposit','gift','topup','limit','keep','claim','fee','cost','invited','newcomers','upgrade','air','multiple','step','orbitPct']
export const growthFields=[
 ['maximum','Проверить до, чел./мес.',45,1,200],['pricePerUser','Цена привлечения, мон.',0,0,1000000],
 ['targetPct','Цель без убыточных месяцев, %',95,1,100],
 ...growthKeys.map(k=>scenarioFields.find(f=>f[0]===k)),
 ['passive','Только бонусы, %',10,0,100],['casual','Половина раундов, %',30,0,100],['heavy','Двойной темп, %',15,0,100]
]
export const growthDefaults={...Object.fromEntries(growthFields.map(([k,,v])=>[k,v])),mixed:0,first:1,runs:10000}
export function growthSettings(s){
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
export async function growthStudy(s,c,progress){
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

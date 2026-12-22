import {refDefaults,refPlan} from './partners.mjs'
import {units,coins} from './math.mjs'

// Day t is the end of day t (UTC boundary before day t+1). The event tape
// lets us reuse the same player draws while settling across all hosts at once.
export function portfolioStudy(c,policy){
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
  if(!person.ref)return
  if(funded)person.funded=true
  if(!person.funded)return
  lossChanges[day]+=loss-(person.booked||0)
  person.booked=loss
  if(person.pending){person.pending.until=day;person.pending=null}
  if(balance<300&&rounds>=p.minRounds&&loss>0){
   const event={guest:person.number,rounds,loss,hours:wait*24,due:day+wait,until:Infinity,base:0}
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
  const due=candidates.filter(r=>r.due<r.until).sort((a,b)=>a.due-b.due||a.guest-b.guest)
  const bases=new Map(),queue=new Uint32Array(hosts)
  let earned=0,committed=0,group=0,drawn=0,scheduled=0,eligible=[],saved=0,paid=0
  let approvals=0,previous=0,operating=0,fees=0
  const to=end+wait
  for(let day=1;day<=to;day++){
   if(day<=end){
    group+=lossChanges[day];drawn+=cash[day]
   }
   while(scheduled<due.length&&due[scheduled].due===day){
    const r=due[scheduled++]
    r.base=bases.get(r.guest)||0
    if(r.loss>r.base)eligible.push(r)
   }
   if(eligible.length){
    eligible=eligible.filter(e=>day<e.until)
    const costs=extra+Math.round(fixed*Math.min(day,end)/30)+Math.round(drawn*c.fee/100)
    const plan=refPlan(p,group-costs,committed,eligible)
    if(plan.allocated){
     for(const a of plan.awards){
      bases.set(a.guest,a.loss)
      if(a.amount){
       const host=a.guest%hosts
       earned+=a.amount;approvals++
       if(queue[host]++<p.dailyLimit)paid+=a.amount
       else backlog.push([host,a.amount])
      }
     }
     committed+=plan.allocated
     eligible=[]
    }
   }
   if(day<=end&&day%30===0){
    const i=day/30-1,m=months[i]
    const awards=committed-previous
    previous=committed
    // Terminal cashouts are included in final settlement only.
    const charge=Math.round((drawn-(day===end?totals.balance:0))*c.fee/100)-fees
    fees+=charge
    const result=coins(totals[i]-charge-fixed-(i?0:extra))-awards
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
   if(day>=end&&scheduled===due.length&&!eligible.length)break
  }
  if(fees!==Math.round(totals.outgoing*c.fee/100))throw Error('Расходы на вывод не совпадают')
  if(drawn!==totals.outgoing+totals.balance||earned!==committed)throw Error('Ошибка сверки выплат')
  const charges=Math.round(drawn*c.fee/100),expenses=fixed*c.months+extra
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

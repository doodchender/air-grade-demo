import {units} from './math.mjs'

export const refDefaults={periodDays:180,holdDays:30,budgetPct:25,sharePct:50,delayHours:24,minRounds:10,dailyLimit:10,expenses:0}
export const refFields=[
 ['periodDays','Расчётный период, дней',1,730],
 ['holdDays','Холд, дней',1,365],['budgetPct','Лимит от чистой прибыли, %',0,100],
 ['sharePct','Доля от потери, %',0,100],['delayHours','Задержка статистики, ч',1,168],
 ['minRounds','Минимум раундов',1,10000],['dailyLimit','Начислений за 24 ч',1,1000],
 ['expenses','Расходы за период, мон.',0,1000000000]
]
export function validateRefPolicy(b,check){
 return Object.fromEntries(refFields.map(([key,label,min,max])=>{
  check(Number.isSafeInteger(b[key])&&b[key]>=min&&b[key]<=max,label+' · от '+min+' до '+max)
  return [key,b[key]]
 }))
}
export function refPortion(valueUnits,pct){
 return Number(BigInt(Math.max(0,valueUnits))*BigInt(pct)/30000n)
}
// All competing awards are priced together. Equal fractional parts use stable guest IDs.
export function refSplit(requests,budget){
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
export function refCap(profitUnits,pct){
 return Number(BigInt(Math.max(0,profitUnits))*BigInt(pct)/(300n*BigInt(100+pct)))
}
export function refPlan(p,profitUnits,committed,entries){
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
export function refSample(p,now,admin){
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

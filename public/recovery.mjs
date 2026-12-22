import {partnerShare} from './community.mjs'
import {coins,units,quote,refund} from './math.mjs'

// A parallel ledger. It never changes the player's wallet, draw order or live rules.
export const holdDays=[0,7,30,60,90]
export function recoveryComparison(){
 const history=holdDays.map(days=>({days,fees:0,excess:0,affected:0,any:0,net:[],over:[]}))
 const closing={before:0,quarter:0,pool:0,negative:0,zero:0,baseLoss:0,closedNet:0,runs:0}
 let group,base
 function start(){
  base=0
  group=holdDays.map(()=>({fees:0,excess:0,affected:0}))
 }
 // Pending positions survive quiet days only. On the boundary day assume payment
 // was released before the player came back, so late returns can still cost money.
 function activity(p,date){
  if(!p.pendingShare)return
  const gap=date-p.pendingDate
  for(let i=1;i<holdDays.length&&holdDays[i]<=gap;i++){
   p.released[i]=Math.max(p.released[i],p.pendingShare)
  }
  p.pendingShare=0
 }
 function empty(p,date,netLoss){
  const share=partnerShare(netLoss)
  if(!share)return
  p.released??=holdDays.map(()=>0)
  p.released[0]=Math.max(p.released[0],share)
  p.pendingShare=share;p.pendingDate=date
 }
 function leave(p,date){
  if(!p.ref||p.games<10)return
  activity(p,date)
  // Assume all remaining assets are liquidated on departure. Book every final
  // entitlement even if its payment date falls outside the study window.
  const finalShare=partnerShare(-p.delta)
  for(let i=0;i<holdDays.length;i++){
   const released=Math.max(p.released?.[i]||0,i===0?p.partnerPaid||0:0)
   const excess=Math.max(0,released-finalShare)
   group[i].fees+=finalShare+excess
   group[i].excess+=excess
   group[i].affected+=Number(excess>0)
  }
 }
 function month(netBeforeReferrals){base+=netBeforeReferrals}
 function finish(exitFee=0){
  const before=coins(base-exitFee)
  const entitlement=group[0].fees-group[0].excess
  const pool=Math.min(entitlement,partnerShare(base-exitFee))
  closing.quarter+=Math.min(entitlement,Math.max(0,Math.floor((base-exitFee)/units(4))))
  closing.before+=before
  closing.pool+=pool
  closing.closedNet+=before-entitlement
  closing.negative+=Number(before-entitlement<0)
  closing.zero+=Number(pool===0)
  closing.baseLoss+=Number(before<0)
  closing.runs++
  for(let i=0;i<group.length;i++){
   const x=group[i],h=history[i]
   h.fees+=x.fees;h.excess+=x.excess;h.affected+=x.affected;h.any+=Number(x.excess>0)
   h.net.push(before-x.fees);h.over.push(x.excess)
  }
 }
 function report(){
  return history.map(h=>{
   const runs=h.net.length
   if(!runs)throw Error('Нет прогонов')
   const mean=h.net.reduce((a,b)=>a+b,0)/runs
   h.over.sort((a,b)=>a-b)
   return {days:h.days,fees:h.fees/runs,excess:h.excess/runs,p95:h.over[Math.ceil(runs*.95)-1],
    affected:h.affected/runs,any:h.any*100/runs,net:mean,loss:h.net.filter(x=>x<0).length*100/runs}
  })
 }
 function budget(){
  const {before,pool,quarter,negative,zero,baseLoss,closedNet,runs}=closing
  return {quarter:quarter/runs,afterQuarter:(before-quarter)/runs,before:before/runs,pool:pool/runs,after:(before-pool)/runs,loss:baseLoss*100/runs,zero:zero*100/runs,
    closedNet:closedNet/runs,closedLoss:negative*100/runs}
 }
 return {start,activity,empty,leave,month,finish,report,budget}
}

// Isolate a recovery and permanent exit after an earlier full loss. The timing
// buckets are illustrative, not estimates of actual player behaviour.
export function recoveryStress({rate,cap,cashback},late=[50,20,5,3,2]){
 const size=100,first=5000,second=3000,target=10000
 if(late.length!==5||late.some(n=>!Number.isInteger(n)||n<0)||late.reduce((n,x)=>n+x,0)>size)throw Error('Проверьте число возвратов')
 const q=quote(second,target,{rate,cap})
 if(!q.valid)throw Error('Для примера требуется допустимый апгрейд 3 000 → 10 000')
 const chance=q.threshold/q.size
 const initial=partnerShare(units(first))
 const afterWin=partnerShare(units(first+second-target))
 const afterLoss=partnerShare(units(first+second-refund(second,cashback)))
 const returning=late.reduce((n,x)=>n+x,0)
 const fair=(size-returning)*initial+returning*(chance*afterWin+(1-chance)*afterLoss)
 return holdDays.map((days,i)=>{
  const tooLate=late.slice(i).reduce((n,x)=>n+x,0)
  const excess=tooLate*chance*(initial-afterWin)
  return {days,chance,tooLate,affected:tooLate*chance,excess,fees:fair+excess}
 })
}

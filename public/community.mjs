import {units,coins} from './math.mjs'
export const joinDelay=86400000
export const initialCoins=2500
// All sums are integer 1/300 coin units until the final whole-coin award.
export function partnerShare(netUnits,alreadyPaid=0){
 if(!Number.isSafeInteger(netUnits)||!Number.isSafeInteger(alreadyPaid)||alreadyPaid<0)throw Error('Проверьте сумму')
 return Math.max(0,Math.floor(netUnits/units(2))-alreadyPaid)
}
// Recompute from lifetime totals. A correction is a comparison with past payments,
// not a new debit to post each time the profile is read.
export function partnerPosition(netUnits,paid,closed){
 const share=partnerShare(netUnits)
 const difference=share-paid
 if(!Number.isSafeInteger(paid)||paid<0)throw Error('Проверьте начисления')
 return {loss:coins(Math.max(0,netUnits)),share,
  correction:Math.max(0,-difference),held:closed?0:Math.max(0,difference),
  payment:closed?Math.max(0,difference):0}
}
export function publicRound({kind,ts,details:d},name){
 if(!['win','loss','crash','delivery','radar'].includes(kind))return null
 const upgrade=kind==='win'||kind==='loss'
 const payout=upgrade?(kind==='win'?d.price:d.cashback):d.payout
 const mode=upgrade?'Апгрейд':kind==='radar'?(d.centers?.[0]==='orbit'?'Орбита':'Пеленг'):'Аирдроп'
 return {name,ts,mode,stake:d.stake,pay:coins(units(payout)+units(d.rebate||0)),...(upgrade?{item:d.item}:{})}
}
export function localRounds(events){
 return events.map(e=>publicRound(e,'Вы')).filter(Boolean).slice(0,10)
}
export function mixRounds(live,synthetic){
 const combined=[]
 for(let i=0;i<Math.max(live.length,synthetic.length);i++){
  if(live[i])combined.push(live[i])
  if(synthetic[i])combined.push({...synthetic[i],demo:true})
 }
 return combined
}

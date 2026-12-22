import {quote,refund,cargo,sum,units,coins} from './math.mjs'
// A receiver contributes to its own sector and both neighbours. Index 0 is north.
export const presets=[[0,4,8],[0,2,7],[11,0,1],[0,0,0]]
const sectorIndex=i=>Number.isInteger(i)&&i>=0&&i<12
export const isOrbit=a=>Array.isArray(a)&&a.length===2&&a[0]==='orbit'&&sectorIndex(a[1])
export const validArray=a=>isOrbit(a)||Array.isArray(a)&&a.length===3&&a.every(sectorIndex)
export function covers(center,sector){
 const d=Math.abs(center-sector)
 return d<=1||d===11
}
export const signalPay=(stake,radar,hits)=>stake*radar*hits/75
export function echo(centers,sector,stake,radar,version=2){
 if(isOrbit(centers)){
  const offset=(sector-centers[1]+12)%12
  const hits=offset===0?3:offset>=5&&offset<=7?0:1
  return {hits,payout:hits===3?stake*(12*radar-800)/100:hits===1?stake:0}
 }
 const hits=centers.filter(c=>covers(c,sector)).length
 const pay=signalPay(stake,radar,hits)
 return {hits,payout:version===1?Math.floor(pay):pay}
}
export function distribution(centers,stake,radar){
 const outcomes=Array.from({length:12},(_,i)=>echo(centers,i,stake,radar))
 const counts=[0,0,0,0]
 for(const o of outcomes)counts[o.hits]++
 return {counts,outcomes,chance:(12-counts[0])/12,expected:coins(sum(outcomes.map(o=>units(o.payout))))/12}
}
export function economics(stake,price,step,centers,s){
 const {threshold,size,valid}=quote(stake,price,s)
 const p=threshold/size
 const survival=sum(s.weights.slice(Math.max(0,step-4)))/sum(s.weights)
 const radar=distribution(centers,stake,s.radar)
 return [
  ['Апгрейд',p,valid?p*price+(1-p)*refund(stake,s.cashback):null],
  ['Аирдроп',survival,survival*cargo(stake,step,s.rates)],
  ['Пеленг',radar.chance,radar.expected]
 ].map(([label,chance,pay])=>({label,chance,pay,margin:pay===null?null:stake-pay}))
}

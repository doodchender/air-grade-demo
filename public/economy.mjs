import {quote,refund,cargo,sum} from './math.mjs'
// A receiver contributes to its own sector and both neighbours. Index 0 is north.
export const presets=[[0,4,8],[0,2,7],[11,0,1],[0,0,0]]
export const validArray=a=>Array.isArray(a)&&a.length===3&&a.every(i=>Number.isInteger(i)&&i>=0&&i<12)
export function covers(center,sector){
 const d=Math.abs(center-sector)
 return d<=1||d===11
}
export function echo(centers,sector,stake,radar){
 const hits=centers.filter(c=>covers(c,sector)).length
 return {hits,payout:Math.floor(stake*radar*hits/75)}
}
export function distribution(centers,stake,radar){
 const outcomes=Array.from({length:12},(_,i)=>echo(centers,i,stake,radar))
 const counts=[0,0,0,0]
 for(const o of outcomes)counts[o.hits]++
 return {counts,outcomes,chance:(12-counts[0])/12,expected:sum(outcomes.map(o=>o.payout))/12}
}
export function economics(stake,price,step,centers,s){
 const {odds,valid}=quote(stake,price,s)
 const p=odds/10000
 const survival=sum(s.weights.slice(Math.max(0,step-4)))/sum(s.weights)
 const radar=distribution(centers,stake,s.radar)
 return [
  ['Апгрейд',p,valid?p*price+(1-p)*refund(stake,s.cashback):null],
  ['Аирдроп',survival,survival*cargo(stake,step,s.rates)],
  ['Пеленг',radar.chance,radar.expected]
 ].map(([label,chance,pay])=>({label,chance,pay,margin:pay===null?null:stake-pay}))
}

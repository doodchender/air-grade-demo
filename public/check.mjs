import {echo,validArray} from './economy.mjs'
import {withWelcome,dailyPrize,quote,upgradeResult,refund,message,sample,cargo,sum,failure} from './math.mjs'
const bytes=t=>new TextEncoder().encode(t)
export async function verify(d){
 if(![1,2].includes(d.version??1))return false
 const {mode,client,nonce,secret,commitment,ticket}=d.proof
 const raw=await crypto.subtle.digest('SHA-256',bytes(secret))
 if(Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('')!==commitment)return false
 const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const size=mode==='daily'?100:mode==='radar'?12:mode==='upgrade'?(d.version===2?d.price*100:10000):sum(d.weights)
 let result=null
 for(let i=0;result===null;i++){
  const block=await crypto.subtle.sign('HMAC',key,bytes(message(mode,client,nonce,i)))
  result=sample(new Uint8Array(block),size)
 }
 if(result!==ticket)return false
 if(mode==='daily'){
  if(![d.daily,d.extraDaily,d.extraChance].every(Number.isInteger)||d.daily<1||d.daily>100000||d.extraDaily<0||d.extraDaily>100000||d.extraChance<0||d.extraChance>100)return false
  const calculated=dailyPrize(d.proof,d)
  return d.version===2&&d.payout===calculated.payout&&d.extra===calculated.extra
 }
 if(d.slot!==undefined||d.rebate!==undefined){
  if(!Number.isInteger(d.slot)||d.slot<0||d.slot>3||withWelcome(d,d.slot).rebate!==d.rebate)return false
 }
 if(mode==='radar'){
  if(!validArray(d.centers))return false
  const o=echo(d.centers,ticket,d.stake,d.radar,d.version??1)
  return d.hits===o.hits&&d.payout===o.payout
 }
 if(mode==='flight'){
  const stop=failure(ticket,d.weights)
  return d.commitment===commitment&&d.stop===stop&&d.step>=1&&d.step<=7&&d.step<=stop&&d.lost===(stop===d.step)&&d.payout===(d.lost?0:cargo(d.stake,d.step,d.rates,d.version??1))
 }
 const q=quote(d.stake,d.price,d)
 if(mode!=='upgrade'||!q.valid)return false
 if(d.version===2){
  const expected=upgradeResult(d.proof,d.stake,d.price,{...d,cashback:d.percent})
  return ['odds','threshold','size','roll','win','cashback'].every(k=>d[k]===expected[k])
 }
 const odds=Math.min(d.cap*100,Math.floor(d.stake*d.rate*100/d.price))
 return odds===d.odds&&ticket===d.roll&&d.win===(ticket<odds)&&d.cashback===(d.win?0:Math.floor(refund(d.stake,d.percent)))
}

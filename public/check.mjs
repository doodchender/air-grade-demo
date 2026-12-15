import {echo,validArray} from './economy.mjs'
import {quote,refund,message,sample,cargo,sum,failure} from './math.mjs'
const bytes=t=>new TextEncoder().encode(t)
export async function verify(d){
 const {mode,client,nonce,secret,commitment,ticket}=d.proof
 const raw=await crypto.subtle.digest('SHA-256',bytes(secret))
 if(Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('')!==commitment)return false
 const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const size=mode==='radar'?12:mode==='upgrade'?10000:sum(d.weights)
 let result=null
 for(let i=0;result===null;i++){
  const block=await crypto.subtle.sign('HMAC',key,bytes(message(mode,client,nonce,i)))
  result=sample(new Uint8Array(block),size)
 }
 if(result!==ticket)return false
 if(mode==='radar'){
  if(!validArray(d.centers))return false
  const o=echo(d.centers,ticket,d.stake,d.radar)
  return d.hits===o.hits&&d.payout===o.payout
 }
 if(mode==='flight'){
  const stop=failure(ticket,d.weights)
  return d.commitment===commitment&&d.stop===stop&&d.step<=stop&&d.lost===(stop===d.step)&&d.payout===(d.lost?0:cargo(d.stake,d.step,d.rates))
 }
 const q=quote(d.stake,d.price,d)
 return mode==='upgrade'&&q.valid&&q.odds===d.odds&&ticket===d.roll&&d.win===(ticket<q.odds)&&d.cashback===(d.win?0:refund(d.stake,d.percent))
}

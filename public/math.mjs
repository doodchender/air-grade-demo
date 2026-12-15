// Whole coin stakes. Store the balance in 1/300 units so both /100 and /75 are exact.
export const units=coins=>Math.round(coins*300)
export const coins=n=>n/300
export const addCoins=(amount,delta)=>coins(units(amount)+units(delta))
export function quote(stake,price,rules) {
 const {rate,cap}=rules
 const maxStake=price>1?Math.min(price-1,Math.ceil(price*cap/rate)):0
 const valid=Number.isSafeInteger(stake)&&Number.isSafeInteger(price)&&price<=1000000&&stake>0&&stake<=maxStake
 const size=price*100
 const threshold=valid?Math.min(stake*rate,price*cap):0
 // odds in basis points for the dial only. Compare the ticket against the integer threshold.
 return {maxStake,valid,size,threshold,odds:valid?threshold*100/price:0}
}
export function upgradeResult(proof,stake,price,s){
 const {odds,size,threshold,valid}=quote(stake,price,s)
 if(!valid||proof.ticket<0||proof.ticket>=size)throw Error('Недопустимый расчёт')
 const win=proof.ticket<threshold
 return {version:2,proof,stake,price,odds,threshold,size,roll:proof.ticket*10000/size,win,cap:s.cap,rate:s.rate,percent:s.cashback,cashback:win?0:refund(stake,s.cashback)}
}

// An eighth checkpoint is a scheduled return after passing all seven.
export const rates = [0,25,50,75,95,122,180,355]
export const weights=[1,1,1,1]
export const cargo=(stake,step,table=rates,version=2)=>version===1?Math.floor(stake*table[step]/100):stake*table[step]/100
export const sum=arr=>arr.reduce((a,b)=>a+b,0)
export const risk=(step,w=weights)=>step<4?0:100*w[step-4]/sum(w.slice(step-4))
export function failure(ticket,w){
 for(let i=0;i<w.length;i++) if((ticket-=w[i])<0)return i+5
 throw Error('Неверный номер')
}
export const message=(mode,client,nonce,counter)=>JSON.stringify(['air-v1',mode,client,nonce,counter])
export function sample(bytes,size){
 if(!Number.isSafeInteger(size)||size<=0||size>4294967296)throw Error('Недопустимый диапазон')
 const limit=Math.floor(4294967296/size)*size
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 for(let i=0;i<bytes.length;i+=4){
  const n=view.getUint32(i)
  if(n<limit)return n%size
 }
 return null
}
export const refund=(stake,percent)=>stake*percent/100
export const proofText = (id,stake,stop,salt)=>[id,stake,stop,salt].join('|')
export function dailyPrize(proof,{daily,extraDaily,extraChance}){
 const extra=proof.ticket<extraChance?extraDaily:0
 return {version:2,proof,daily,extraDaily,extraChance,extra,payout:daily+extra}
}
// One shared sequence per demo profile. Never pay more than the uncovered loss.
export function welcomeUnits(slot,bet,pay){
 const loss=Math.max(0,bet-pay)
 if(slot===1)return Math.min(30000,loss)
 if(slot===2||slot===3)return Math.min(15000,Math.floor(loss/2))
 return 0
}
export function withWelcome(d,slot){
 const paid=d.win===undefined?d.payout:d.win?d.price:d.cashback
 const rebate=coins(welcomeUnits(slot,units(d.stake),units(paid)))
 return {...d,slot,rebate}
}

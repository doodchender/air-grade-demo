// Costs are whole demo credits. Odds and the draw use 10,000 equal outcomes.
export function quote(stake, price, rules) {
  const maxStake = Math.min(price - 1, Math.ceil(price * rules.cap / rules.rate))
  const odds = price > 0 ? Math.min(rules.cap * 100, Math.floor(stake * rules.rate * 100 / price)) : 0
  return { maxStake, odds, valid: stake > 0 && stake <= maxStake && odds > 0 }
}

// An eighth checkpoint is a scheduled return after passing all seven.
export const rates = [0,25,50,75,95,122,180,355]
export const weights=[1,1,1,1]
export const cargo=(stake,step,table=rates)=>Math.floor(stake*table[step]/100)
export const sum=arr=>arr.reduce((a,b)=>a+b,0)
export const risk=(step,w=weights)=>step<4?0:100*w[step-4]/sum(w.slice(step-4))
export function failure(ticket,w){
 for(let i=0;i<w.length;i++) if((ticket-=w[i])<0)return i+5
 throw Error('Неверный номер')
}
export const message=(mode,client,nonce,counter)=>JSON.stringify(['air-v1',mode,client,nonce,counter])
export function sample(bytes,size){
 const limit=Math.floor(4294967296/size)*size
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 for(let i=0;i<bytes.length;i+=4){
  const n=view.getUint32(i)
  if(n<limit)return n%size
 }
 return null
}
export const refund=(stake,percent)=>Math.floor(stake*percent/100)
export const proofText = (id,stake,stop,salt)=>[id,stake,stop,salt].join('|')

// Standalone browser simulator. No remote requests, credentials or real wallet.
import {quote,refund,message,sample,cargo,sum,failure,rates,weights} from './public/math.mjs'
import {echo,validArray} from './public/economy.mjs'
export function demoStore(storage,items,starter){
 const key='air-portable-v1'
 const options={cap:80,rate:94,cashback:2,radar:93,rates,weights,daily:250,rev:1,chances:[10,25,50,75,80],multipliers:[1.5,2,3,5,10]}
 const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('')
 const encode=t=>new TextEncoder().encode(t)
 const create=()=>({player:{id:1,name:'NorthFox',balance:100000,claimed:0},inventory:starter.map((item,id)=>({id:id+1,item,price:items[item].price})),events:[],next:starter.length+1,serial:1,flight:null})
 const check=(ok,msg='Проверьте выбранные значения')=>{if(!ok)throw Error(msg)}
 const fresh=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
 const hash=async t=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(t))))
 return async function local(path,b={}){
  const u=JSON.parse(storage.getItem(key)||'null')||create()
  const now=Date.now(),player=u.player
  const add=item=>{const id=u.next++;u.inventory.push({id,item,price:items[item].price});return id}
  const record=(amount,kind,details={})=>{
   check(player.balance+amount>=0,'Недостаточно монет')
   player.balance+=amount
   u.events.unshift({id:(u.events[0]?.id||0)+1,owner:1,ts:now,name:player.name,amount,kind,details})
   u.events.length=Math.min(100,u.events.length)
  }
  u.secret??=fresh()
  const draw=async(mode,size)=>{
   const {secret,serial:nonce}=u,commitment=await hash(secret),{client}=b
   check(b.commitment===commitment&&b.nonce===nonce,'Обновите страницу для нового раунда')
   const hmac=await crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
   let ticket=null
   for(let i=0;ticket===null;i++){
    const block=await crypto.subtle.sign('HMAC',hmac,encode(message(mode,client,nonce,i)))
    ticket=sample(new Uint8Array(block),size)
   }
   u.secret=fresh();u.serial++
   return {secret,nonce,client,commitment,mode,ticket}
  }
  let result
  const bet=()=>check(Number.isInteger(b.stake)&&b.stake>=10&&b.stake<=10000&&b.stake<=player.balance,'Проверьте баланс и сумму')
  switch(path){
   case 'state':break
   case 'name':check(b.name.trim().length>=2&&b.name.length<=20);player.name=b.name.trim();break
   case 'daily':check(now-player.claimed>=86400000);player.claimed=now;record(options.daily,'daily');break
   case 'buy':record(-items[b.item].price,'buy',{item:b.item});result={received:add(b.item)};break
   case 'sell':{
    const x=u.inventory.find(x=>x.id===b.id)
    check(x);record(x.price,'sell',{item:x.item});u.inventory=u.inventory.filter(y=>y!==x);break
   }
   case 'upgrade':{
    const source=u.inventory.filter(x=>b.ids.includes(x.id))
    check(source.length===b.ids.length&&source.length<=6&&Number.isInteger(b.extra)&&b.extra>=0&&b.extra<=player.balance)
    const stake=sum(source.map(x=>x.price))+b.extra,price=items[b.target].price
    const {odds,valid}=quote(stake,price,options)
    check(valid&&odds===b.odds)
    const proof=await draw('upgrade',10000),roll=proof.ticket,win=roll<odds
    const {cap,rate,cashback:percent}=options,cashback=win?0:refund(stake,percent)
    result={proof,stake,odds,price,item:b.target,win,roll,cap,rate,percent,cashback}
    u.inventory=u.inventory.filter(x=>!source.includes(x))
    if(win)result.received=add(b.target)
    record(cashback-b.extra,win?'win':'loss',result);break
   }
   case 'radar':{
    bet();check(validArray(b.centers))
    const {stake,centers}=b,{radar}=options,proof=await draw('radar',12)
    result={proof,stake,centers,radar,...echo(centers,proof.ticket,stake,radar)}
    record(result.payout-stake,'radar',result);break
   }
   case 'takeoff':{
    bet();check(!u.flight)
    const proof=await draw('flight',sum(weights))
    u.flight={stake:b.stake,flight:crypto.randomUUID(),nonce:proof.nonce,step:0,weights,rates,commitment:proof.commitment}
    u.pending=proof;record(-b.stake,'takeoff',{...u.flight});result={step:0};break
   }
   case 'land':case 'advance':{
    const f=u.flight
    check(f&&b.flight===f.flight&&b.step===f.step)
    const step=f.step+Number(path==='advance'),stop=failure(u.pending.ticket,weights)
    check(step>=1&&step<=7)
    f.step=step;result={step}
    if(path==='advance'&&step<7&&step!==stop)break
    const lost=step===stop,payout=lost?0:cargo(f.stake,step)
    result={...f,stop,lost,payout,proof:u.pending}
    record(payout,lost?'crash':'delivery',result);u.flight=null;delete u.pending;break
   }
   default:throw Error('Доступно в серверной версии')
  }
  const fair={nonce:u.serial,commitment:await hash(u.secret)}
  storage.setItem(key,JSON.stringify(u))
  return {state:{items,player,flight:u.flight,inventory:u.inventory,events:u.events,rules:options,draws:[],fair,now},result}
 }
}

import {refDefaults,validateRefPolicy} from './public/partners.mjs'
import {journalSummary,upgradeBonus,checkPayouts,dailyDefaults,validateSettings,activityDefaults,validateActivity} from './public/operations.mjs'
// Standalone browser simulator. No remote requests, credentials or real wallet.
import {withWelcome,dailyPrize,quote,upgradeResult,addCoins,message,sample,cargo,sum,failure,rates,weights} from './public/math.mjs'
import {echo,validArray} from './public/economy.mjs'
export function demoStore(storage,items,starter){
 const key='air-portable-v1'
 const defaults={refPolicy:refDefaults,activity:activityDefaults,cap:80,rate:94,cashback:2,radar:93,rates,weights,...dailyDefaults,rev:1,chances:[10,25,50,75,80],multipliers:[1.5,2,3,5,10]}
 const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('')
 const encode=t=>new TextEncoder().encode(t)
 const create=()=>({player:{id:1,name:'NorthFox',balance:100000,claimed:0,rounds:0,avatar:11,pin:null},inventory:starter.map((item,id)=>({id:id+1,item,price:items[item].price})),events:[],next:starter.length+1,serial:1,flight:null})
 const check=(ok,msg='Проверьте выбранные значения')=>{if(!ok)throw Error(msg)}
 const fresh=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
 const hash=async t=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(t))))
 // Serialize the entire read/draw/write transaction, including asynchronous Web Crypto.
 let queue=Promise.resolve()
 function transact(fn){
  if(globalThis.navigator?.locks?.request)return globalThis.navigator.locks.request(key,fn)
  const next=queue.then(()=>fn())
  queue=next.catch(()=>{})
  return next
 }
 return (path,b={})=>transact(()=>local(path,b))
 async function local(path,b){
  if(path==='reset'){storage.removeItem(key);return}
  const before=storage.getItem(key)
  const u=JSON.parse(before||'null')||create()
  const migrate=u.options&&upgradeBonus(u.options)
  if(migrate)u.options={...u.options,...migrate,rev:u.options.rev+1}
  let options={...defaults,...u.options,refPolicy:{...refDefaults,...u.options?.refPolicy}}
  const conflict=()=>{throw Object.assign(Error('Состояние изменилось. Проверьте сумму и выбор.'),{status:409})}
  if(path!=='state'&&b.last!==undefined&&b.last!==(u.events[0]?.id||0))conflict()
  if(path!=='state'&&b.rev!==undefined&&b.rev!==options.rev)conflict()
  const now=Date.now(),player=u.player
  const older=player.rounds===undefined
  if(older)player.rounds=u.events.length>=100?3:Math.min(3,u.events.filter(e=>['win','loss','radar','takeoff'].includes(e.kind)).length)
  const reserve=()=>player.rounds<3?++player.rounds:0
  const add=item=>{const id=u.next++;u.inventory.push({id,item,price:items[item].price});return id}
  const record=(amount,kind,details={})=>{
   check(addCoins(player.balance,amount)>=0,'Недостаточно монет')
   player.balance=addCoins(player.balance,amount)
   u.events.unshift({id:(u.events[0]?.id||0)+1,owner:1,ts:now,name:player.name,amount,kind,details})
   if(u.events.length>100){
    const e=u.events.pop(),stamp=Math.floor(e.ts/86400000)*86400000
    u.archive??={}
    u.archive[stamp]=journalSummary(0,now,u.archive[stamp]?{[stamp]:u.archive[stamp]}:{},[e])
   }
  }
  u.secret??=fresh()
  const draw=async(mode,size)=>{
   const {secret,serial:nonce}=u,commitment=await hash(secret),{client}=b
   if(b.commitment!==commitment||b.nonce!==nonce)conflict()
   check(typeof client==='string'&&/^[\p{L}\p{N}_.-]{1,64}$/u.test(client))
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
  if(path==='takeoff'||path==='upgrade')checkPayouts(options,check,path)
  switch(path){
   case 'state':break
   case 'admin/settings':case 'admin/activity':case 'admin/referrals':{
    const patch=path==='admin/referrals'?{refPolicy:validateRefPolicy(b,check)}:path==='admin/settings'?{...validateSettings(b,check),cap:b.cap,rate:b.rate,daily:b.daily}:{activity:validateActivity(b,check)}
    u.options=options={...options,...patch,rev:options.rev+1}
    record(0,'settings',patch);break
   }
   case 'profile':{
    check(Number.isInteger(b.avatar)&&items[b.avatar]&&typeof b.name==='string'&&/^[\p{L}\p{N}_ -]{2,20}$/u.test(b.name.trim()),'Проверьте аватар и имя из 2–20 символов')
    player.name=b.name.trim();player.avatar=b.avatar;break
   }
   case 'pin':{
    check(b.id===null||u.inventory.some(i=>i.id===b.id),'Этого предмета уже нет')
    player.pin=b.id;break
   }
   case 'name':check(b.name.trim().length>=2&&b.name.length<=20);player.name=b.name.trim();break
   case 'daily':{
    check(now-player.claimed>=86400000,'Бонус уже получен')
    result=dailyPrize(await draw('daily',100),options)
    player.claimed=now;record(result.payout,'daily',result);break
   }
   case 'buy':check(Number.isInteger(b.item)&&items[b.item]&&items[b.item].enabled!==0);record(-items[b.item].price,'buy',{item:b.item});result={received:add(b.item)};break
   case 'sell':{
    const x=u.inventory.find(x=>x.id===b.id)
    check(x);record(x.price,'sell',{item:x.item});u.inventory=u.inventory.filter(y=>y!==x);break
   }
   case 'upgrade':{
    check(Array.isArray(b.ids)&&Number.isInteger(b.target)&&items[b.target]&&items[b.target].enabled!==0)
    const source=u.inventory.filter(x=>b.ids.includes(x.id))
    check(source.length===b.ids.length&&source.length<=6&&Number.isInteger(b.extra)&&b.extra>=0&&b.extra<=player.balance)
    const stake=sum(source.map(x=>x.price))+b.extra,price=items[b.target].price
    const {odds,valid,size}=quote(stake,price,options)
    check(valid&&odds===b.odds)
    const proof=await draw('upgrade',size)
    result=withWelcome({...upgradeResult(proof,stake,price,options),item:b.target},reserve())
    const {win,cashback}=result
    u.inventory=u.inventory.filter(x=>!source.includes(x))
    if(win)result.received=add(b.target)
    record(addCoins(addCoins(cashback,result.rebate),-b.extra),win?'win':'loss',result);break
   }
   case 'radar':{
    bet();check(validArray(b.centers))
    const {stake,centers}=b,{radar}=options,proof=await draw('radar',12)
    result=withWelcome({version:2,proof,stake,centers,radar,...echo(centers,proof.ticket,stake,radar)},reserve())
    record(addCoins(addCoins(result.payout,result.rebate),-stake),'radar',result);break
   }
   case 'takeoff':{
    bet();check(!u.flight)
    const {weights,rates}=options
    const proof=await draw('flight',sum(weights))
    u.flight={slot:reserve(),version:2,stake:b.stake,flight:crypto.randomUUID(),nonce:proof.nonce,step:0,weights,rates,commitment:proof.commitment}
    u.pending=proof;record(-b.stake,'takeoff',{...u.flight});result={step:0};break
   }
   case 'land':case 'advance':{
    const f=u.flight
    if(!f||b.flight!==f.flight||b.step!==f.step)conflict()
    const step=f.step+Number(path==='advance'),stop=failure(u.pending.ticket,f.weights)
    check(step>=1&&step<=7)
    f.step=step;result={step}
    if(path==='advance'&&step<7&&step!==stop)break
    const lost=step===stop,payout=lost?0:cargo(f.stake,step,f.rates,f.version??1)
    result={...f,stop,lost,payout,proof:u.pending}
    if(f.slot!==undefined)result=withWelcome(result,f.slot)
    record(addCoins(payout,result.rebate??0),lost?'crash':'delivery',result);u.flight=null;delete u.pending;break
   }
   default:throw Error('Доступно в серверной версии')
  }
  if(player.pin!=null&&!u.inventory.some(x=>x.id===player.pin))player.pin=null
  const fair={nonce:u.serial,commitment:await hash(u.secret)}
  if(storage.getItem(key)!==before)conflict()
  if(path!=='state'||!before||migrate||older)storage.setItem(key,JSON.stringify(u))
  return {state:{portable:true,starterValue:sum(starter.map(i=>items[i].price)),items,player,archive:u.archive||{},flight:u.flight,inventory:u.inventory,events:u.events,rules:options,draws:[],fair,now},result}
 }
}

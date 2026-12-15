import {verify} from './public/check.mjs'
import {sample,failure,refund} from './public/math.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {proofText,cargo} from './public/math.mjs'
import {quote} from './public/math.mjs'
import {catalog} from './seed.mjs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const port=Number(process.env.TEST_PORT||4189),origin='http://127.0.0.1:'+port
const isolated=process.argv.includes('--in-memory')
const child=isolated?null:spawn(process.execPath,['server.mjs'],{windowsHide:true,env:{...process.env,PORT:String(port),AIR_TEST:'1'},stdio:['ignore','pipe','inherit']})
const dir='test-data-'+(child?.pid??process.pid)
let transport=fetch
if(isolated){
 process.env.AIR_TEST='1'
 process.env.PORT=String(port)
 const {handleRequest}=await import('./server.mjs')
 transport=async(url,options={})=>{
  const parsed=new URL(url)
  const headers=new Headers()
  let content
  const req={method:options.method||'GET',url:parsed.pathname,headers:{host:parsed.host,...options.headers},setEncoding(){},async *[Symbol.asyncIterator](){yield options.body}}
  const res={statusCode:200,setHeader:(k,v)=>headers.set(k,v),appendHeader:(k,v)=>headers.append(k,v),end:v=>{content=v}}
  await handleRequest(req,res)
  return new Response(content,{status:res.statusCode,headers})
 }
}
let jar={},count=0,fair,rev=1,settings
async function api(name,body={},status=200){
 const r=await transport(origin+'/api/'+name,{method:'POST',headers:{origin,'content-type':'application/json',cookie:Object.entries(jar).map(x=>x.join('=')).join('; ')},body:JSON.stringify({rev:['takeoff','admin/settings'].includes(name)?rev:1,...(name==='admin/settings'?settings:{}),...fair,client:'тест-42',...body})})
 const data=await r.json()
 assert.equal(r.status,status,name+' '+(data.error||''))
 for(const cookie of r.headers.getSetCookie()){const [k,v]=cookie.split(';')[0].split('=');jar[k]=v}
 if(data.state){
  if(data.result?.proof){
    const d=data.result
    assert(await verify(d))
    assert(!await verify({...d,proof:{...d.proof,secret:'reverse'}}))
    if(name==='upgrade')assert.equal(d.proof.commitment,fair.commitment)
  }
  fair=data.state.fair;rev=data.state.rules.rev;settings=data.state.rules
 }
 count++
 return data
}
try{
 if(child)await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('server exited')})])
 const {state:s}=await api('state')
 assert.equal(s.items.length,catalog.length)
 assert(catalog.length>=300)
 assert.equal(s.player.balance,100000)
 assert.equal(s.admin,undefined)
 assert.equal(quote(100,200,s.rules).odds,4700)
 assert.equal(quote(100,300,s.rules).odds,940000/300)
 for(let p=10;p<=10000;p++){
  const {maxStake}=quote(1,p,s.rules)
  assert.equal(quote(maxStake,p,s.rules).odds,8000)
  assert(!quote(maxStake+1,p,s.rules).valid)
 }
 for(const x of s.items){
  const res=await transport(origin+'/assets/'+x.file)
  assert.equal(res.status,200)
  assert((await res.arrayBuffer()).byteLength>100)
 }
 assert.equal((await transport(origin+'/data/admin.txt')).status,404)
 await api('admin/settings',{},403)
 await api('admin/activity',{},403)
 await api('login',{password:'wrong'},401)
 const [first,second]=s.inventory
 const target=0
 const {maxStake}=quote(first.price,catalog[target][1],s.rules)
 const body={target,ids:[first.id],odds:8000,extra:maxStake-first.price}
 assert.equal(sample(new Uint8Array([255,255,255,255]),10000),null)
 assert.equal(failure(3,[3,1,1,1]),6)
 assert.equal(refund(149,2),2.98)
 await api('upgrade',{...body,commitment:'wrong'},409)
 await api('upgrade',{...body,extra:body.extra+1},400)
 await api('upgrade',{...body,ids:[first.id,first.id]},409)
 await api('upgrade',{...body,odds:8001},409)
 const {state:t,result}=await api('upgrade',body)
 assert.equal(result.win,result.roll<8000)
 assert.equal(t.player.balance,s.player.balance-body.extra+result.cashback)
 assert(!t.inventory.some(x=>x.id===first.id))
 assert.equal(t.inventory.length,s.inventory.length-1+Number(result.win))
 await api('upgrade',body,409)
 const third=s.inventory[2]
 const two={ids:[second.id,third.id],extra:0,target:1,odds:quote(second.price+third.price,s.items[1].price,s.rules).odds}
 const batch=await api('upgrade',two)
 assert.equal(batch.result.sources.length,2)
 const buy=await api('buy',{item:0})
 const sell=await api('sell',{id:buy.result.received})
 assert.equal(sell.state.player.balance,Math.round((t.player.balance+batch.result.cashback)*300)/300)
 await api('sell',{id:buy.result.received},409)
 await api('daily',{rev:0},409)
 const daily=await api('daily')
 assert.equal(daily.result.payout,daily.result.proof.ticket<20?8:5)
 assert.equal(daily.state.events[0].amount,daily.result.payout)
 await api('daily',{},400)
 const entry={period:0,ends:s.draws[0].ends}
 await api('join',entry)
 await api('join',entry,409)
 const db=new DatabaseSync(dir+'/air.db')
 db.exec('UPDATE draws SET ends=1');db.close()
 assert.equal((await api('state')).state.events[0].kind,'prize')
 const password=readFileSync(dir+'/admin.txt','utf8').trim()
 const admin=await api('login',{password})
 assert.equal(admin.state.admin.players.length,1)
 await api('admin/settings',{cap:91,rate:90,daily:150},400)
 await api('admin/settings',{cap:75,rate:90,daily:150,chances:[10,25,50,75]})
 await api('buy',{item:1},409)
 await api('admin/item',{item:1,name:'Test',price:33,enabled:false,rev:2})
 await api('buy',{item:1,rev:3},400)
 await api('admin/balance',{owner:1,delta:200})
 await api('admin/grant',{owner:1,item:4})
 await api('admin/code',{code:'AIR300',amount:300,enabled:true})
 await api('code',{code:'air300'})
 await api('code',{code:'air300'},400)
 await api('logout')
 await api('admin/balance',{owner:1,delta:100},403)
 jar={}
 const other=await api('state')
 assert.notEqual(other.state.player.id,s.player.id)
 assert.equal(other.state.events.length,0)
 const cash={ids:[],extra:100,target:3,odds:quote(100,203,other.state.rules).odds,last:0,rev:3}
 const spent=await api('upgrade',cash)
 assert.equal(spent.state.player.balance,2400+spent.result.cashback)
 await api('upgrade',cash,409)
 await api('player-login',{password:'wrong'},401)
 const asPlayer=await api('player-login',{password:readFileSync(dir+'/northfox.txt','utf8').trim()})
 assert.equal(asPlayer.state.player.id,1)
 assert.equal(asPlayer.state.admin,undefined)
 const guest=await api('player-logout')
 assert.notEqual(guest.state.player.id,1)
 const firstRun=await api('takeoff',{stake:100,last:0})
 const baseFlight=firstRun.state.flight
 assert(baseFlight.commitment&&!baseFlight.stop&&!baseFlight.salt)
 await api('takeoff',{stake:100,last:0},409)
 await api('land',baseFlight,400)
 const f1=await api('advance',baseFlight)
 await api('advance',baseFlight,409)
 const exit=await api('land',f1.state.flight)
 assert.equal(exit.state.player.balance,2425)
 await api('land',f1.state.flight,409)
 let recent=exit.state.events[0].id
 const stops=new Set()
 for(let n=0;n<40;n++){
   const start=await api('takeoff',{stake:10,last:recent})
   let {flight:f}=start.state
   assert.equal((await api('state')).state.flight.commitment,f.commitment)
   let r
   while(f){
     const x=await api('advance',f)
     r=x.result;f=x.state.flight
     if(f)assert(!r.salt&&!r.stop&&r.step<=6)
     else recent=x.state.events[0].id
   }
   assert(r.stop>=5&&r.stop<=8)
   stops.add(r.stop)
   assert.equal(r.lost,r.stop<8)
   assert.equal(r.payout,r.lost?0:cargo(r.stake,7))
   assert.equal(r.proof.commitment,start.state.flight.commitment)
 }
 assert.equal((await api('state',{catalogRev:3})).state.items,undefined)
 await api('login',{password})
 const launch=await api('takeoff',{stake:100,last:recent})
 await api('admin/settings',{weights:[0,1,1,1]},400)
 await api('admin/settings',{cashback:101},400)
 await api('admin/settings',{extraChance:101},400)
 await api('admin/settings',{extraDaily:-1},400)
 const next=await api('admin/settings',{cashback:3,weights:[1,2,3,4],rates:[0,54,60,70,90,120,190,300]})
 assert.equal(next.state.flight.rates[1],25)
 const advanced=await api('advance',launch.state.flight)
 assert.equal((await api('land',advanced.state.flight)).result.payout,25)
 const last=(await api('state')).state.events[0].id
 const flight2=(await api('takeoff',{stake:100,last})).state.flight
 assert.deepEqual(flight2.weights,[1,2,3,4])
 assert.equal((await api('land',(await api('advance',flight2)).state.flight)).result.payout,54)
 const beforeScan=await api('state')
 const scanBody={stake:500,centers:[11,0,1],last:beforeScan.state.events[0].id,rev}
 await api('radar',{...scanBody,centers:[12,1,2]},400)
 await api('radar',{...scanBody,stake:1},400)
 const ping=await api('radar',scanBody)
 assert.equal(ping.result.proof.commitment,beforeScan.state.fair.commitment)
 assert.equal(ping.result.payout,ping.result.hits*620)
 assert.equal(ping.state.player.balance,beforeScan.state.player.balance+ping.result.payout-500)
 await api('radar',scanBody,409)
 await api('admin/settings',{radar:1000},400)
 assert.equal((await api('admin/settings',{radar:90})).state.rules.radar,90)
 const a={min:4,max:80,online:false,feed:true,seconds:12}
 await api('admin/activity',{...a,rev,seconds:1},400)
 const activity=await api('admin/activity',{...a,rev})
 assert.deepEqual(activity.state.rules.activity,a)
 assert.deepEqual((await api('admin/settings',{radar:93})).state.rules.activity,a)
 console.log('OK:',count,'API responses,',catalog.length,'assets, 9991 price boundaries; flight stops',Array.from(stops))
}finally{child?.kill()}

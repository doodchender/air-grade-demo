import {upgradeBonus,dailyDefaults,monteCarlo,baseline,activityAt,settledStats} from './public/operations.mjs'
import {withWelcome,dailyPrize,upgradeResult,cargo} from './public/math.mjs'
import assert from 'node:assert/strict'
import {distribution,economics,presets} from './public/economy.mjs'
import {demoStore} from './portable.mjs'
import {rates,weights,quote} from './public/math.mjs'
import {verify} from './public/check.mjs'
import {starter,catalog} from './seed.mjs'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const conf={rate:94,cap:80,cashback:2,radar:93,rates,weights}
for(let n=0;n<1728;n++){
 const c=[n%12,Math.floor(n/12)%12,Math.floor(n/144)]
 const d=distribution(c,500,93)
 assert.equal(d.expected,465)
 assert.equal(d.outcomes.reduce((total,x)=>total+x.hits,0),9)
 assert(d.chance>=.25&&d.chance<=.75)
 for(const stake of [10,101,9999]){
  const expected=distribution(c,stake,93).expected
  assert(Math.abs(expected-stake*.93)<1e-8)
 }
}
assert.deepEqual(presets.map(c=>distribution(c,500,93).counts),[[3,9,0,0],[4,7,1,0],[7,2,2,1],[9,0,0,3]])
assert.deepEqual(economics(500,1000,7,presets[0],conf).map(x=>+x.margin.toFixed(2)),[24.7,56.25,35])
const store={getItem:k=>store[k],setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]}
const local=demoStore(store,catalog.map(([name,price],id)=>({name,price,id})),starter)
let {state}=await local('state')
assert.equal(state.player.name,'NorthFox')
assert.equal(state.player.balance,100000)
const send=async(path,data)=>{
 const saved=state.fair
 const reply=await local(path,{...saved,client:'north',...data})
 state=reply.state
 const result=reply.result
 if(result?.proof){
  assert(await verify(result))
  assert(!await verify({...result,proof:{...result.proof,secret:'fake'}}))
 }
 return result
}
for(const centers of presets){
 const balance=state.player.balance
 const r=await send('radar',{stake:500,centers})
 assert.equal(state.player.balance,balance-500+620*r.hits+r.rebate)
 assert.equal(r.slot,[1,2,3,0][presets.indexOf(centers)])
 assert.equal(r.rebate,r.hits||!r.slot?0:r.slot===1?100:50)
 assert(!await verify({...r,rebate:r.rebate+1}))
 assert(!await verify({...r,payout:r.payout+1}))
}
await assert.rejects(send('radar',{stake:100,centers:[0,1,13]}))
await send('upgrade',{ids:[],extra:100,target:0,odds:quote(100,catalog[0][1],conf).odds})
await send('takeoff',{stake:100})
await send('advance',state.flight)
assert.equal((await send('land',state.flight)).payout,25)
const bought=await send('buy',{item:0})
await send('sell',{id:bought.received})
assert.equal(state.inventory.length,starter.length+Number(state.events.find(e=>e.details.odds).details.win))
const persisted=await local('state')
assert.equal(persisted.state.player.balance,state.player.balance)
assert.equal(cargo(11,1),2.75)
assert.equal(cargo(11,1,conf.rates,1),2)
const tiny=quote(1,1000000,conf)
assert.equal(tiny.threshold,94)
assert.equal(tiny.size,100000000)
for(const ticket of [93,94])assert.equal(upgradeResult({ticket},1,1000000,conf).win,ticket===93)
const concurrent={last:state.events[0].id,...state.fair,client:'same',stake:11,centers:[0,1,2]}
const both=await Promise.allSettled([local('radar',concurrent),local('radar',concurrent)])
assert.equal(both.filter(x=>x.status==='fulfilled').length,1)
assert.equal(both.find(x=>x.status==='rejected').reason.status,409)
state=(await local('state')).state
const first=state.events[0].details
assert(await verify(first))
assert(await verify({...first,version:1,payout:Math.floor(first.payout)}))
const a={feed:true,online:true,min:5,max:20,seconds:4}
await assert.rejects(send('admin/activity',{...a,min:21}))
await send('admin/activity',a)
const previous=JSON.stringify(state)
for(let t=0;t<100;t++){
 const v=activityAt(4000*t,state.rules,[{enabled:1,id:0,price:200}])
 assert(v.count>=5&&v.count<=20)
 assert.equal(v.rows.length,8)
 assert.deepEqual(v.rows.slice(0,7),activityAt(4000*(t+1),state.rules,[{enabled:1,id:0,price:200}]).rows.slice(1))
}
assert.equal(JSON.stringify(state),previous)
assert.equal(settledStats(state.events).reduce((n,r)=>n+r.rounds,0),7)
await send('takeoff',{stake:11})
await send('admin/settings',{...state.rules,rates:[0,31,...rates.slice(2)]})
assert.deepEqual(state.rules.activity,a)
assert.equal(state.flight.rates[1],25)
await send('advance',state.flight)
assert.equal((await send('land',state.flight)).payout,2.75)
for(let ticket=0;ticket<100;ticket++){
 assert.equal(dailyPrize({ticket},dailyDefaults).payout,ticket<20?2:1)
}
const previousBalance=state.player.balance
const bonus=await send('daily')
assert.equal(state.player.balance,previousBalance+bonus.payout)
assert(!await verify({...bonus,payout:bonus.payout+1}))
await assert.rejects(send('daily'))
const stored=JSON.parse(store['air-portable-v1'])
assert.deepEqual(upgradeBonus({daily:5,extraDaily:3,extraChance:20}),dailyDefaults)
assert.equal(upgradeBonus({daily:5,extraDaily:3,extraChance:20,bonusVersion:2}),null)
assert.equal(upgradeBonus({daily:9,extraDaily:3,extraChance:20}).daily,9)
delete stored.options.bonusVersion
delete stored.options.extraDaily
delete stored.options.extraChance
stored.options.daily=250
store['air-portable-v1']=JSON.stringify(stored)
const migrated=(await local('state')).state
assert.equal(migrated.rules.daily,1)
assert.equal(migrated.rules.extraDaily,1)
assert.equal(migrated.player.balance,state.player.balance)
assert.equal(migrated.player.claimed,state.player.claimed)
assert.equal((await local('state')).state.rules.rev,migrated.rules.rev)
for(const slot of [1,2,3,0]){
 for(const stake of [1,10,75,100,9999,1000000]){
  for(const payout of [0,stake*.02,stake*.95,stake,stake*3]){
   const {rebate}=withWelcome({stake,payout},slot)
   assert(rebate>=0&&rebate<=Math.max(0,stake-payout)+1e-8)
   assert(rebate<=(slot===1?100:slot?50:0))
  }
 }
}
const settings={...conf,...dailyDefaults}
const model=await monteCarlo(settings,{...baseline,full:1,months:1})
assert(Math.abs(model.summary.bonus.avg-model.summary.rebates.avg-6000)<1e-8)
assert(model.summary.rebates.avg>0&&model.summary.rebates.avg<20000)
assert.equal(model.summary.claims.avg,3000)
assert.equal(model.budget.maxDaily,2)
assert(model.summary.net.avg>0&&model.summary.net.p05<0)
assert(Math.abs(model.summary.up.avg+model.summary.down.avg+model.summary.even.avg-100)<1e-8)
const normal=await monteCarlo({...conf,...dailyDefaults},{...baseline,full:0,runs:100})
assert(Math.abs(normal.summary.bonus.avg-normal.summary.rebates.avg-3600)<100)
assert.equal(normal.summary.claims.avg,3000)
assert.equal(normal.timeline.length,6)
assert.equal(normal.timeline[0].net.avg,normal.summary.net.avg)
assert.equal(normal.timeline[0].ahead,normal.timeline[0].winners)
assert(normal.timeline[0].winners<normal.summary.up.avg)
assert(normal.timeline[5].active<normal.timeline[0].active)
assert.equal(normal.timeline[5].unique,normal.timeline[0].unique)
assert(Math.abs(normal.timeline.reduce((v,r)=>v+r.net.avg,0)-normal.timeline.at(-1).total.avg)<1e-6)
const stable={...baseline,users:1,mixed:0,months:3,deposit:100,keep:1000,stake:100,claim:0,rounds:1,days:1,air:100,upgrade:0,step:4,runs:100,cost:0,fee:10,retention:100,topup:0}
const repeat=(await monteCarlo(settings,stable)).timeline
assert.deepEqual(repeat.map(x=>x.rebates),[5,2.5,0])
assert.deepEqual(repeat.map(x=>x.net.avg),[0,2.5,0])
assert.deepEqual(repeat.map(x=>x.balance),[100,97.5,97.5])
const gone=(await monteCarlo(settings,{...stable,retention:0,cost:1})).timeline
assert.deepEqual(gone.map(x=>x.active),[1,0,0])
assert.deepEqual(gone.map(x=>x.cash),[0,100,0])
assert.deepEqual(gone.map(x=>x.total.avg),[-1,-12,-13])
const refill=(await monteCarlo(settings,{...stable,retention:0,refill:1})).timeline
assert.deepEqual(refill.map(x=>x.unique),[1,2,3])
assert.deepEqual(refill.map(x=>x.net.avg),[0,-10,-10])
assert.deepEqual(refill.map(x=>x.rebates),[5,5,5])
await assert.rejects(monteCarlo(settings,{...stable,retention:101}))
assert(Math.abs(model.summary.gross.avg/model.summary.volume.avg*100-model.margin)<.1)
const zero=await monteCarlo({...conf,daily:250},{...baseline,runs:100,deposit:0,topup:0,claim:0,cost:0})
assert.equal(zero.summary.volume.avg,0)
assert.equal(zero.summary.net.avg,0)
const sure=await monteCarlo({...conf,daily:250},{...baseline,mixed:0,newcomers:0,deposit:100,keep:0,days:1,rounds:1,gift:50,air:100,upgrade:0,claim:0,step:4,runs:100,fee:10,cost:100})
assert.equal(sure.summary.net.avg,-6050)
await assert.rejects(monteCarlo(conf,{...baseline,air:60}))
const doc=readFileSync('dist/AIR-GRADE.html','utf8')
assert(!/admin\.txt|[A-Z]:\\Users|src="https?:|href="https?:/.test(doc))
const script=doc.split('<script type="module">')[1].split('</script>')[0]
const elements=new Map()
function get(q){
 if(!elements.has(q))elements.set(q,{innerHTML:'',insertAdjacentHTML(_p,h){this.innerHTML+=h},style:{setProperty(){}},setAttribute(){}})
 return elements.get(q)
}
const ctx={setTimeout,localStorage:store,crypto,TextEncoder,console,window:{addEventListener(){}},location:{hash:''},document:{body:get('body'),addEventListener(){},getElementById:id=>({value:({simStake:500,simPrice:1000,simLayout:0,simStep:7})[id]}),querySelector:get,querySelectorAll:()=>[]},setInterval(){}}
runInNewContext(script,ctx)
await new Promise(r=>setTimeout(r,150))
assert.match(get('main').innerHTML,/class="scope"/)
assert.match(get('header').innerHTML,/NorthFox/)
assert.match(get('#airStream').innerHTML,/synthetic">Демо/)
assert.match(get('#airStream').innerHTML,/actual">Вы/)
ctx.location.hash='#/referrals'
runInNewContext('render()',ctx)
assert.match(get('main').innerHTML,/crewLoss/)
assert.match(get('main').innerHTML,/NORTHFOX#\/referrals/)
ctx.location.hash='#/admin'
runInNewContext('render()',ctx)
assert.match(get('main').innerHTML,/Монте-Карло/)

const submit={}
ctx.testForm={isConnected:true,querySelector:()=>submit,querySelectorAll:()=>[submit]}
await runInNewContext('simulateMonth(testForm,{...baseline,runs:100,users:5})',ctx)
assert.match(get('#monthReport').innerHTML,/Если игрок выиграл и ушёл/)
assert.match(get('#monthReport').innerHTML,/Бюджет 25%/)
assert.match(get('#monthReport').innerHTML,/Выводы за месяц/)
assert.match(get('#monthReport').innerHTML,/Бюджет на 30 дней/)
assert.match(get('#monthReport').innerHTML,/Прогноз на 6 мес/)
assert.match(get('#monthReport').innerHTML,/Мес. 6/)
assert.match(get('#monthReport').innerHTML,/Только бонус/)
assert.equal(submit.disabled,false)
runInNewContext('tab=1;render()',ctx)
assert.match(get('main').innerHTML,/Завершённые раунды/)
runInNewContext('tab=3;render()',ctx)
assert.match(get('main').innerHTML,/Показывать онлайн/)
runInNewContext('tab=4;render()',ctx)
assert.match(get('#model').innerHTML,/24,7/)
ctx.location.hash='#/'
runInNewContext('render()',ctx)
assert.match(get('#grid1').innerHTML,/data:image/)
ctx.location.hash='#/account'
runInNewContext('render()',ctx)
assert.match(get('header').innerHTML,/href="#\/account"/)
for(const name of ['Самое ценное','Telegram','Steam','Google','Только на сервере'])assert.ok(get('main').innerHTML.includes(name),name)
await runInNewContext(`(async()=>{
 adopt((await request('profile',{name:'Pilot',avatar:10})).state)
 adopt((await request('pin',{id:S.inventory[0].id})).state)
 render()
})()`,ctx)
assert.match(get('main').innerHTML,/На витрине/)
assert.match(get('main').innerHTML,/Pilot/)
assert.match(runInNewContext('playerEditor(S,{esc,image,btn})',ctx),/value="10" checked/)
runInNewContext('profileTab=1;render()',ctx)
assert.match(get('main').innerHTML,/Итог/)
assert.doesNotMatch(get('main').innerHTML,/undefined|NaN/)
runInNewContext('profileTab=2;render();profileTab=0',ctx)
ctx.location.hash='#/'
await local('reset')
ctx.location.hash='#/radar'
await runInNewContext('init()',ctx)
assert.match(get('main').innerHTML,/Стартовая защита · 1\/3/)
assert.equal(runInNewContext('radarState.stake',ctx),100)
ctx.location.hash='#/'
runInNewContext('render()',ctx)
assert.match(get('#hint').textContent,/93 мон/)
assert(runInNewContext('quote(base(),item(target).price,S.rules).odds',ctx)>7000)
await runInNewContext(`(async()=>{
 const start=(await request('takeoff',{stake:100,...S.fair,client})).state
 adopt(start)
 const ping=await request('radar',{stake:100,centers:[0,4,8],...S.fair,client})
 if(ping.result.slot!==2)throw Error('Shared counter')
 adopt(ping.state)
 const move=await request('advance',S.flight)
 adopt(move.state)
 const landed=await request('land',S.flight)
 if(landed.result.slot!==1||landed.result.rebate!==75||!await verify(landed.result))throw Error('Flight protection')
 adopt(landed.state)
 const third=await request('upgrade',{ids:selected,target,extra:0,...S.fair,client,odds:quote(base(),item(target).price,S.rules).odds})
 if(third.result.slot!==3||!await verify(third.result))throw Error('Upgrade protection')
 adopt(third.state)
 render()
})()`,ctx)
assert.doesNotMatch(get('main').innerHTML,/Стартовая защита ·/)
console.log('OK: 1728 layouts, 4 preset payouts, offline radar, upgrade, flight, inventory, proofs, embedded HTML, calculator, Monte Carlo, feed, concurrency')

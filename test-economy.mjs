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
  assert(expected<=stake*.93+1e-8&&expected>=stake*.93-1)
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
 assert.equal(state.player.balance,balance-500+620*r.hits)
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
const doc=readFileSync('dist/AIR-GRADE.html','utf8')
assert(!/admin\.txt|[A-Z]:\\Users|src="https?:|href="https?:/.test(doc))
const script=doc.split('<script type="module">')[1].split('</script>')[0]
const elements=new Map()
function get(q){
 if(!elements.has(q))elements.set(q,{innerHTML:'',insertAdjacentHTML(_p,h){this.innerHTML+=h},style:{setProperty(){}},setAttribute(){}})
 return elements.get(q)
}
const ctx={localStorage:store,crypto,TextEncoder,console,window:{addEventListener(){}},location:{hash:''},document:{body:get('body'),addEventListener(){},getElementById:id=>({value:({simStake:500,simPrice:1000,simLayout:0,simStep:7})[id]}),querySelector:get,querySelectorAll:()=>[]},setInterval(){}}
runInNewContext(script,ctx)
await new Promise(r=>setTimeout(r,150))
assert.match(get('main').innerHTML,/class="scope"/)
assert.match(get('header').innerHTML,/NorthFox/)
ctx.location.hash='#/admin'
runInNewContext('render()',ctx)
assert.match(get('#model').innerHTML,/24,7/)
ctx.location.hash='#/'
runInNewContext('render()',ctx)
assert.match(get('#grid1').innerHTML,/data:image/)
console.log('OK: 1728 layouts, 4 preset payouts, offline radar, upgrade, flight, inventory, proofs, embedded HTML, calculator')




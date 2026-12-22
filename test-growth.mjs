import assert from 'node:assert/strict'
import {growthDefaults,growthStudy} from './public/growth.mjs'
import {growthSample} from './public/growth-sample.mjs'
import {refCap} from './public/partners.mjs'
import {units} from './public/math.mjs'
for(let pct=0;pct<=100;pct++){
 for(const v of [-10,0,1,299,300,1500,30000000,Number.MAX_SAFE_INTEGER-1]){
  const n=BigInt(refCap(v,pct)),b=BigInt(Math.max(0,v))*BigInt(pct)
  const divisor=300n*BigInt(100+pct)
  assert(n*divisor<=b&&(n+1n)*divisor>b)
 }
}
assert.equal(refCap(units(100000),25),20000)
assert.equal(growthSample.model.rows.find(r=>r.all>=95).n,23)
const s=growthSample.settings,c={...growthDefaults,runs:100,maximum:5,users:12}
const a=await growthStudy(s,c)
const b=await growthStudy(s,{...c,pricePerUser:300})
const zero=await growthStudy({...s,refPolicy:{...s.refPolicy,budgetPct:0}},c)
for(const v of a.rows){
 assert.equal(v.profit+v.fee,v.surplus)
 assert(Math.abs(v.surplus-b.rows[v.n].surplus-300*v.n*5)<1e-6)
 assert.equal(zero.rows[v.n].profit,v.surplus)
 assert(v.all<=v.end&&v.win.every(x=>x>=v.all))
}
const first=await growthStudy({...s,refPolicy:{...s.refPolicy,periodDays:61}},{...c,first:0,mixed:1})
assert.equal(first.months,3)
assert.equal(first.first,0)
assert.equal(first.rows[1].net.length,3)
await assert.rejects(growthStudy(s,{...c,air:90}))
await assert.rejects(growthStudy(s,{...c,mixed:1,passive:95}))
await assert.rejects(growthStudy(s,{...c,maximum:201}))
console.log('OK: final net cap, growth curves, acquisition costs, zero budget, custom duration and input limits')

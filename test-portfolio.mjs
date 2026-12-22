import assert from 'node:assert/strict'
import {portfolioStudy} from './public/portfolio.mjs'
import {units} from './public/math.mjs'
import {monteCarlo,journalSummary} from './public/operations.mjs'
import {forecastSample} from './public/forecast.mjs'
import {savedForecast} from './public/statement.mjs'
const {settings,scenario}=forecastSample
// Only one person sponsors the early surplus. A later winner erodes it.
function example(when,policy={}){
 const b=portfolioStudy({users:2,months:2,cost:0,fee:0},policy)
 const a={ref:true,number:0},w={ref:true,number:1}
 b.start()
 b.operation(a,1,units(10000),0,10,0,true)
 b.operation(w,1,0,units(5000),0,0,true)
 b.month(0,units(15000),0,units(5000),0,units(10000),1,0,1)
 b.operation(w,when,units(-6000),0,10,units(11000),false)
 b.month(1,0,units(11000),0,0,units(5000),1,1,2)
 b.finish()
 return b.report().means
}
assert.equal(example(32).partners,800)
assert.equal(example(32).result,3200)
assert.equal(example(31).partners,800)
assert.equal(example(32,{holdDays:60}).later,800)
assert.equal(example(32,{holdDays:60}).paid,0)
assert.equal(example(32,{minRounds:11}).partners,0)
assert.equal(example(32,{budgetPct:0}).partners,0)
assert.equal(example(32,{expenses:10000}).partners,0)
{
 const b=portfolioStudy({users:11,months:1,cost:0,fee:0},{holdDays:1,dailyLimit:1})
 b.start()
 for(const i of [0,10])b.operation({ref:true,number:i},29,units(1000),0,10,0,true)
 b.month(0,units(2000),0,0,0,units(2000),2,0,2);b.finish()
 const m=b.report().means
 assert.equal(m.approved,400);assert.equal(m.paid,200);assert.equal(m.reserve,200);assert.equal(m.result,1600)
}
assert.equal(example(32,{periodDays:30}).partners,2000)
const cfg={...scenario,runs:100}
const a=(await monteCarlo(settings,cfg)).portfolio
const z=(await monteCarlo({...settings,refPolicy:{...settings.refPolicy,budgetPct:0}},cfg)).portfolio
assert.equal(a.means.before,z.means.result)
assert.equal(a.means.payout,z.means.payout)
assert.equal(z.means.partners,0)
assert(a.means.partners>0)
const mixed=(await monteCarlo(settings,{...cfg,mixed:1,refill:1,claim:30,invited:60,retention:70})).portfolio
for(const x of [a,mixed,forecastSample.portfolio,forecastSample.stable]){
 const m=x.means
 assert(Math.abs(m.incoming-m.payout-m.fees-m.expenses-m.partners-m.result)<.0001)
 assert(Math.abs(m.paid+m.reserve+m.later-m.partners)<.0001)
 assert(Math.abs(m.withdrawn+m.balance-m.payout)<.0001)
 assert(Math.abs(m.operating-m.balance*.05-m.later-m.result)<.01)
 assert(Math.abs(x.series.at(-1).total-m.operating)<.0001)
}
assert.equal(savedForecast(settings,scenario),forecastSample.portfolio)
assert.equal(savedForecast({...settings,daily:100},scenario),null)
assert.equal(savedForecast({...settings,refPolicy:{...settings.refPolicy,budgetPct:20}},scenario),null)
const e={ts:86400000,kind:'win',details:{stake:40,price:100}}
const old=journalSummary(0,0,{},[e])
const archive={86400000:old}
assert.equal(journalSummary(1,3*86400000,archive,[e])[0].rounds,0)
assert.equal(journalSummary(7,3*86400000,archive,[e])[0].profit,-120)
console.log('OK: daily shared caps, outstanding amounts, late winners, timing, reproducibility, ledger reconciliation, date filters')

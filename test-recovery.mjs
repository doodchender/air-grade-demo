import assert from 'node:assert/strict'
import {recoveryComparison,recoveryStress} from './public/recovery.mjs'
import {units} from './public/math.mjs'
function trial({gap=20,net=10000,playerNet=2000,partnerPaid=2500,ref=true,games=12}={}){
 const audit=recoveryComparison()
 audit.start()
 const p={ref,games,delta:units(playerNet),partnerPaid}
 audit.empty(p,3,units(5000))
 audit.activity(p,3+gap)
 audit.leave(p,100)
 audit.month(units(net))
 audit.finish()
 return {results:audit.report(),budget:audit.budget()}
}
assert.deepEqual(trial().results.map(r=>r.excess),[2500,2500,0,0,0])
assert.deepEqual(trial({gap:30}).results.map(r=>r.excess),[2500,2500,2500,0,0])
assert.deepEqual(trial({gap:95}).results.map(r=>r.excess),[2500,2500,2500,2500,2500])
assert.deepEqual(trial({playerNet:-2000}).results.map(r=>r.fees),[2500,2500,1000,1000,1000])
assert.deepEqual(trial({playerNet:-6000}).results.map(r=>r.fees),[3000,3000,3000,3000,3000])
assert.equal(trial({ref:false}).results[0].fees,0)
assert.equal(trial({games:9}).results[0].fees,0)
const loss=trial({net:-2000,playerNet:-5000}).budget
assert.equal(loss.pool,0)
assert.equal(loss.after,-2000)
assert.equal(loss.loss,100)
const capped=trial({net:1000,playerNet:-5000}).budget
assert.equal(capped.pool,500)
assert.equal(capped.quarter,250)
assert.equal(capped.afterQuarter,750)
assert.equal(capped.closedNet,-1500)
assert.equal(capped.closedLoss,100)
const rates={rate:94,cap:80,cashback:2}
assert.deepEqual(recoveryStress(rates).map(r=>Math.round(r.excess)),[56400,21150,7050,3525,1410])
assert.throws(()=>recoveryStress(rates,[0,0,0,0,101]))
assert.equal(recoveryStress(rates,[0,0,0,0,0])[0].fees,250000)
console.log('OK: settlement in 5 timing windows, permanent exits, late wins, payout limits, fees and losses')

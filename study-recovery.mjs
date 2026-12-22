import {monteCarlo,baseline,dailyDefaults} from './public/operations.mjs'
import {rates,weights} from './public/math.mjs'
import {recoveryStress} from './public/recovery.mjs'
import assert from 'node:assert/strict'
const settings={rate:94,cap:80,cashback:2,radar:93,rates,weights,...dailyDefaults}
const format=rows=>rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(3)])))
const run=async(name,patch)=>{
 const cfg={...baseline,users:100,runs:2000,months:6,...patch}
 const result=await monteCarlo(settings,cfg)
 const rows=result.recovery
 for(let i=1;i<rows.length;i++){
  assert(rows[i].excess<=rows[i-1].excess)
  assert(Math.abs(rows[i].net-rows[0].net-rows[0].excess+rows[i].excess)<1e-5)
  assert(Math.abs(rows[i].fees-rows[0].fees-rows[i].excess+rows[0].excess)<1e-5)
 }
 console.log(name, 'played',result.timeline[0].played, 'active end',result.timeline.at(-1).active)
 console.table(format(rows))
 console.log('Final settlement',format([result.closing])[0])
 assert(Math.abs(result.closing.closedNet-rows[0].net-rows[0].excess)<1e-5)
}
await run('Standard',{})
await run('100 active players',{mixed:0})
await run('100 active players, no bonus claims',{mixed:0,claim:0,stake:500})
console.log('Stress, exact expectations')
console.table(format(recoveryStress(settings)))

import {monteCarlo,baseline,dailyDefaults} from './public/operations.mjs'
import {rates,weights} from './public/math.mjs'
import {catalog,starter} from './seed.mjs'
const s={rate:94,cap:80,cashback:2,radar:93,rates,weights,...dailyDefaults}
const guest=2500+starter.reduce((v,i)=>v+catalog[i][1],0)
const scenarios=[
 ['Стандарт без приглашений',{invited:0}],
 ['Стандарт',{}],
 ['Орбита',{orbitPct:100}],
 ['Орбита, 5 дней',{orbitPct:100,days:5}],
 ['Старт гостя, Орбита',{orbitPct:100,deposit:0,gift:guest,limit:0}],
 ['Стресс расходов по приглашениям',{orbitPct:100,claim:0,limit:0,stake:500,newcomers:0,upgrade:0,air:0}]
]
const rows=[]
for(const [scenario,change] of scenarios){
 const m=await monteCarlo(s,{...baseline,months:1,runs:2000,...change})
 const {net,partnerCost,outgoing,liability}=m.summary
 const number=n=>+n.toFixed(2)
 rows.push({scenario,net:number(net.avg),p05:number(net.p05),lossPct:number(net.loss),invites:number(partnerCost.avg),outgoing:number(outgoing.avg),liability:number(liability.avg),winners:number(m.timeline[0].winners),played:number(m.timeline[0].played)})
}
console.table(rows)

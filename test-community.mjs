import {refDefaults,refSample,refSplit} from './public/partners.mjs'
import {crewEstimate} from './public/referrals.mjs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {community} from './community.mjs'
import {mixRounds,partnerShare,publicRound,joinDelay} from './public/community.mjs'
import {distribution,validArray} from './public/economy.mjs'
import {units} from './public/math.mjs'
const db=new DatabaseSync(':memory:')
const run=(q,...a)=>db.prepare(q).run(...a)
const one=(q,...a)=>db.prepare(q).get(...a)
const all=(q,...a)=>db.prepare(q).all(...a)
db.exec(`CREATE TABLE players(id INTEGER PRIMARY KEY,name TEXT,balance REAL);
 CREATE TABLE items(id INTEGER PRIMARY KEY,price INTEGER);
 CREATE TABLE inventory(owner INTEGER,issue_price INTEGER);
 CREATE TABLE events(id INTEGER PRIMARY KEY,owner INTEGER,kind TEXT,ts INTEGER,details TEXT,amount REAL);
 CREATE TABLE flights(owner INTEGER PRIMARY KEY,stake INTEGER);
 INSERT INTO players VALUES(1,'Host',100),(2,'Crew',2500),(3,'Guest',2500),(4,'Other',2500);
 INSERT INTO items VALUES(1,100);
 INSERT INTO inventory VALUES(2,400);`)
const check=(ok,message)=>{if(!ok)throw Error(message)}
const isAccount=id=>id!==3
const credit=(id,n,kind)=>{assert.equal(kind,'referral');run('UPDATE players SET balance=balance+? WHERE id=?',n,id)}
const getPolicy=()=>({...refDefaults,budgetPct:100})
const c=community({db,run,one,all,check,isAccount,credit,getPolicy})
const now=Date.UTC(2025,0,1)
let later=now+30*joinDelay
const nextDay=()=>c.close(later+=joinDelay)
const code=c.summary(1,now).code
const second=c.summary(2,now).code
assert.throws(()=>c.join(2,second,now))
assert.throws(()=>c.join(3,code,now))
c.join(2,code,now)
assert.throws(()=>c.join(2,code,now))
assert.throws(()=>c.join(1,second,now))
assert.equal(c.summary(1,now).invited,0)
assert.equal(c.summary(1,now+joinDelay).invited,1)
assert.equal(c.summary(2,now).joined,true)
assert.equal(c.summary(3,now).code,undefined)
const radar={stake:400,payout:0,rebate:0,centers:['orbit',1],proof:{secret:'hidden'}}
for(let i=0;i<8;i++)c.observe(2,'radar',-400,radar)
c.observe(2,'win',0,{stake:100,price:200,rebate:0,item:0})
c.observe(2,'loss',0,{stake:200,cashback:10,rebate:40,item:1})
c.observe(2,'prize',0,{item:1})
c.observe(2,'grant',0,{item:1})
c.observe(2,'daily',50,{})
c.observe(2,'code',50,{})
c.observe(2,'balance',100,{})
c.observe(2,'referral',100,{})
c.observe(2,'takeoff',-1000,{})
assert.equal(one('SELECT net FROM referrals').net,units(-150))
const funding=(id,amount,kind='topup')=>run("INSERT INTO events(owner,kind,amount) VALUES(?,?,?)",id,kind,amount)
funding(2,2350)
c.observe(2,'crash',0,{stake:2500,payout:0,rebate:0})
assert.equal(one('SELECT net FROM referrals').net,units(2350))
c.close(later)
assert.throws(()=>c.claim(1,later))
run('UPDATE players SET balance=0 WHERE id=2')
nextDay()
assert.throws(()=>c.claim(1,later))
run('DELETE FROM inventory')
run('INSERT INTO flights VALUES (2,100)')
nextDay()
assert.throws(()=>c.claim(1,later))
run('DELETE FROM flights')
assert.throws(()=>c.claim(1,later-1))
nextDay()
assert.equal(c.summary(1,later).available,1175)
c.claim(1,later)
assert.throws(()=>c.claim(1,later))
assert.equal(c.summary(1,later).earned,1175)
assert.equal(one('SELECT balance FROM players WHERE id=1').balance,1275)
assert.equal(partnerShare(units(99999)),49999)
assert.equal(crewEstimate(50000,0,0,0).payment,25000)
assert.equal(crewEstimate(50000,8000,0,2000).payment,19000)
assert.equal(crewEstimate(50000,75000,0,0).payment,0)
assert.equal(crewEstimate(1,-1,0,0),null)
assert.equal(crewEstimate(8000,0,6000,0).held,1000)
assert.equal(crewEstimate(8000,0,6000,2500).correction,1500)
assert.equal(crewEstimate(8000,6000,0,2500).correction,1500)
assert.equal(crewEstimate(8000,0,12000,2500).correction,2500)
assert.equal(crewEstimate(12000,6000,0,2500).payment,500)
run("INSERT INTO players VALUES(5,'Pilot',2500)")
c.join(5,code,now)
const lose=(n,stake)=>{for(let i=0;i<n;i++)c.observe(5,'crash',0,{stake,payout:0})}
lose(10,250)
run("UPDATE players SET balance=0 WHERE id=5")
assert.equal(c.summary(1,later).available,0) // free start
funding(5,50000)
lose(5,10000)
nextDay()
assert.equal(c.summary(1,later).available,25000)
c.claim(1,later)
assert.throws(()=>c.claim(1,later))
funding(5,10000)
funding(5,-4000,'balance')
lose(1,6000)
nextDay()
assert.equal(c.summary(1,later).available,3000)
c.claim(1,later)
assert.equal(one('SELECT reward FROM referrals WHERE guest=5').reward,28000)
assert.equal(one('SELECT count(*) n FROM referral_payments WHERE guest=5').n,2)
const reopened=community({db,run,one,all,check,isAccount,credit})
assert.equal(reopened.summary(1,later).available,0)
assert.equal(one('SELECT count(*) n FROM referral_payments WHERE guest=5').n,2)
funding(5,2500)
c.observe(5,'win',0,{stake:2500,price:50000,item:1})
lose(5,10000)
nextDay()
assert.equal(c.summary(1,later).available,1250) // only 2500 of additional net loss
c.claim(1,later)
funding(5,10000,'balance')
c.observe(5,'balance',10000)
lose(1,10000)
nextDay()
assert.equal(c.summary(1,later).available,0)
funding(5,50000)
lose(5,10000)
run("UPDATE players SET balance=0.1 WHERE id=5")
nextDay()
assert.equal(c.summary(1,later).available,24999) // exact residual counted before rounding
assert.equal(partnerShare(units(-50)),0)
assert.equal(partnerShare(units(101.9)),50)
run('INSERT INTO events(owner,kind,ts,details) VALUES(4,?,?,?)','radar',now,JSON.stringify(radar))
assert.throws(()=>c.join(4,code,now))
const opts={feed:true,online:true}
const live=c.stream(1,now,opts)
assert.equal(live.rows[0].name,'Игрок')
assert(!JSON.stringify(live).includes('hidden'))
assert.equal(c.stream(4,now,opts).rows[0].name,'Вы')
run('INSERT INTO visible_names VALUES(4)')
assert.equal(c.stream(1,now,opts).rows[0].name,'Other')
assert.equal(c.stream(1,now,opts).online,2)
assert.equal(c.stream(1,now+60000,opts).online,1)
assert.equal(c.stream(1,later,opts).rows.length,0)
assert.equal(c.stream(1,now,{feed:false}).rows.length,0)
assert.equal(mixRounds(live.rows,[{name:'Test'}])[1].demo,true)
assert.equal(publicRound({kind:'takeoff'},'Test'),null)
assert.equal(publicRound({kind:'crash',details:{stake:100,payout:0,rebate:50}},'Test').pay,50)
for(const v of [['orbit',-1],['orbit',12],['orbit',null],['orbit',1,2],['orbit']])assert(!validArray(v))
for(let n=0;n<12;n++)for(const stake of [10,101,9999,10000])for(let rate=76;rate<=100;rate++){
 const d=distribution(['orbit',n],stake,rate)
 assert.deepEqual(d.counts,[3,8,0,1])
 assert.equal(d.outcomes[n].payout,stake*(12*rate-800)/100)
 assert(Math.abs(d.expected-stake*rate/100)<1e-8)
}
for(let i=10;i<21;i++){
 run('INSERT INTO players VALUES(?,?,0)',i,'player '+i)
 funding(i,100)
 run('INSERT INTO referrals(guest,host,joined,net,played) VALUES(?,?,?,?,?)',i,4,now,units(100),i===20?9:10)
}
nextDay()
assert.equal(c.summary(4,later).available,500)
run('UPDATE referrals SET played=10 WHERE guest=20')
nextDay()
c.claim(4,later)
assert.equal(c.summary(4,later).paid,10)
assert.throws(()=>c.claim(4,later+1))
assert.equal(c.summary(4,later+joinDelay).available,50)
// New activity during the hold resets the clock. Winners reduce the whole group's cap.
const D=joinDelay,start=Date.UTC(2026,0,1)
function portfolio(){
 const db=new DatabaseSync(':memory:')
 db.exec(`CREATE TABLE players(id INTEGER PRIMARY KEY,name TEXT,balance REAL);
 CREATE TABLE inventory(owner INTEGER,issue_price INTEGER);
 CREATE TABLE events(id INTEGER PRIMARY KEY,owner INTEGER,kind TEXT,ts INTEGER,details TEXT,amount REAL);
 CREATE TABLE flights(owner INTEGER PRIMARY KEY,stake INTEGER);`)
 const run=(q,...a)=>db.prepare(q).run(...a)
 const one=(q,...a)=>db.prepare(q).get(...a)
 const all=(q,...a)=>db.prepare(q).all(...a)
 const p={...refDefaults}
 const open=()=>community({db,run,one,all,check,isAccount:()=>true,getPolicy:()=>p,
  credit:(id,n)=>run('UPDATE players SET balance=balance+? WHERE id=?',n,id)})
 const c=open()
 const event=(id,kind,amount,day=0)=>run('INSERT INTO events(owner,ts,kind,amount) VALUES(?,?,?,?)',id,start+D*day,kind,amount)
 const add=(id,host,loss)=>{
  run('INSERT OR IGNORE INTO players VALUES(?,?,0)',host,'host')
  run('INSERT INTO players VALUES(?,?,?)',id,'guest',Math.max(0,-loss)+10000-Math.max(0,loss))
  run('INSERT INTO referrals(guest,host,joined,net,played) VALUES(?,?,?,?,10)',id,host,start,units(loss))
  event(id,'topup',10000)
  event(id,'radar',0)
 }
 const close=day=>{const t=start+day*D;c.close(t);return c.report(t)}
 const view=(id,day)=>c.summary(id,start+day*D)
 return {db,c,open,p,event,add,close,view,run,one}
}
{
 const {c,open,p,event,add,close,view,run}=portfolio()
 add(11,1,10000);add(12,2,10000);add(13,2,-4000)
 assert.equal(view(2,0).invited,0)
 assert.equal(view(2,0.99).active,0)
 assert.equal(view(2,1).active,2)
 assert.equal(view(2,1).rounds,2)
 assert.equal(view(2,1).trend[6],2)
 assert.equal(view(2,8).active,0)
 assert.equal(view(2,8).invited,2)
 assert.equal(view(2,8).held,undefined)
 event(11,'topup',3000,29);event(11,'balance',-3000,29)
 event(12,'loss',0,29)
 assert.equal(close(30).committed,0)
 assert.equal(close(58).committed,0)
 assert.throws(()=>c.claim(1,start+58*D))
 p.expenses=2000
 const approved=close(59)
 assert.equal(approved.profit,14000)
 assert.equal(approved.cap,3500)
 assert.equal(approved.reserved,3500)
 assert.equal(view(2,59).available,1750)
 assert.equal(open().summary(1,start+59*D).available,1750)
 c.claim(2,start+59*D)
 assert.throws(()=>c.claim(2,start+59*D))
 assert.equal(close(59).reserved,1750)
 assert.equal(close(59).earned,1750)
 // Profit falls below the committed amount, without invalidating the other reservation.
 run('UPDATE players SET balance=40000 WHERE id=13')
 assert.equal(close(60).cap,0)
 assert.equal(view(1,60).available,1750)
 c.claim(1,start+60*D)
 run('UPDATE players SET balance=14000 WHERE id=13')
 p.budgetPct=100
 assert.equal(close(61).committed,3500) // no second award on a previously scaled loss
 event(12,'topup',4000,61)
 run('UPDATE referrals SET net=net+? WHERE guest=12',units(4000))
 assert.equal(close(90).committed,3500)
 assert.equal(close(91).committed,5500)
 assert.equal(view(2,91).available,2000)
}
{
 const {event,add,close,view,run,p}=portfolio()
 add(11,1,10000)
 // A second deposit, a win and full withdrawal before maturity leave only 2000 of loss.
 event(11,'topup',3000,20);event(11,'balance',-11000,20)
 run('UPDATE referrals SET net=? WHERE guest=11',units(2000))
 assert.equal(close(30).reserved,0)
 assert.equal(close(49).reserved,0)
 p.expenses=3000
 assert.equal(close(50).reserved,0)
 p.expenses=0
 assert.equal(close(51).reserved,500)
 assert.equal(view(1,51).available,500)
}
{
 const {add,run,open,close,view,one}=portfolio()
 add(11,1,10000)
 run('UPDATE referrals SET reward=5000,paid_at=?',start)
 open();open()
 assert.equal(close(31).committed,5000)
 assert.equal(view(1,31).available,0)
 assert.equal(one('SELECT count(*) n FROM referral_payments').n,1)
}
for(let n=1;n<80;n++){
 const a=Array.from({length:n},(_,i)=>({guest:i,request:i*97+11}))
 const sum=a.reduce((s,r)=>s+r.request,0),budget=Math.floor(sum*0.388)
 const out=refSplit(a,budget)
 assert.equal(out.reduce((s,r)=>s+r.amount,0),budget)
 assert.deepEqual(out,refSplit(a.reverse(),budget))
 assert(out.every(r=>r.amount>=0&&r.amount<=r.request))
}
assert.equal(refSample(refDefaults,start,true).reserved,22500)
assert.equal(refSample({...refDefaults,holdDays:99},start,true).reserved,0)
console.log('OK: 1200 Orbit cases, privacy, stream, duplicates, self-invite, residual assets, grants, expiry, delayed stats, hold reset, portfolio caps, reservations, partial payouts and migration')

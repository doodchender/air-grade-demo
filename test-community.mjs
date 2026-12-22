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
 CREATE TABLE flights(owner INTEGER);
 INSERT INTO players VALUES(1,'Host',100),(2,'Crew',2500),(3,'Guest',2500),(4,'Other',2500);
 INSERT INTO items VALUES(1,100);
 INSERT INTO inventory VALUES(2,400);`)
const check=(ok,message)=>{if(!ok)throw Error(message)}
const isAccount=id=>id!==3
const credit=(id,n,kind)=>{assert.equal(kind,'referral');run('UPDATE players SET balance=balance+? WHERE id=?',n,id)}
const c=community({db,run,one,all,check,isAccount,credit})
const now=Date.now(),later=now+joinDelay
const code=c.summary(1,now).code
const second=c.summary(2,now).code
assert.throws(()=>c.join(2,second,now))
assert.throws(()=>c.join(3,code,now))
c.join(2,code,now)
assert.throws(()=>c.join(2,code,now))
assert.throws(()=>c.join(1,second,now))
assert.equal(c.summary(1,now).invited,1)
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
assert.throws(()=>c.claim(1,later))
run('UPDATE players SET balance=0 WHERE id=2')
assert.throws(()=>c.claim(1,later))
run('DELETE FROM inventory')
run('INSERT INTO flights VALUES (2)')
assert.throws(()=>c.claim(1,later))
run('DELETE FROM flights')
assert.throws(()=>c.claim(1,later-1))
assert.equal(c.summary(1,later).available,1175)
c.claim(1,later)
assert.throws(()=>c.claim(1,later))
assert.equal(c.summary(1,later).earned,1175)
assert.equal(one('SELECT balance FROM players WHERE id=1').balance,1275)
assert.equal(partnerShare(units(99999)),49999)
assert.deepEqual(crewEstimate(50000,0,0),{loss:50000,payment:25000})
assert.deepEqual(crewEstimate(50000,8000,2000),{loss:42000,payment:19000})
assert.deepEqual(crewEstimate(50000,75000,0),{loss:0,payment:0})
assert.equal(crewEstimate(1,-1,0),null)
run("INSERT INTO players VALUES(5,'Pilot',2500)")
c.join(5,code,now)
const lose=(n,stake)=>{for(let i=0;i<n;i++)c.observe(5,'crash',0,{stake,payout:0})}
lose(10,250)
run("UPDATE players SET balance=0 WHERE id=5")
assert.equal(c.summary(1,later).available,0) // free start
funding(5,50000)
lose(5,10000)
assert.equal(c.summary(1,later).available,25000)
c.claim(1,later)
assert.throws(()=>c.claim(1,later))
funding(5,10000)
funding(5,-4000,'balance')
lose(1,6000)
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
assert.equal(c.summary(1,later).available,1250) // only 2500 of additional net loss
c.claim(1,later)
funding(5,10000,'balance')
c.observe(5,'balance',10000)
lose(1,10000)
assert.equal(c.summary(1,later).available,0)
funding(5,50000)
lose(5,10000)
run("UPDATE players SET balance=0.1 WHERE id=5")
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
assert.equal(c.summary(4,later).available,500)
run('UPDATE referrals SET played=10 WHERE guest=20')
c.claim(4,later)
assert.equal(c.summary(4,later).paid,10)
assert.throws(()=>c.claim(4,later+1))
assert.equal(c.summary(4,later+joinDelay).available,50)
console.log('OK: 1200 Orbit cases, privacy, stream, duplicates, self-invite, residual assets, grants, expiry and settlement')

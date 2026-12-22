import {randomBytes} from 'node:crypto'
import {units,coins} from './public/math.mjs'
import {joinDelay,publicRound} from './public/community.mjs'

import {refDefaults,refPlan} from './public/partners.mjs'
export function community({db,run,one,all,check,isAccount,credit,getPolicy=()=>refDefaults}){
 db.exec(`CREATE TABLE IF NOT EXISTS invite_codes(owner INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE);
 CREATE TABLE IF NOT EXISTS referrals(
 guest INTEGER PRIMARY KEY, host INTEGER NOT NULL, joined INTEGER NOT NULL, net INTEGER NOT NULL,
 played INTEGER NOT NULL DEFAULT 0, reward INTEGER, paid_at INTEGER, CHECK(host<>guest));
 CREATE INDEX IF NOT EXISTS ref_host ON referrals(host,reward);
 CREATE TABLE IF NOT EXISTS referral_payments(
 id INTEGER PRIMARY KEY,guest INTEGER NOT NULL,host INTEGER NOT NULL,amount INTEGER NOT NULL,
 paid_at INTEGER NOT NULL,loss_units INTEGER);
 CREATE INDEX IF NOT EXISTS payment_limit ON referral_payments(host,paid_at);
 CREATE INDEX IF NOT EXISTS payment_guest ON referral_payments(guest);
 INSERT INTO referral_payments(guest,host,amount,paid_at)
 SELECT guest,host,reward,paid_at FROM referrals r WHERE reward>0 AND paid_at IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM referral_payments WHERE guest=r.guest);
 CREATE INDEX IF NOT EXISTS funding_by_owner ON events(owner,amount)
 WHERE kind='topup' OR (kind='balance' AND amount<0);
 CREATE TABLE IF NOT EXISTS visible_names(owner INTEGER PRIMARY KEY);
 CREATE INDEX IF NOT EXISTS round_stream ON events(id DESC) WHERE kind IN ('win','loss','radar','crash','delivery');`)
 const connected=new Map()
 function stream(id,now,a){
  connected.set(id,now)
  for(const [key,time] of connected)if(time<=now-60000)connected.delete(key)
  const rows=a.feed?all(`SELECT e.owner,e.ts,e.kind,e.details,v.owner AS visible,p.name
   FROM events e JOIN players p ON p.id=e.owner LEFT JOIN visible_names v ON v.owner=e.owner
   WHERE e.kind IN ('win','loss','radar','crash','delivery') ORDER BY e.id DESC LIMIT 10`)
   .filter(e=>e.ts>now-86400000)
   .map(e=>publicRound({...e,details:JSON.parse(e.details)},e.owner===id?'Вы':e.visible?e.name:'Игрок')):[]
  return {rows,online:a.online?connected.size:null}
 }
 function observe(owner,kind,amount,details){
  const round=publicRound({kind,details},'')
  let delta=0
  if(round)delta=units(round.stake)-units(round.pay)
  else if(['code','daily','balance','referral'].includes(kind))delta=-units(Math.max(0,amount))
  else if(['prize','grant'].includes(kind))delta=-units(one('SELECT price FROM items WHERE id=?',details.item).price)
  else return
  run('UPDATE referrals SET net=net+?,played=played+? WHERE guest=?',delta,+!!round,owner)
 }
 const policy=()=>({...refDefaults,...getPolicy()})
 const rounds="'win','loss','crash','delivery','radar'"
 const movement=rounds+",'topup','balance','grant','prize','daily','code','referral','buy','sell','takeoff'"
 db.exec(`CREATE TABLE IF NOT EXISTS ref_batches(day INTEGER PRIMARY KEY,ts INTEGER,profit INTEGER,cap INTEGER,allocated INTEGER,policy TEXT);
 CREATE TABLE IF NOT EXISTS ref_awards(
 id INTEGER PRIMARY KEY,guest INTEGER NOT NULL,host INTEGER NOT NULL,loss INTEGER NOT NULL,
 amount INTEGER NOT NULL,approved INTEGER NOT NULL,paid INTEGER,UNIQUE(guest,loss));
 CREATE INDEX IF NOT EXISTS ref_queue ON ref_awards(host,paid,id);
 CREATE INDEX IF NOT EXISTS ref_activity ON events(owner,ts,kind);`)
 function liabilities(host,now){
  const where=host==null?'':' WHERE host=?',args=host==null?[]:[host]
  const {earned,paid}=one('SELECT coalesce(sum(amount),0) earned,count(*) paid FROM referral_payments'+where,...args)
  const {reserved,waiting}=one('SELECT coalesce(sum(amount),0) reserved,count(*) waiting FROM ref_awards WHERE paid IS NULL AND approved<=?'+(where?' AND host=?':''),now,...args)
  const pendingAmount=one('SELECT coalesce(sum(amount),0) n FROM ref_awards WHERE paid IS NULL AND approved>?'+(where?' AND host=? AND id NOT IN (SELECT award FROM ref_visibility WHERE visible>?)':''),now,...(where?[host,now]:[])).n
  return {pendingAmount,earned,paid,reserved,confirmed:paid+waiting,committed:earned+reserved}
 }
 // The opening balance is cumulative. Each close charges only the change since
 // the preceding boundary. A closed period is immutable, including hold dates.
 db.exec(`CREATE TABLE IF NOT EXISTS ref_clock(id INTEGER PRIMARY KEY,started INTEGER NOT NULL,opening INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS ref_periods(started INTEGER PRIMARY KEY,ends INTEGER UNIQUE,profit INTEGER,cap INTEGER,allocated INTEGER,policy TEXT);
 CREATE TABLE IF NOT EXISTS ref_visibility(award INTEGER PRIMARY KEY,visible INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS ref_marks(guest INTEGER PRIMARY KEY,loss INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS ref_estimates(day INTEGER,host INTEGER,amount INTEGER,PRIMARY KEY(day,host));`)
 function checkPeriod(now,p){
  const first=one('SELECT started FROM ref_clock WHERE id=1')
  check(!first||first.started+p.periodDays>Math.floor(now/joinDelay),'Выберите срок, который закончится после сегодняшнего дня')
 }
 function directResult(){
  const rows=all(`SELECT p.balance,coalesce(f.stake,0) flight,
    (SELECT coalesce(sum(issue_price),0) FROM inventory WHERE owner=p.id) items,
    (SELECT sum(amount) FROM events WHERE owner=p.id AND
     (kind IN ('topup','referral') OR (kind='balance' AND amount<0))) funding
    FROM players p LEFT JOIN flights f ON f.owner=p.id
    WHERE NOT EXISTS(SELECT 1 FROM referrals WHERE guest=p.id)
     AND EXISTS(SELECT 1 FROM events WHERE owner=p.id AND kind='topup')`)
  return rows.reduce((total,r)=>total+units(r.funding)-units(r.balance)-units(r.items)-units(r.flight),0)
 }
 function snapshot(opening,p){
  const entries=[]
  // A funded player without a referral can also win. Include their outstanding
  // assets in the same period cap, but never create an award for them.
  let gross=directResult()
  const rows=all(`SELECT r.*,p.balance,f.stake flight,
   (SELECT sum(amount) FROM events WHERE owner=r.guest AND kind='topup') deposits,
   (SELECT coalesce(sum(amount),0) FROM events WHERE owner=r.guest AND kind='balance' AND amount<0) withdrawals,
   (SELECT coalesce(sum(amount),0) FROM events WHERE owner=r.guest AND kind='referral') credits,
   (SELECT max(ts) FROM events WHERE owner=r.guest AND kind IN (${movement})) latest,
   (SELECT coalesce(sum(issue_price),0) FROM inventory WHERE owner=r.guest) items,
   (SELECT loss FROM ref_marks WHERE guest=r.guest) mark,
   (SELECT max(loss) FROM ref_awards WHERE guest=r.guest) settled,
   (SELECT max(loss_units) FROM referral_payments WHERE guest=r.guest) historical
   FROM referrals r JOIN players p ON p.id=r.guest LEFT JOIN flights f ON f.owner=r.guest`)
  for(const r of rows){
   if(!(r.deposits>0))continue
   const assets=units(r.balance)+units(r.items)+units(r.flight??0)
   const loss=Math.min(r.net,units(r.deposits)+units(r.withdrawals)-assets)
   // Include winners. Referral credits are accounted for separately in liabilities.
   gross+=loss+units(r.credits)
   if(r.balance>=1||r.items||r.flight!=null)continue
   const base=Math.max(r.mark||0,r.settled??Math.max(r.historical??0,units((r.reward||0)*2)))
   if(loss>base)entries.push({guest:r.guest,host:r.host,base,loss,rounds:r.played,
     hours:Infinity,latest:Math.max(r.joined,r.latest||0)})
  }
  const profit=gross-opening-units(p.expenses)
  return {gross,profit,plan:refPlan(p,profit,0,entries)}
 }
 function close(now){
  const day=Math.floor(now/joinDelay),p=policy()
  let clock=one('SELECT * FROM ref_clock WHERE id=1')
  if(!clock){
   // Import legacy liabilities without using the same historic gain as fresh profit.
   const last=one('SELECT profit,policy FROM ref_batches ORDER BY day DESC LIMIT 1')
   const opening=last?last.profit+units(JSON.parse(last.policy).expenses||0)+directResult():0
   run('INSERT INTO ref_clock VALUES(1,?,?)',day,opening)
   clock={started:day,opening}
  }
  const ends=clock.started+p.periodDays
  if(day<ends&&one('SELECT 1 FROM ref_batches WHERE day=?',day))return
  let {gross,profit,plan}=snapshot(clock.opening,p)
  if(day>=ends){
   run('INSERT INTO ref_periods VALUES(?,?,?,?,?,?)',clock.started,ends,profit,plan.cap,plan.allocated,JSON.stringify(p))
   for(const a of plan.awards){
    run('INSERT OR REPLACE INTO ref_marks(guest,loss) VALUES(?,?)',a.guest,a.loss)
    if(!a.amount)continue
    const release=Math.max(ends*joinDelay,a.latest+Math.max(p.delayHours*3600000,p.holdDays*joinDelay))
    const award=run('INSERT INTO ref_awards(guest,host,loss,amount,approved) VALUES(?,?,?,?,?)',a.guest,a.host,a.loss,a.amount,release)
    run('INSERT INTO ref_visibility VALUES(?,?)',award.lastInsertRowid,a.latest+p.delayHours*3600000)
   }
   // No requests means no intervening wallet movements. Skip empty windows.
   const started=ends+Math.floor((day-ends)/p.periodDays)*p.periodDays
   run('UPDATE ref_clock SET started=?,opening=? WHERE id=1',started,gross)
   profit=-units(p.expenses)
   plan=refPlan(p,profit,0,[])
  }
  run('INSERT OR REPLACE INTO ref_batches VALUES(?,?,?,?,?,?)',day,now,profit,plan.cap,plan.allocated,JSON.stringify(p))
  const preview=new Map()
  for(const a of plan.awards)preview.set(a.host,(preview.get(a.host)||0)+a.amount)
  for(const [id,n] of preview)run('INSERT OR REPLACE INTO ref_estimates VALUES(?,?,?)',day,id,n)
  run('DELETE FROM ref_estimates WHERE day<?',day-9)
 }
 function ready(host,now){
  const remaining=Math.max(0,policy().dailyLimit-one('SELECT count(*) n FROM referral_payments WHERE host=? AND paid_at>?',host,now-joinDelay).n)
  return all('SELECT * FROM ref_awards WHERE host=? AND paid IS NULL AND approved<=? ORDER BY approved,id LIMIT ?',host,now,remaining)
 }
 function stats(host,now){
  const until=Math.floor(now/3600000)*3600000-policy().delayHours*3600000
  const from=until-7*joinDelay
  const filter=host==null?'':' AND r.host=?',args=host==null?[]:[host]
  const {invited}=one('SELECT count(*) invited FROM referrals r WHERE joined<=?'+filter,until,...args)
  const trend=Array(7).fill(0)
  for(const r of all('SELECT CAST((?-joined)/86400000 AS INTEGER) age,count(*) n FROM referrals r WHERE joined>? AND joined<=?'+filter+' GROUP BY age',until,from,until,...args))trend[6-r.age]=r.n
  const recent=one(`SELECT count(DISTINCT r.guest) active,count(*) rounds FROM referrals r JOIN events e ON e.owner=r.guest
   WHERE e.ts>? AND e.ts<=? AND e.ts>=r.joined AND e.kind IN (${rounds})`+filter,from,until,...args)
  const {started}=one('SELECT started FROM ref_clock WHERE id=1')||{started:Math.floor(now/joinDelay)}
  const cutoff=one('SELECT max(day) d FROM ref_batches WHERE day BETWEEN ? AND ?',started,Math.floor(until/joinDelay)).d
  const estimate=host==null?0:one('SELECT amount FROM ref_estimates WHERE host=? AND day=?',host,cutoff)?.amount||0
  return {invited,trend,until,estimate,ends:(started+policy().periodDays)*joinDelay,...recent,...liabilities(host,now)}
 }
 function report(now){
  const last=one('SELECT ts,profit,cap,allocated,policy FROM ref_batches ORDER BY day DESC LIMIT 1')
  const s=stats(null,now)
  const history=all('SELECT started,ends,profit,cap,allocated FROM ref_periods ORDER BY ends DESC LIMIT 6')
  return {...s,history,profit:coins(last.profit),cap:last.cap,closed:last.ts,estimated:last.allocated,remaining:Math.max(0,last.cap-last.allocated),
   pending:last.policy!==JSON.stringify(policy())}
 }
 function summary(id,now){
  const showName=!!one('SELECT owner FROM visible_names WHERE owner=?',id)
  const joined=!!one('SELECT guest FROM referrals WHERE guest=?',id)
  const eligible=id!==1&&!joined&&!one('SELECT id FROM events WHERE owner=? LIMIT 1',id)&&!one('SELECT guest FROM referrals WHERE host=? LIMIT 1',id)
  if(!isAccount(id))return {showName,eligible}
  if(!one('SELECT owner FROM invite_codes WHERE owner=?',id))
   run('INSERT INTO invite_codes VALUES (?,?)',id,randomBytes(8).toString('hex').toUpperCase())
  const {code}=one('SELECT code FROM invite_codes WHERE owner=?',id)
  const available=ready(id,now).reduce((n,r)=>n+r.amount,0)
  return {code,...stats(id,now),available,eligible,joined,showName}
 }
 function join(id,code,now){
  check(isAccount(id),'Сначала войдите в профиль',403)
  check(typeof code==='string'&&/^[A-F0-9]{16}$/.test(code),'Проверьте код приглашения')
  const host=one('SELECT owner FROM invite_codes WHERE code=?',code)?.owner
  check(host&&host!==id&&isAccount(host),'Код недействителен или принадлежит вам')
  check(summary(id,now).eligible,'Код можно принять один раз до первой операции и приглашения друзей',409)
  const {value}=one('SELECT coalesce(sum(issue_price),0) value FROM inventory WHERE owner=?',id)
  run('INSERT INTO referrals(guest,host,joined,net) VALUES (?,?,?,?)',id,host,now,-units(value)-units(one('SELECT balance FROM players WHERE id=?',id).balance))
 }
 function claim(id,now){
  check(isAccount(id),'Войдите в профиль',403)
  let amount=0,count=0
  for(const r of ready(id,now)){
   if(run('UPDATE ref_awards SET paid=? WHERE id=? AND host=? AND paid IS NULL',now,r.id,id).changes){
    run('UPDATE referrals SET reward=coalesce(reward,0)+?,paid_at=? WHERE guest=?',r.amount,now,r.guest)
    run('INSERT INTO referral_payments(guest,host,amount,paid_at,loss_units) VALUES(?,?,?,?,?)',r.guest,id,r.amount,now,r.loss)
    amount+=r.amount;count++
   }
  }
  check(amount>0,'Сейчас нет доступных начислений',409)
  credit(id,amount,'referral',{count})
 }
 return {observe,summary,join,claim,stream,close,report,checkPeriod}
}

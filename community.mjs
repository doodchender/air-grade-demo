import {randomBytes} from 'node:crypto'
import {units} from './public/math.mjs'
import {joinDelay,partnerShare,publicRound} from './public/community.mjs'

export function community({db,run,one,all,check,isAccount,credit}){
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
 function ready(host,now){
  // A reserved flight stake and unsold inventory are assets, not a loss.
  const remaining=Math.max(0,10-one('SELECT count(*) n FROM referral_payments WHERE host=? AND paid_at>?',host,now-joinDelay).n)
  if(!remaining)return []
  // Independent reconciliation against the complete ledger. Joining requires no prior operations.
  // Credits issued as gifts are never funding. Administrative debits count as outflows.
  return all(`WITH eligible AS (
   SELECT r.guest,r.joined,coalesce(r.reward,0) paid,
    min(r.net,300*coalesce((SELECT sum(amount) FROM events WHERE owner=r.guest
      AND (kind='topup' OR (kind='balance' AND amount<0))),0)-cast(round(p.balance*300) AS INTEGER)) loss
   FROM referrals r JOIN players p ON p.id=r.guest
   WHERE r.host=? AND r.joined<=? AND r.played>=10 AND r.net>=600 AND p.balance<1
   AND NOT EXISTS(SELECT 1 FROM inventory WHERE owner=r.guest)
   AND NOT EXISTS(SELECT 1 FROM flights WHERE owner=r.guest))
   SELECT * FROM eligible WHERE loss>=600*(paid+1) ORDER BY joined,guest LIMIT ?`,host,now-joinDelay,remaining)
 }
 function summary(id,now){
  const showName=!!one('SELECT owner FROM visible_names WHERE owner=?',id)
  const joined=!!one('SELECT guest FROM referrals WHERE guest=?',id)
  const eligible=id!==1&&!joined&&!one('SELECT id FROM events WHERE owner=? LIMIT 1',id)&&!one('SELECT guest FROM referrals WHERE host=? LIMIT 1',id)
  if(!isAccount(id))return {showName,eligible}
  if(!one('SELECT owner FROM invite_codes WHERE owner=?',id))
   run('INSERT INTO invite_codes VALUES (?,?)',id,randomBytes(8).toString('hex').toUpperCase())
  const {code}=one('SELECT code FROM invite_codes WHERE owner=?',id)
  const stats=one('SELECT count(*) invited,count(reward) paid,coalesce(sum(reward),0) earned FROM referrals WHERE host=?',id)
  const available=ready(id,now).reduce((n,r)=>n+partnerShare(r.loss,r.paid),0)
  return {code,...stats,available,eligible,joined,showName}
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
   const share=partnerShare(r.loss,r.paid)
   if(share&&run('UPDATE referrals SET reward=?,paid_at=? WHERE guest=? AND coalesce(reward,0)=?',r.paid+share,now,r.guest,r.paid).changes){
    run('INSERT INTO referral_payments(guest,host,amount,paid_at,loss_units) VALUES(?,?,?,?,?)',r.guest,id,share,now,r.loss)
    amount+=share;count++
   }
  }
  check(amount>0,'Сейчас нет доступных начислений',409)
  credit(id,amount,'referral',{count})
 }
 return {observe,summary,join,claim,stream}
}

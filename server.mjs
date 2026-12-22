import {refDefaults,validateRefPolicy} from './public/partners.mjs'
import {community} from './community.mjs'
import {initialCoins} from './public/community.mjs'
import {publicOrigin,createLogins} from './auth.mjs'
import {upgradeBonus,checkPayouts,dailyDefaults,validateSettings,activityDefaults,validateActivity} from './public/operations.mjs'
import {validArray,echo} from './public/economy.mjs'
import {fairness} from './fair.mjs'
import {rarities,tiers} from './rarity.mjs'
import {withWelcome,dailyPrize,rates,weights,upgradeResult,addCoins} from './public/math.mjs'
import {flights} from './flights.mjs'
import { createServer } from 'node:http'
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { catalog, starter, prizes } from './seed.mjs'
import { quote } from './public/math.mjs'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
if(process.env.AIR_TEST!=='1'&&existsSync('.env'))process.loadEnvFile('.env')
const external=publicOrigin(process.env.AIR_TEST==='1'?'':process.env.AIR_PUBLIC_ORIGIN)
const logins=createLogins(process.env.AIR_TEST==='1'?{}:process.env)
const port = Number(process.env.PORT || 4178)
const dir = process.env.AIR_TEST === '1' ? 'test-data-'+process.pid : 'data'
mkdirSync(dir,{recursive:true})
const keyfile = dir+'/admin.txt'
if(!existsSync(keyfile)) writeFileSync(keyfile,randomBytes(12).toString('base64url')+'\n',{flag:'wx'})
const password = Buffer.from(readFileSync(keyfile,'utf8').trim())
if(password.length < 10) throw Error('Пароль должен содержать минимум 10 символов')
const playerfile=dir+'/northfox.txt'
if(!existsSync(playerfile))writeFileSync(playerfile,randomBytes(12).toString('base64url')+'\n',{flag:'wx'})
const playerPassword=Buffer.from(readFileSync(playerfile,'utf8').trim())
if(playerPassword.length<10)throw Error('Пароль игрока слишком короткий')
const db = new DatabaseSync(dir+'/air.db')
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,cap INTEGER,rate INTEGER,daily INTEGER,rev INTEGER);
INSERT OR IGNORE INTO settings(id,cap,rate,daily,rev) VALUES (1,80,94,${dailyDefaults.daily},0);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY,name TEXT,price INTEGER,tone TEXT,enabled INTEGER);
CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY,token TEXT UNIQUE,name TEXT,balance INTEGER,claimed INTEGER);
CREATE TABLE IF NOT EXISTS inventory(id INTEGER PRIMARY KEY AUTOINCREMENT,owner INTEGER,item INTEGER);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,owner INTEGER,ts INTEGER,kind TEXT,amount INTEGER,details TEXT);
CREATE TABLE IF NOT EXISTS draws(period INTEGER,ends INTEGER,owner INTEGER,PRIMARY KEY(period,ends,owner));
CREATE TABLE IF NOT EXISTS winners(period INTEGER,ends INTEGER,owner INTEGER,PRIMARY KEY(period,ends));
CREATE TABLE IF NOT EXISTS codes(code TEXT PRIMARY KEY,amount INTEGER,enabled INTEGER);
CREATE TABLE IF NOT EXISTS used(code TEXT,owner INTEGER,PRIMARY KEY(code,owner));
CREATE INDEX IF NOT EXISTS inv_owner ON inventory(owner);
CREATE INDEX IF NOT EXISTS events_owner ON events(owner,id);
`)
const run=(q,...args)=>db.prepare(q).run(...args)
const one=(q,...args)=>db.prepare(q).get(...args)
const all=(q,...args)=>db.prepare(q).all(...args)
db.exec('BEGIN IMMEDIATE')
if(!one("SELECT name FROM pragma_table_info('settings') WHERE name='extras'")){
 db.exec("ALTER TABLE settings ADD COLUMN extras TEXT; ALTER TABLE items ADD COLUMN rarity TEXT;")
 run('UPDATE settings SET rate=94,cap=80,extras=?,rev=rev+1',JSON.stringify({bonusVersion:2,extraDaily:dailyDefaults.extraDaily,extraChance:dailyDefaults.extraChance,cashback:2,chances:[10,25,50,75,80],multipliers:[1.5,2,3,5,10],rates,weights}))
}
// Only the former defaults migrate. An admin can explicitly restore them later.
const previous=one('SELECT daily,extras FROM settings')
const oldExtras=JSON.parse(previous.extras)
const migratedBonus=upgradeBonus({daily:previous.daily,...oldExtras})
if(migratedBonus){
 const {daily,...bonus}=migratedBonus
 run('UPDATE settings SET daily=?,extras=?,rev=rev+1 WHERE id=1',daily,JSON.stringify({...oldExtras,...bonus}))
}
catalog.forEach(([name,price,tone],i)=>run('INSERT OR IGNORE INTO items(id,name,price,tone,enabled) VALUES (?,?,?,?,1)',i,name,price,tone))
if(!one("SELECT name FROM pragma_table_info('codes') WHERE name='max_uses'")){
 db.exec('ALTER TABLE codes ADD COLUMN max_uses INTEGER NOT NULL DEFAULT 100')
}
if(!one("SELECT name FROM pragma_table_info('inventory') WHERE name='issue_price'")){
 db.exec('ALTER TABLE inventory ADD COLUMN issue_price INTEGER; UPDATE inventory SET issue_price=(SELECT price FROM items WHERE items.id=inventory.item)')
}
if(!one("SELECT name FROM pragma_table_info('players') WHERE name='rounds'")){
 db.exec(`ALTER TABLE players ADD COLUMN rounds INTEGER NOT NULL DEFAULT 0;
 UPDATE players SET rounds=min(3,(SELECT count(*) FROM events WHERE events.owner=players.id AND kind IN ('win','loss','takeoff','radar')))`)
}
db.exec(`CREATE TABLE IF NOT EXISTS identities(
 provider TEXT NOT NULL, subject TEXT NOT NULL, owner INTEGER NOT NULL REFERENCES players(id),
 PRIMARY KEY(provider,subject), UNIQUE(owner,provider))`)
if(!one("SELECT name FROM pragma_table_info('players') WHERE name='avatar'")){
 db.exec('ALTER TABLE players ADD COLUMN avatar INTEGER NOT NULL DEFAULT 11; ALTER TABLE players ADD COLUMN pin INTEGER')
}
db.exec(`CREATE TRIGGER IF NOT EXISTS clear_pin AFTER DELETE ON inventory
 BEGIN UPDATE players SET pin=NULL WHERE id=OLD.owner AND pin=OLD.id; END`)
const isAccount=id=>id===1||!!one('SELECT 1 FROM identities WHERE owner=?',id)
const token=()=>randomBytes(24).toString('hex')
const rules=()=>{
 const {extras,...row}=one('SELECT * FROM settings')
 const parsed=JSON.parse(extras)
 return {activity:activityDefaults,radar:93,...row,...parsed,refPolicy:{...refDefaults,...parsed.refPolicy}}
}
const inventory=id=>all('SELECT inventory.id,item,issue_price AS price FROM inventory WHERE owner=? ORDER BY inventory.id',id)
const add=(id,item)=>run('INSERT INTO inventory(owner,item,issue_price) SELECT ?,id,price FROM items WHERE id=?',id,item).lastInsertRowid
if(!one('SELECT id FROM players WHERE id=1')){
 run("INSERT INTO players(id,token,name,balance,claimed) VALUES (1,?,'NorthFox',100000,0)",token())
 for(const item of starter)add(1,item)
}
db.exec('COMMIT')
const reserve=id=>one('UPDATE players SET rounds=rounds+1 WHERE id=? AND rounds<3 RETURNING rounds',id)?.rounds??0
const latest=id=>one('SELECT coalesce(max(id),0) last FROM events WHERE owner=?',id).last
const log=(owner,kind,amount,details={})=>{
 social.observe(owner,kind,amount,details)
 return run('INSERT INTO events(owner,ts,kind,amount,details) VALUES (?,?,?,?,?)',owner,Date.now(),kind,amount,JSON.stringify(details))
}
const check=(ok,message='Проверьте введённые данные',status=400)=>{if(!ok) throw Object.assign(Error(message),{status})}
const integer=(n,min=0,max=1000000)=>Number.isSafeInteger(n)&&n>=min&&n<=max
function credit(id,delta,kind,details) {
  const row=one('SELECT balance FROM players WHERE id=?',id)
  const balance=row&&addCoins(row.balance,delta)
  check(row&&balance>=0&&Number.isSafeInteger(Math.round(balance*300))&&(!['balance','topup'].includes(kind)||balance<=100000000),'Проверьте баланс')
  run('UPDATE players SET balance=? WHERE id=?',balance,id)
  log(id,kind,delta,details)
}
const fair=fairness({db,run,one,check})
const flightService=flights({db,fair,rules,one,run,check,credit,integer,reserve})
const social=community({db,run,one,all,check,isAccount,credit,getPolicy:()=>rules().refPolicy})
function settle(now) {
  for(const {period,ends} of all('SELECT DISTINCT period,ends FROM draws WHERE ends<=?',now)){
    const entries=all('SELECT owner FROM draws WHERE period=? AND ends=?',period,ends)
    const {owner}=entries[randomInt(entries.length)]
    run('INSERT INTO winners VALUES (?,?,?)',period,ends,owner)
    const item=prizes[period][1]
    add(owner,item)
    log(owner,'prize',0,{item})
    run('DELETE FROM draws WHERE period=? AND ends=?',period,ends)
  }
}
function draws(id,now){
  return prizes.map(([sec,item,title],period)=>{
    const step=sec*1000, offset=period===2?345600000:0
    const ends=(Math.floor((now-offset)/step)+1)*step+offset
    const {total,joined}=one('SELECT count(*) total,count(CASE WHEN owner=? THEN 1 END) joined FROM draws WHERE period=? AND ends=?',id,period,ends)
    const last=one('SELECT name FROM winners JOIN players ON players.id=owner WHERE period=? ORDER BY ends DESC LIMIT 1',period)
    return {period,item,title,ends,total,joined,last:last?.name}
  })
}
function history(where,...params){
  return all('SELECT events.id,owner,ts,kind,amount,details,name FROM events JOIN players ON players.id=owner '+where+' ORDER BY events.id DESC LIMIT 100',...params).map(e=>({...e,details:JSON.parse(e.details)}))
}
function snapshot(id,admin,now,knownRev) {
  const config=rules()
  const state={starterValue:starter.reduce((v,i)=>v+one('SELECT price FROM items WHERE id=?',i).price,0),fair:fair.preview(id),tiers,player:one('SELECT id,name,balance,claimed,rounds,avatar,pin FROM players WHERE id=?',id),flight:flightService.active(id),rules:config,items:knownRev===config.rev?undefined:all('SELECT * FROM items ORDER BY id').map(x=>({...x,grade:x.rarity||rarities[x.id].grade,source:x.rarity?'Администратор':rarities[x.id].source,game:catalog[x.id][3],file:catalog[x.id][4]})),inventory:inventory(id),events:history('WHERE owner=?',id),draws:draws(id,now),
    now}
  state.referral=social.summary(id,now)
  state.live=social.stream(id,now,config.activity)
  state.auth={available:logins.available,linked:all('SELECT provider FROM identities WHERE owner=?',id).map(x=>x.provider),signedIn:isAccount(id)}
  if(!admin){const {expenses,...visible}=config.refPolicy;config.refPolicy=visible}
  if(admin)state.admin={refReport:social.report(now),players:all('SELECT id,name,balance,(SELECT coalesce(max(id),0) FROM events WHERE owner=players.id) last,(SELECT COUNT(*) FROM inventory WHERE owner=players.id) count FROM players ORDER BY id DESC'),events:history(''),codes:all('SELECT code,amount,enabled,max_uses AS maxUses,(SELECT COUNT(*) FROM used WHERE used.code=codes.code) count FROM codes')}
  return state
}
function action(path,b,id,now,admin) {
  const s=rules()
  if(path==='/api/takeoff'||path==='/api/upgrade')checkPayouts(s,check,path.slice(5))
  if(path.startsWith('/api/admin/')) check(admin,'Войдите в панель',403)
  if(['/api/daily','/api/radar','/api/takeoff','/api/buy','/api/upgrade','/api/sell','/api/admin/item','/api/admin/settings','/api/admin/activity','/api/admin/referrals'].includes(path))
    check(b.rev===s.rev,'Настройки или цены изменились. Проверьте новый расчёт.',409)
  if(['/api/buy','/api/upgrade'].includes(path))check(b.last===latest(id),'Баланс изменился, проверьте сумму',409)
  if(['/api/admin/grant','/api/admin/balance'].includes(path)){
    check(integer(b.owner,1)&&one('SELECT id FROM players WHERE id=?',b.owner))
    check(b.last===latest(b.owner),'Счёт игрока изменился. Проверьте сумму и предметы.',409)
  }
  switch(path){
    case '/api/takeoff':case '/api/advance':case '/api/land':
      return flightService.handle(id,path.slice(5),b)
    case '/api/state':break
    case '/api/admin/statistics':{
     check([0,1,7,30].includes(b.days))
     const from=b.days?(Math.floor(now/86400000)+1-b.days)*86400000:0
     const groups=all(`SELECT CASE WHEN kind IN ('win','loss') THEN 0 WHEN kind='radar' THEN 2 ELSE 1 END mode,
       count(*) rounds,sum(round(json_extract(details,'$.stake')*300)) staked,
       sum(round((CASE kind WHEN 'win' THEN json_extract(details,'$.price')
        WHEN 'loss' THEN json_extract(details,'$.cashback') ELSE json_extract(details,'$.payout') END
        +coalesce(json_extract(details,'$.rebate'),0))*300)) returned
      FROM events WHERE ts>=? AND kind IN ('win','loss','radar','crash','delivery') GROUP BY mode`,from)
     return ['Апгрейд','Аирдроп','Пеленг'].map((label,i)=>{
      const {staked,returned,rounds}=groups.find(r=>r.mode===i)||{staked:0,returned:0,rounds:0}
      return {label,staked:staked/300,returned:returned/300,profit:(staked-returned)/300,rounds}
     })
    }
    case '/api/invite':social.join(id,b.code,now);break
    case '/api/commission':social.claim(id,now);break
    case '/api/profile':
      if(typeof b.showName==='boolean')run(b.showName?'INSERT OR IGNORE INTO visible_names(owner) VALUES (?)':'DELETE FROM visible_names WHERE owner=?',id)
      check(integer(b.avatar,0,catalog.length-1)&&typeof b.name==='string'&&/^[\p{L}\p{N}_ -]{2,20}$/u.test(b.name.trim()),'Проверьте аватар и имя из 2–20 символов')
      run('UPDATE players SET name=?,avatar=? WHERE id=?',b.name.trim(),b.avatar,id)
      break
    case '/api/pin':
      check(b.id===null||Number.isSafeInteger(b.id)&&one('SELECT id FROM inventory WHERE owner=? AND id=?',id,b.id),'Предмета уже нет в инвентаре',409)
      run('UPDATE players SET pin=? WHERE id=?',b.id,id)
      break
    case '/api/name':
      check(typeof b.name==='string' && /^[\p{L}\p{N}_ -]{2,20}$/u.test(b.name.trim()),'Имя должно содержать от 2 до 20 букв или цифр')
      run('UPDATE players SET name=? WHERE id=?',b.name.trim(),id)
      break
    case '/api/radar':{
      const {stake,centers}=b
      check(integer(stake,10,10000)&&validArray(centers))
      check(stake<=one('SELECT balance FROM players WHERE id=?',id).balance,'Недостаточно монет')
      check(b.last===(one('SELECT max(id) last FROM events WHERE owner=?',id).last||0),'Баланс изменился',409)
      const proof=fair.draw(id,b,'radar',12)
      const result=withWelcome({version:2,stake,centers,radar:s.radar,proof,...echo(centers,proof.ticket,stake,s.radar)},reserve(id))
      credit(id,addCoins(addCoins(result.payout,result.rebate),-stake),'radar',result)
      return result
    }
    case '/api/upgrade':{
      check(Array.isArray(b.ids)&&b.ids.length<=6&&integer(b.extra)&&integer(b.target))
      if(!b.ids.length)check(b.extra>0,'Выберите скин или укажите сумму')
      const inv=inventory(id).filter(x=>b.ids.includes(x.id))
      check(inv.length===b.ids.length,'Инвентарь уже изменился',409)
      const target=one('SELECT * FROM items WHERE id=? AND enabled=1',b.target)
      check(target,'Цель недоступна')
      const stake=inv.reduce((n,x)=>n+x.price,b.extra)
      const {valid,odds,size}=quote(stake,target.price,s)
      check(valid,'Выберите более дорогую цель или уменьшите сумму')
      check(odds===b.odds,'Шанс изменился, проверьте расчёт',409)
      check(b.extra<=one('SELECT balance FROM players WHERE id=?',id).balance,'Проверьте баланс')
      const proof=fair.draw(id,b,'upgrade',size)
      const result=withWelcome({...upgradeResult(proof,stake,target.price,s),extra:b.extra,rev:s.rev,item:b.target,sources:inv.map(x=>x.item)},reserve(id))
      const {win,cashback}=result
      credit(id,addCoins(addCoins(cashback,result.rebate),-b.extra),win?'win':'loss',result)
      for(const row of inv)run('DELETE FROM inventory WHERE id=? AND owner=?',row.id,id)
      if(win) result.received=add(id,b.target)
      return result
    }
    case '/api/buy':{
      check(integer(b.item))
      const item=one('SELECT * FROM items WHERE enabled=1 AND id=?',b.item)
      check(item,'Товар недоступен')
      credit(id,-item.price,'buy',{item:b.item})
      return {received:add(id,b.item)}
    }
    case '/api/sell':{
      const row=inventory(id).find(x=>x.id===b.id)
      check(row,'Скин уже использован',409)
      run('DELETE FROM inventory WHERE id=?',row.id)
      credit(id,row.price,'sell',{item:row.item})
      break
    }
    case '/api/daily':{
      check(now-one('SELECT claimed FROM players WHERE id=?',id).claimed>=86400000,'Бонус уже получен')
      run('UPDATE players SET claimed=? WHERE id=?',now,id)
      const result=dailyPrize(fair.draw(id,b,'daily',100),s)
      credit(id,result.payout,'daily',result)
      return result
    }
    case '/api/join':{
      const draw=draws(id,now).find(x=>x.period===b.period)
      check(draw && !draw.joined && b.ends===draw.ends,'Розыгрыш обновился',409)
      run('INSERT INTO draws VALUES (?,?,?)',b.period,draw.ends,id)
      break
    }
    case '/api/code':{
      check(typeof b.code==='string')
      const code=b.code.trim().toUpperCase()
      const promo=one('SELECT amount,max_uses FROM codes WHERE code=? AND enabled=1',code)
      check(promo,'Промокод недействителен')
      check(one('SELECT COUNT(*) n FROM used WHERE code=?',code).n<promo.max_uses,'Лимит промокода исчерпан')
      check(run('INSERT OR IGNORE INTO used VALUES (?,?)',code,id).changes,'Промокод уже использован')
      credit(id,promo.amount,'code',{code})
      break
    }
    case '/api/admin/referrals':{
      const refPolicy=validateRefPolicy(b,check)
      social.checkPeriod(now,refPolicy)
      run("UPDATE settings SET extras=json_set(extras,'$.refPolicy',json(?)),rev=rev+1",JSON.stringify(refPolicy))
      log(id,'settings',0,{refPolicy})
      break
    }
    case '/api/admin/activity':{
      const activity=validateActivity(b,check)
      run("UPDATE settings SET extras=json_set(extras,'$.activity',json(?)),rev=rev+1",JSON.stringify(activity))
      log(id,'settings',0,{activity})
      break
    }
    case '/api/admin/settings':
      {
       const extras={...validateSettings(b,check),activity:s.activity,refPolicy:s.refPolicy}
       run('UPDATE settings SET cap=?,rate=?,daily=?,extras=?,rev=rev+1',b.cap,b.rate,b.daily,JSON.stringify(extras))
       log(id,'settings',0,{cap:b.cap,rate:b.rate,daily:b.daily,...extras})
      }
      break
    case '/api/admin/item':
      check(integer(b.item,0,catalog.length-1)&&integer(b.price,1,1000000)&&typeof b.name==='string'&&b.name.trim().length>0&&b.name.length<=90&&typeof b.enabled==='boolean')
      check(!b.rarity||tiers.includes(b.rarity))
      run('UPDATE items SET name=?,price=?,enabled=?,rarity=? WHERE id=?',b.name.trim(),b.price,+b.enabled,b.rarity||null,b.item)
      run('UPDATE settings SET rev=rev+1')
      log(id,'edit',0,{item:b.item,price:b.price})
      break
    case '/api/admin/balance':
      check(integer(b.owner,1)&&integer(b.delta,-1000000)&&b.delta!==0)
      check(b.source===undefined||b.source==='balance'||b.source==='topup'&&b.delta>0,'Взнос должен быть положительным')
      credit(b.owner,b.delta,b.source==='topup'?'topup':'balance')
      break
    case '/api/admin/grant':
      check(integer(b.owner,1)&&one('SELECT id FROM players WHERE id=?',b.owner)&&integer(b.item,0,catalog.length-1))
      add(b.owner,b.item)
      log(b.owner,'grant',0,{item:b.item})
      break
    case '/api/admin/code':
      check(typeof b.code==='string'&&/^[A-Z0-9_-]{3,24}$/.test(b.code)&&integer(b.amount,1)&&typeof b.enabled==='boolean')
      check(integer(b.maxUses,1,100000),'Укажите общий лимит активаций')
      run('INSERT INTO codes(code,amount,enabled,max_uses) VALUES (?,?,?,?) ON CONFLICT(code) DO UPDATE SET enabled=excluded.enabled,amount=excluded.amount,max_uses=excluded.max_uses',b.code,b.amount,+b.enabled,b.maxUses)
      break
    default:check(false,'Не найдено',404)
  }
}

const sessions=new Map()
let failures=[],guestStarts=[]
const mime={html:'text/html; charset=utf-8',css:'text/css',mjs:'text/javascript',woff2:'font/woff2',png:'image/png',webp:'image/webp'}
export async function handleRequest(req,res){
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
  res.setHeader('Cache-Control','no-store')
  try {
    const origin=external||'http://'+req.headers.host
    const hosts=external?[new URL(external).host]:['127.0.0.1:'+port,'localhost:'+port]
    check(hosts.includes(req.headers.host),'Неверный адрес',403)
    const path=req.url.split('?')[0]
    const cookies=Object.fromEntries((req.headers.cookie||'').split(/;\s*/).map(x=>x.split('=')))
    const set=(name,value,age)=>res.appendHeader('Set-Cookie',name+'='+value+'; Path=/; SameSite='+(name==='airplayer'?'Lax':'Strict')+'; HttpOnly; Max-Age='+age+(external?'; Secure':''))
    res.setHeader('Referrer-Policy','no-referrer')
    const cb=/^\/auth\/(google|telegram|steam)\/callback$/.exec(path)
    if(cb){
      let outcome='failed'
      try{
        check(req.method==='GET'&&req.url.length<=16384)
        const params=new URL(req.url,origin).searchParams
        const {player,provider,subject,intent}=await logins.finish(cb[1],origin,cookies.airplayer,params)
        // No network calls while the SQLite write lock is held.
        db.exec('BEGIN IMMEDIATE')
        check(one('SELECT id FROM players WHERE token=?',cookies.airplayer)?.id===player)
        const found=one('SELECT owner FROM identities WHERE provider=? AND subject=?',provider,subject)
        const signedIn=isAccount(player)
        check(intent===(signedIn?'link':'login'))
        if(signedIn&&found&&found.owner!==player){
          outcome='occupied'
          check(false)
        }
        const owner=found?.owner??player
        if(!found)run('INSERT INTO identities(provider,subject,owner) VALUES (?,?,?)',provider,subject,player)
        const fresh=token()
        run('UPDATE players SET token=? WHERE id=?',fresh,owner)
        db.exec('COMMIT')
        sessions.delete(cookies.airadmin);set('airadmin','',0)
        if(!signedIn&&owner===player)set('airguest','',0)
        if(!signedIn&&owner!==player)set('airguest',cookies.airplayer,31536000)
        set('airplayer',fresh,2592000)
        outcome=found?'login':'linked'
      }catch{
        if(db.isTransaction)db.exec('ROLLBACK')
      }
      res.statusCode=303
      res.setHeader('Location','/account?auth='+outcome)
      return res.end()
    }
    if(!path.startsWith('/api/')){
      const file=['/','/radar','/upgrade','/airdrop','/admin','/rewards','/history','/account','/referrals'].includes(path)?'/index.html':path
      check(/^\/(assets\/)?[a-z0-9-]+\.(mjs|css|html|png|webp|woff2)$/.test(file)&&existsSync('public'+file),'Нет файла',404)
      if(file.startsWith('/assets/'))res.setHeader('Cache-Control','private, max-age=86400')
      res.setHeader('Content-Type',mime[file.split('.').pop()])
      return res.end(readFileSync('public'+file))
    }
    res.setHeader('Content-Type','application/json; charset=utf-8')
    check(req.method==='POST'&&req.headers['content-type']==='application/json' && req.headers.origin===origin,'Доступ запрещён',403)
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){raw+=part; check(raw.length<8192)}
    let b
    try {b=JSON.parse(raw)}catch{check(false)}
    check(b && typeof b==='object'&&!Array.isArray(b))
    const now=Date.now()
    for(const [key,session] of sessions)if(session.expiry<=now)sessions.delete(key)
    let admin=!!cookies.airplayer&&sessions.get(cookies.airadmin)?.player===cookies.airplayer
    if(path==='/api/stream'){
      const id=one('SELECT id FROM players WHERE token=?',cookies.airplayer||'')?.id
      check(id&&id===b.activePlayer,'Обновите профиль',409)
      const config=rules()
      return res.end(JSON.stringify({live:social.stream(id,now,config.activity),activity:config.activity}))
    }
    if(path==='/api/auth-start'){
      const id=one('SELECT id FROM players WHERE token=?',cookies.airplayer||'')?.id
      check(id&&id===b.player&&b.intent===(isAccount(id)?'link':'login'),'Профиль изменился. Обновите страницу.',409)
      check(typeof b.provider==='string'&&Object.hasOwn(logins.available,b.provider)&&logins.available[b.provider],'Этот способ входа не настроен',400)
      check(!one('SELECT 1 FROM identities WHERE owner=? AND provider=?',id,b.provider),'Уже подключено',409)
      const redirect=logins.start(b.provider,origin,id,cookies.airplayer,b.intent)
      return res.end(JSON.stringify({redirect}))
    }
    let endpoint=path
    let playerLogin=false
    if(path==='/api/login'||path==='/api/player-login'){
      playerLogin=path==='/api/player-login'
      const expected=playerLogin?playerPassword:password
      failures=failures.filter(x=>x>now-60000)
      check(failures.length<8,'Повторите через минуту',429)
      const input=Buffer.from(String(b.password||''))
      if(input.length!==expected.length||!timingSafeEqual(input,expected)){
        failures.push(now);check(false,'Неверный пароль',401)
      }
      if(!playerLogin){
        const key=token()
        check(cookies.airplayer&&one('SELECT id FROM players WHERE token=?',cookies.airplayer),'Обновите страницу',409)
        sessions.delete(cookies.airadmin)
        sessions.set(key,{expiry:now+8*3600000,player:cookies.airplayer});set('airadmin',key,28800)
        admin=true
      }
      endpoint='/api/state'
    }
    if(path==='/api/logout'){
      sessions.delete(cookies.airadmin);set('airadmin','',0)
      admin=false;endpoint='/api/state'
    }
    db.exec('BEGIN IMMEDIATE')
    let id=one('SELECT id FROM players WHERE token=?',cookies.airplayer||'')?.id
    if(id>1&&!isAccount(id)&&cookies.airguest!==cookies.airplayer)set('airguest',cookies.airplayer,31536000)
    if(playerLogin){
      if(id&&id!==1&&isAccount(id))run('UPDATE players SET token=? WHERE id=?',token(),id)
      sessions.delete(cookies.airadmin);set('airadmin','',0)
      admin=false;id=1
      const fresh=token()
      run('UPDATE players SET token=? WHERE id=1',fresh)
      set('airplayer',fresh,31536000)
    }else if(path==='/api/player-logout'){
      if(id&&isAccount(id)){
        run('UPDATE players SET token=? WHERE id=?',token(),id)
        id=undefined
      }
      sessions.delete(cookies.airadmin);set('airadmin','',0)
      admin=false;endpoint='/api/state'
    }
    if(!id&&endpoint==='/api/state'){
      id=one('SELECT id FROM players WHERE token=? AND id>1 AND NOT EXISTS(SELECT 1 FROM identities WHERE owner=players.id)',cookies.airguest||'')?.id
      if(id)set('airplayer',cookies.airguest,31536000)
    }
    if(!id){
      check(endpoint==='/api/state','Обновите страницу',409)
      guestStarts=guestStarts.filter(t=>now-t<60000)
      check(guestStarts.length<12,'Слишком много новых гостевых профилей. Повторите через минуту.',429)
      guestStarts.push(now)
      const key=token()
      set('airguest',key,31536000)
      id=run("INSERT INTO players(token,name,balance,claimed) VALUES (?,'Гость',?,0)",key,initialCoins).lastInsertRowid
      run("UPDATE players SET name=? WHERE id=?",'Игрок '+id,id)
      for(const item of starter)add(id,item)
      set('airplayer',key,31536000)
    }
    if((b.activePlayer!==undefined||['/api/profile','/api/pin','/api/invite','/api/commission'].includes(endpoint))&&endpoint!=='/api/state')check(b.activePlayer===id,'Профиль изменился',409)
    social.close(now)
    settle(now)
    const result=action(endpoint,b,id,now,admin)
    const state=snapshot(id,admin,now,b.catalogRev)
    db.exec('COMMIT')
    res.end(JSON.stringify({state,result}))
  }catch(e){
    if(db.isTransaction)db.exec('ROLLBACK')
    if(!e.status)console.error(e)
    res.statusCode=e.status||500
    res.end(JSON.stringify({error:e.status?e.message:'Ошибка сервера'}))
  }
}
if(process.argv[1]===fileURLToPath(import.meta.url))createServer(handleRequest).listen(port,'127.0.0.1',()=>console.log('AIR GRADE  http://127.0.0.1:'+port+'  '+dir))

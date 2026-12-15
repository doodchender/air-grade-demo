import {dailyDefaults,validateSettings,activityDefaults,validateActivity} from './public/operations.mjs'
import {validArray,echo} from './public/economy.mjs'
import {fairness} from './fair.mjs'
import {rarities,tiers} from './rarity.mjs'
import {dailyPrize,rates,weights,upgradeResult,addCoins} from './public/math.mjs'
import {flights} from './flights.mjs'
import { createServer } from 'node:http'
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { catalog, starter, prizes } from './seed.mjs'
import { quote } from './public/math.mjs'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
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
 run('UPDATE settings SET rate=94,cap=80,extras=?,rev=rev+1',JSON.stringify({extraDaily:dailyDefaults.extraDaily,extraChance:dailyDefaults.extraChance,cashback:2,chances:[10,25,50,75,80],multipliers:[1.5,2,3,5,10],rates,weights}))
}
// Migrate the original daily amount once. Preserve custom fixed bonuses.
const previous=one('SELECT daily,extras FROM settings')
if(JSON.parse(previous.extras).extraDaily===undefined){
 const original=previous.daily===250
 const bonus=original?dailyDefaults:{daily:previous.daily,extraDaily:0,extraChance:0}
 const {extraDaily,extraChance}=bonus
 run('UPDATE settings SET daily=?,extras=?,rev=rev+? WHERE id=1',bonus.daily,JSON.stringify({...JSON.parse(previous.extras),extraDaily,extraChance}),Number(original))
}
catalog.forEach(([name,price,tone],i)=>run('INSERT OR IGNORE INTO items(id,name,price,tone,enabled) VALUES (?,?,?,?,1)',i,name,price,tone))
db.exec('COMMIT')
const token=()=>randomBytes(24).toString('hex')
const rules=()=>{
 const {extras,...row}=one('SELECT * FROM settings')
 return {activity:activityDefaults,radar:93,...row,...JSON.parse(extras)}
}
const inventory=id=>all('SELECT inventory.id,item,price FROM inventory JOIN items ON items.id=item WHERE owner=? ORDER BY inventory.id',id)
const add=(id,item)=>run('INSERT INTO inventory(owner,item) VALUES (?,?)',id,item).lastInsertRowid
const log=(owner,kind,amount,details={})=>run('INSERT INTO events(owner,ts,kind,amount,details) VALUES (?,?,?,?,?)',owner,Date.now(),kind,amount,JSON.stringify(details))
const check=(ok,message='Проверьте введённые данные',status=400)=>{if(!ok) throw Object.assign(Error(message),{status})}
const integer=(n,min=0,max=1000000)=>Number.isSafeInteger(n)&&n>=min&&n<=max
function credit(id,delta,kind,details) {
  const row=one('SELECT balance FROM players WHERE id=?',id)
  const balance=row&&addCoins(row.balance,delta)
  check(row&&balance>=0&&balance<=100000000,'Проверьте баланс')
  run('UPDATE players SET balance=? WHERE id=?',balance,id)
  log(id,kind,delta,details)
}
const fair=fairness({db,run,one,check})
const flightService=flights({db,fair,rules,one,run,check,credit,integer,log})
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
  const state={starterValue:starter.reduce((v,i)=>v+one('SELECT price FROM items WHERE id=?',i).price,0),fair:fair.preview(id),tiers,player:one('SELECT id,name,balance,claimed FROM players WHERE id=?',id),flight:flightService.active(id),rules:config,items:knownRev===config.rev?undefined:all('SELECT * FROM items ORDER BY id').map(x=>({...x,grade:x.rarity||rarities[x.id].grade,source:x.rarity?'Администратор':rarities[x.id].source,game:catalog[x.id][3],file:catalog[x.id][4]})),inventory:inventory(id),events:history('WHERE owner=?',id),draws:draws(id,now),
    now}
  if(admin)state.admin={players:all('SELECT id,name,balance,(SELECT COUNT(*) FROM inventory WHERE owner=players.id) count FROM players ORDER BY id DESC'),events:history(''),codes:all('SELECT code,amount,enabled,(SELECT COUNT(*) FROM used WHERE used.code=codes.code) count FROM codes')}
  return state
}
function action(path,b,id,now,admin) {
  const s=rules()
  if(path.startsWith('/api/admin/')) check(admin,'Войдите в панель',403)
  if(['/api/daily','/api/radar','/api/takeoff','/api/buy','/api/upgrade','/api/sell','/api/admin/item','/api/admin/settings','/api/admin/activity'].includes(path))
    check(b.rev===s.rev,'Настройки или цены изменились. Проверьте новый расчёт.',409)
  switch(path){
    case '/api/takeoff':case '/api/advance':case '/api/land':
      return flightService.handle(id,path.slice(5),b)
    case '/api/state':break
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
      const result={version:2,stake,centers,radar:s.radar,proof,...echo(centers,proof.ticket,stake,s.radar)}
      credit(id,addCoins(result.payout,-stake),'radar',result)
      return result
    }
    case '/api/upgrade':{
      check(Array.isArray(b.ids)&&b.ids.length<=6&&integer(b.extra)&&integer(b.target))
      if(!b.ids.length){
        check(b.extra>0,'Выберите скин или укажите сумму')
        const latest=one('SELECT max(id) last FROM events WHERE owner=?',id).last||0
        check(b.last===latest,'Баланс изменился, проверьте сумму',409)
      }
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
      const result={...upgradeResult(proof,stake,target.price,s),extra:b.extra,rev:s.rev,item:b.target,sources:inv.map(x=>x.item)}
      const {win,cashback}=result
      credit(id,addCoins(cashback,-b.extra),win?'win':'loss',result)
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
      const promo=one('SELECT amount FROM codes WHERE code=? AND enabled=1',code)
      check(promo,'Промокод недействителен')
      check(run('INSERT OR IGNORE INTO used VALUES (?,?)',code,id).changes,'Промокод уже использован')
      credit(id,promo.amount,'code',{code})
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
       const extras={...validateSettings(b,check),activity:s.activity}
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
      credit(b.owner,b.delta,'balance')
      break
    case '/api/admin/grant':
      check(integer(b.owner,1)&&one('SELECT id FROM players WHERE id=?',b.owner)&&integer(b.item,0,catalog.length-1))
      add(b.owner,b.item)
      log(b.owner,'grant',0,{item:b.item})
      break
    case '/api/admin/code':
      check(typeof b.code==='string'&&/^[A-Z0-9_-]{3,24}$/.test(b.code)&&integer(b.amount,1)&&typeof b.enabled==='boolean')
      run('INSERT INTO codes VALUES (?,?,?) ON CONFLICT(code) DO UPDATE SET enabled=excluded.enabled,amount=excluded.amount',b.code,b.amount,+b.enabled)
      break
    default:check(false,'Не найдено',404)
  }
}

const sessions=new Map()
let failures=[]
const mime={html:'text/html; charset=utf-8',css:'text/css',mjs:'text/javascript',woff2:'font/woff2',png:'image/png',webp:'image/webp'}
export async function handleRequest(req,res){
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
  res.setHeader('Cache-Control','no-store')
  try {
    check(['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host),'Неверный адрес',403)
    const path=req.url.split('?')[0]
    if(!path.startsWith('/api/')){
      const file=['/','/radar','/upgrade','/airdrop','/admin','/rewards','/history','/account'].includes(path)?'/index.html':path
      check(/^\/(assets\/)?[a-z0-9-]+\.(mjs|css|html|png|webp|woff2)$/.test(file)&&existsSync('public'+file),'Нет файла',404)
      if(file.startsWith('/assets/'))res.setHeader('Cache-Control','private, max-age=86400')
      res.setHeader('Content-Type',mime[file.split('.').pop()])
      return res.end(readFileSync('public'+file))
    }
    res.setHeader('Content-Type','application/json; charset=utf-8')
    check(req.method==='POST'&&req.headers['content-type']==='application/json' && req.headers.origin==='http://'+req.headers.host,'Доступ запрещён',403)
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){raw+=part; check(raw.length<8192)}
    let b
    try {b=JSON.parse(raw)}catch{check(false)}
    check(b && typeof b==='object')
    const cookies=Object.fromEntries((req.headers.cookie||'').split('; ').map(x=>x.split('=')))
    const set=(name,value,age)=>res.appendHeader('Set-Cookie',name+'='+value+'; Path=/; SameSite=Strict; HttpOnly; Max-Age='+age)
    const now=Date.now()
    for(const [key,expiry] of sessions)if(expiry<=now)sessions.delete(key)
    let admin=sessions.has(cookies.airadmin)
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
        sessions.set(key,now+8*3600000);set('airadmin',key,28800)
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
    if(playerLogin){
      const owner=one('SELECT token FROM players WHERE id=1')
      if(owner){id=1;set('airplayer',owner.token,31536000)}
    }else if(path==='/api/player-logout'){
      sessions.delete(cookies.airadmin);set('airadmin','',0)
      admin=false;id=undefined;endpoint='/api/state'
    }
    if(!id){
      check(endpoint==='/api/state','Обновите страницу',409)
      const key=token()
      id=run("INSERT INTO players(token,name,balance,claimed) VALUES (?,'NorthFox',2500,0)",key).lastInsertRowid
      if(id>1)run("UPDATE players SET name=? WHERE id=?",'Игрок '+id,id)
      else run('UPDATE players SET balance=100000 WHERE id=1')
      for(const item of starter)add(id,item)
      set('airplayer',key,31536000)
    }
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

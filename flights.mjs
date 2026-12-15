import {randomUUID} from 'node:crypto'
import {cargo,rates,weights,failure,sum} from './public/math.mjs'

// The caller serializes all mutations with the same transaction as the wallet.
export function flights({db,fair,rules,one,run,check,credit,integer,log}){
 db.exec(`CREATE TABLE IF NOT EXISTS flights(
   owner INTEGER PRIMARY KEY, flight TEXT UNIQUE, stake INTEGER, step INTEGER,
   stop INTEGER, salt TEXT, commitment TEXT)`)
 if(!one("SELECT name FROM pragma_table_info('flights') WHERE name='round'"))db.exec('ALTER TABLE flights ADD COLUMN round TEXT')
 const decode=row=>row.round?JSON.parse(row.round):{rates,weights}
 function active(id){
  const row=one('SELECT * FROM flights WHERE owner=?',id)
  if(!row)return null
  const {flight,stake,step,commitment}=row
  const {rates,weights,proof,version=1}=decode(row)
  return {version,flight,stake,step,commitment,rates,weights,nonce:proof?.nonce,client:proof?.client}
 }
 function handle(id,op,b){
  const current=one('SELECT * FROM flights WHERE owner=?',id)
  if(op==='takeoff'){
   check(!current,'Сначала завершите текущий рейс',409)
   check(integer(b.stake,10,10000),'Введите от 10 до 10 000 монет')
   check((one('SELECT max(id) last FROM events WHERE owner=?',id).last||0)===b.last,'Баланс изменился',409)
   const {stake}=b,flight=randomUUID()
   const {rates,weights,rev}=rules()
   const proof=fair.draw(id,b,'flight',sum(weights)),{commitment}=proof
   const stop=failure(proof.ticket,weights)
   run('INSERT INTO flights VALUES (?,?,?,0,?,?,?,?)',id,flight,stake,stop,null,commitment,JSON.stringify({version:2,proof,rates,weights,rev}))
   credit(id,-stake,'takeoff',{flight,stake,commitment,rates,weights,nonce:proof.nonce,client:proof.client})
   return {step:0}
  }
  check(current && b.flight===current.flight && b.step===current.step,'Статус рейса уже изменился',409)
  const {flight,stake,stop,salt,commitment}=current
  const step=current.step+(op==='advance'?1:0)
  check(step>=1&&step<=7,'Сначала пройдите первый участок')
  const lost=step===stop
  if(op==='advance'&&!lost&&step<7){
   run('UPDATE flights SET step=? WHERE owner=?',step,id)
   return {step}
  }
  const round=decode(current)
  const payout=lost?0:cargo(stake,step,round.rates,round.version??1)
  const result={...round,flight,commitment,salt,stake,stop,step,payout,lost}
  run('DELETE FROM flights WHERE owner=?',id)
  credit(id,payout,lost?'crash':'delivery',result)
  return result
 }
 return {active,handle}
}

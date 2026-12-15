import {randomBytes,createHash,createHmac} from 'node:crypto'
import {message,sample} from './public/math.mjs'
export function fairness({db,run,one,check}){
 db.exec('CREATE TABLE IF NOT EXISTS seeds(owner INTEGER PRIMARY KEY,nonce INTEGER,secret TEXT)')
 function rotate(id,nonce){
  run('INSERT OR REPLACE INTO seeds VALUES(?,?,?)',id,nonce,randomBytes(32).toString('hex'))
 }
 function preview(id){
  if(!one('SELECT nonce FROM seeds WHERE owner=?',id))rotate(id,1)
  const {nonce,secret}=one('SELECT * FROM seeds WHERE owner=?',id)
  return {nonce,commitment:createHash('sha256').update(secret).digest('hex')}
 }
 function draw(id,b,mode,size){
  const {client}=b
  const {nonce,commitment}=preview(id)
  check(b.commitment===commitment&&b.nonce===nonce,'Раунд изменился. Проверьте условия и повторите.',409)
  check(typeof client==='string'&&/^[\p{L}\p{N}_.-]{1,64}$/u.test(client),'Используйте буквы, цифры, точку, дефис или подчёркивание')
  const {secret}=one('SELECT secret FROM seeds WHERE owner=?',id)
  let ticket=null
  for(let i=0;ticket===null;i++){
   const digest=createHmac('sha256',secret).update(message(mode,client,nonce,i)).digest()
   ticket=sample(digest,size)
  }
  rotate(id,nonce+1)
  return {nonce,commitment,client,secret,ticket,mode}
 }
 return {preview,draw}
}

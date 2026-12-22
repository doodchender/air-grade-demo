import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash,generateKeyPairSync,sign} from 'node:crypto'
import {createLogins,publicOrigin} from './auth.mjs'

const origin='http://127.0.0.1:4198'
assert.throws(()=>publicOrigin('http://example.org'))
assert.throws(()=>publicOrigin('https://example.org/path'))
assert.equal(publicOrigin('https://example.org/'),'https://example.org')
assert.deepEqual(createLogins({AIR_STEAM:'0'}).available,{steam:false,google:false,telegram:false})

const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'}
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
for(const provider of ['google','telegram']){
 const telegram=provider==='telegram'
 const iss=telegram?'https://oauth.telegram.org':'https://accounts.google.com'
 const id=telegram?'12345':'client'
 const prefix=provider.toUpperCase()
 let params,overrides,invalidSignature
 const service=createLogins({[prefix+'_CLIENT_ID']:id,[prefix+'_CLIENT_SECRET']:'fixture'},async(url,{body,headers})=>{
  if(!body)return Response.json({keys:[jwk]})
  assert.equal(url,telegram?iss+'/token':'https://oauth2.googleapis.com/token')
  assert.equal(body.get('redirect_uri'),origin+'/auth/'+provider+'/callback')
  assert.equal(body.get('code'),'valid')
  assert.equal(createHash('sha256').update(body.get('code_verifier')).digest('base64url'),params.get('code_challenge'))
  if(telegram)assert.equal(headers.Authorization,'Basic '+Buffer.from(id+':fixture').toString('base64'))
  else assert.equal(body.get('client_secret'),'fixture')
  const now=Math.floor(Date.now()/1000)
  const data=encode({alg:'RS256',kid:jwk.kid})+'.'+encode({iss,aud:id,sub:'subject',nonce:params.get('nonce'),iat:now,exp:now+60,...overrides})
  const signature=sign('RSA-SHA256',Buffer.from(data+(invalidSignature?'x':'')),privateKey)
  return Response.json({id_token:data+'.'+signature.toString('base64url')})
 })
 function begin(){
  params=new URL(service.start(provider,origin,12,'session','link')).searchParams
  assert.equal(params.get('scope'),'openid')
  assert.equal(params.get('code_challenge_method'),'S256')
  assert(!params.has('client_secret'))
  return new URLSearchParams({state:params.get('state'),code:'valid'})
 }
 const finish=(q,session='session')=>service.finish(provider,origin,session,q)
 const q=begin()
 await assert.rejects(finish(q,'other'))
 await assert.rejects(finish(new URLSearchParams({state:'invalid'})))
 assert.deepEqual(await finish(q),{provider,player:12,subject:'subject',intent:'link'})
 await assert.rejects(finish(q))
 for(overrides of [{nonce:'x'},{aud:'x'},{aud:[id,'other']},{exp:1},{iss:'https://other.invalid'},{sub:''}]){
  await assert.rejects(finish(begin()),/подтвердить/)
 }
 overrides={}
 invalidSignature=true
 await assert.rejects(finish(begin()),/подтвердить/)
}

const steam='https://steamcommunity.com/openid/login'
let verified=true,requests=0
let mockSubject='76561198000000000'
const original=globalThis.fetch
globalThis.fetch=async (url,{body,method})=>{
 assert.equal(url,steam)
 assert.equal(method,'POST')
 assert.equal(body.get('openid.mode'),'check_authentication')
 requests++
 return new Response('is_valid:'+verified+'\n')
}
process.env.PORT='4198'
process.env.AIR_TEST='1'
const {handleRequest}=await import('./server.mjs')
globalThis.fetch=original
const jar={}
async function visit(path,data,status=200){
 const headers=new Headers()
 const req={method:data?'POST':'GET',url:path,headers:{host:new URL(origin).host,origin,'content-type':'application/json',cookie:Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')},setEncoding(){},async *[Symbol.asyncIterator](){yield JSON.stringify(data)}}
 let output
 const res={statusCode:200,setHeader:(k,v)=>headers.set(k,v),appendHeader:(k,v)=>headers.append(k,v),end:v=>{output=v}}
 await handleRequest(req,res)
 assert.equal(res.statusCode,status,path.split('?')[0]+' '+String(output).slice(0,100))
 for(const cookie of headers.getSetCookie()){
  const [k,v]=cookie.split(';')[0].split('=')
  jar[k]=v
 }
 return status===303?headers.get('location'):JSON.parse(output)
}
const api=(name,data={},code)=>visit('/api/'+name,data,code)
const initial=(await api('state')).state
const activePlayer=initial.player.id
const item=initial.inventory[0]
const start={provider:'steam',player:activePlayer,intent:'login'}
async function callback(login=start){
 const {redirect}=await api('auth-start',login)
 const dest=new URL(redirect)
 assert.equal(dest.origin+dest.pathname,steam)
 const url=new URL(dest.searchParams.get('openid.return_to'))
 const claimed_id='https://steamcommunity.com/openid/id/'+mockSubject
 const fields={ns:'http://specs.openid.net/auth/2.0',mode:'id_res',op_endpoint:steam,return_to:url.href,claimed_id,identity:claimed_id,
 response_nonce:new Date().toISOString().slice(0,19)+'Zsuffix',assoc_handle:'h',sig:'fixture',signed:'op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle'}
 for(const [k,v] of Object.entries(fields))url.searchParams.set('openid.'+k,v)
 return url.pathname+url.search
}
assert.equal(initial.auth.signedIn,false)
await api('profile',{activePlayer,name:'Pilot',avatar:99999},400)
await api('profile',{activePlayer,name:'Pilot',avatar:10})
await api('pin',{activePlayer,id:item.id})
await api('auth-start',{...start,provider:'google'},400)
await api('auth-start',{...start,intent:'link'},409)
const cb=q=>visit(q,null,303)
assert.equal(await cb((await callback()).replace('openid.identity=','openid.identity=bad')),'/account?auth=failed')
assert.equal(requests,0)
verified=false
assert.equal(await cb(await callback()),'/account?auth=failed')
verified=true
const before=jar.airplayer
const url=await callback()
assert.equal(await cb(url),'/account?auth=linked')
assert.notEqual(before,jar.airplayer)
assert.equal(await cb(url),'/account?auth=failed')
const linked=(await api('state')).state
assert.deepEqual(linked.auth.linked,['steam'])
assert.equal(linked.player.name,'Pilot')
assert.equal(linked.player.pin,item.id)
assert.equal(linked.player.avatar,10)
assert.equal(linked.admin,undefined)
await api('auth-start',{...start,intent:'link'},409)
const guest=(await api('player-logout',{activePlayer})).state
assert.notEqual(guest.player.id,activePlayer)
assert(!guest.auth.signedIn)
await api('pin',{activePlayer:guest.player.id,id:item.id},409)
await api('profile',{activePlayer,name:'Stale',avatar:0},409)
assert.equal(await cb(await callback({...start,player:guest.player.id})),'/account?auth=login')
const restored=(await api('state')).state
assert.deepEqual(restored.player,linked.player)
assert.deepEqual(restored.inventory,initial.inventory)
const after=(await api('sell',{activePlayer,id:item.id,rev:restored.rules.rev})).state
assert.equal(after.player.pin,null)
assert.equal((await api('player-logout')).state.player.id,guest.player.id)
const northfox=(await api('player-login',{password:readFileSync('test-data-'+process.pid+'/northfox.txt','utf8').trim()})).state
assert.equal(northfox.player.id,1)
assert.equal(await cb(await callback({player:1,provider:'steam',intent:'link'})),'/account?auth=occupied')
assert.deepEqual((await api('state')).state.auth.linked,[])
await api('player-logout')
const invitee=(await api('state')).state
const invite={activePlayer:invitee.player.id,code:linked.referral.code}
await api('invite',invite,403)
mockSubject='76561198000000001'
assert.equal(await cb(await callback({...start,player:invite.activePlayer})),'/account?auth=linked')
const confirmed=await api('invite',invite)
assert.equal(confirmed.state.referral.joined,true)
await api('invite',invite,409)
const proof=await api('radar',{...confirmed.state.fair,client:'orbit-test',last:0,rev:confirmed.state.rules.rev,stake:100,centers:['orbit',3]})
assert(await (await import('./public/check.mjs')).verify(proof.result))
assert.equal(proof.state.live.rows[0].name,'Вы')
assert.equal(proof.state.live.rows[0].mode,'Орбита')
await api('player-logout')
const visitor=(await api('state')).state
const feed=await api('stream',{activePlayer:visitor.player.id})
assert.equal(feed.live.rows[0].name,'Игрок')
assert(!JSON.stringify(feed).includes(proof.result.proof.secret))
console.log('OK: Google / Telegram OIDC, Steam OpenID fixtures, sessions, profile and inventory ownership')

// Load the real server client and follow the sign-in buttons through the API.
const nodes={},listeners={}
const element=id=>nodes[id]??={innerHTML:'',insertAdjacentHTML(){},showModal(){this.open=true},close(){this.open=false}}
globalThis.document={body:element('body'),querySelector:element,querySelectorAll:()=>[],addEventListener:(k,fn)=>listeners[k]=fn}
globalThis.window={addEventListener(){}}
globalThis.localStorage={}
let destination
globalThis.location={pathname:'/account',search:'',assign:url=>{destination=url}}
const timer=globalThis.setInterval
globalThis.setInterval=()=>{}
globalThis.fetch=async(path,options)=>Response.json(await visit(path,JSON.parse(options.body)))
try{
 await import('./public/app.mjs')
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(nodes.main.innerHTML,/data-a="connect-steam" >/)
 assert.match(nodes.main.innerHTML,/data-a="connect-telegram" disabled/)
 assert.match(nodes.main.innerHTML,/data-a="connect-google" disabled/)
 const click=a=>listeners.click({target:{closest:()=>({dataset:{a}})}})
 click('editplayer')
 assert.match(nodes.dialog.innerHTML,/data-form="profile"/)
 click('connect-steam')
 assert.match(nodes.dialog.innerHTML,/Войти через Steam/)
 click('authorize-steam')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(new URL(destination).origin,'https://steamcommunity.com')
 console.log('OK: server client profile, edit form and Steam redirect via API')
}finally{
 globalThis.fetch=original
 globalThis.setInterval=timer
}

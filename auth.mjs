import {randomBytes,createHash,createPublicKey,verify} from 'node:crypto'

const steam='https://steamcommunity.com/openid/login'
const ns='http://specs.openid.net/auth/2.0'
const oidc={
 google:{issuer:'https://accounts.google.com',authorize:'https://accounts.google.com/o/oauth2/v2/auth',token:'https://oauth2.googleapis.com/token',keys:'https://www.googleapis.com/oauth2/v3/certs'},
 telegram:{issuer:'https://oauth.telegram.org',authorize:'https://oauth.telegram.org/auth',token:'https://oauth.telegram.org/token',keys:'https://oauth.telegram.org/.well-known/jwks.json'}
}
const random=()=>randomBytes(32).toString('base64url')
function ensure(ok){if(!ok)throw Error('Не удалось подтвердить вход')}
const json64=s=>JSON.parse(Buffer.from(s,'base64url').toString('utf8'))
const unique=(params,key)=>{
 const values=params.getAll(key)
 ensure(values.length===1&&values[0])
 return values[0]
}
export function publicOrigin(value){
 if(!value)return null
 const url=new URL(value)
 if(url.protocol!=='https:'||url.origin!==value.replace(/\/$/,''))throw Error('AIR_PUBLIC_ORIGIN должен содержать только HTTPS-адрес сайта')
 return url.origin
}
export function createLogins(env=process.env,request=fetch){
 const pending=new Map(),cache=new Map()
 const available={steam:env.AIR_STEAM!=='0'}
 const configs={}
 for(const [name,provider] of Object.entries(oidc)){
  const id=env[name.toUpperCase()+'_CLIENT_ID'],secret=env[name.toUpperCase()+'_CLIENT_SECRET']
  available[name]=!!(id&&secret)
  if(available[name])configs[name]={...provider,id,secret}
 }
 const call=async(url,options={})=>{
  const res=await request(url,{...options,signal:AbortSignal.timeout(10000),redirect:'error'})
  ensure(res.ok)
  return res
 }
 function start(name,origin,player,session,intent){
  const now=Date.now()
  for(const [key,f] of pending)if(f.until<now||f.session===session)pending.delete(key)
  ensure(pending.size<500&&Object.hasOwn(available,name)&&available[name])
  const state=random(),nonce=random(),verifier=random()
  const redirect=origin+'/auth/'+name+'/callback'
  const f={name,origin,player,session,intent,state,nonce,verifier,redirect,until:now+5*60000}
  let url
  if(name==='steam'){
   const select=ns+'/identifier_select'
   f.returnTo=redirect+'?state='+state
   url=new URL(steam)
   url.search=new URLSearchParams({'openid.ns':ns,'openid.mode':'checkid_setup','openid.return_to':f.returnTo,'openid.realm':origin+'/','openid.identity':select,'openid.claimed_id':select})
  }else{
   const provider=configs[name]
   url=new URL(provider.authorize)
   url.search=new URLSearchParams({response_type:'code',client_id:provider.id,redirect_uri:redirect,scope:'openid',state,nonce,
    code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
  }
  pending.set(state,f)
  return url.href
 }
 async function steamSubject(f,params){
  const field=k=>unique(params,'openid.'+k)
  ensure(field('mode')==='id_res'&&field('ns')===ns&&field('op_endpoint')===steam&&field('return_to')===f.returnTo)
  const signed=field('signed').split(',')
  for(const key of ['op_endpoint','claimed_id','identity','return_to','response_nonce','assoc_handle'])ensure(signed.includes(key)&&field(key))
  const id=field('claimed_id'),match=/^https?:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/.exec(id)
  ensure(match&&id===field('identity')&&field('sig'))
  const nonce=field('response_nonce')
  ensure(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/.test(nonce)&&Math.abs(Date.parse(nonce.slice(0,20))-Date.now())<300000)
  const body=new URLSearchParams()
  for(const key of params.keys())if(key.startsWith('openid.'))body.set(key,unique(params,key))
  body.set('openid.mode','check_authentication')
  const result=await (await call(steam,{method:'POST',body})).text()
  ensure(result.split(/\r?\n/).includes('is_valid:true'))
  return match[1]
 }
 async function getKey(provider,kid){
  let entry=cache.get(provider.keys)
  const matches=k=>k.kid===kid&&k.kty==='RSA'&&(!k.use||k.use==='sig')&&(!k.alg||k.alg==='RS256')
  if(!entry||entry.until<=Date.now()||!entry.keys.some(matches)){
   const res=await call(provider.keys)
   const {keys}=await res.json()
   ensure(Array.isArray(keys))
   const age=Number(/max-age=(\d+)/.exec(res.headers.get('cache-control')||'')?.[1]??300)
   entry={keys,until:Date.now()+1000*Math.min(age,3600)}
   cache.set(provider.keys,entry)
  }
  const key=entry.keys.find(matches)
  ensure(key)
  return createPublicKey({key,format:'jwk'})
 }
 async function oidcSubject(f,params){
  const p=configs[f.name],headers={}
  const body=new URLSearchParams({grant_type:'authorization_code',code:unique(params,'code'),redirect_uri:f.redirect,client_id:p.id,code_verifier:f.verifier})
  if(f.name==='telegram')headers.Authorization='Basic '+Buffer.from(p.id+':'+p.secret).toString('base64')
  else body.set('client_secret',p.secret)
  const reply=await (await call(p.token,{method:'POST',headers,body})).json()
  const parts=reply.id_token.split('.')
  ensure(parts.length===3)
  const [header,data,sig]=parts,meta=json64(header)
  ensure(meta.alg==='RS256'&&typeof meta.kid==='string'&&meta.kid&&!meta.crit)
  const key=await getKey(p,meta.kid)
  ensure(verify('RSA-SHA256',Buffer.from(header+'.'+data),key,Buffer.from(sig,'base64url')))
  const claims=json64(data),now=Date.now()/1000
  ensure(claims.iss===p.issuer||(f.name==='google'&&claims.iss==='accounts.google.com'))
  const aud=Array.isArray(claims.aud)?claims.aud:[claims.aud]
  ensure(aud.includes(p.id)&&(aud.length===1||claims.azp===p.id)&&(claims.azp===undefined||claims.azp===p.id))
  ensure(Number.isFinite(claims.exp)&&claims.exp>now&&Number.isFinite(claims.iat)&&claims.iat<=now+60&&claims.iat>=now-600)
  ensure(claims.nbf===undefined||Number.isFinite(claims.nbf)&&claims.nbf<=now+60)
  ensure(claims.nonce===f.nonce&&typeof claims.sub==='string'&&claims.sub.length>0&&claims.sub.length<=255)
  return claims.sub
 }
 async function finish(name,origin,session,params){
  const state=unique(params,'state'),f=pending.get(state)
  ensure(f&&f.session===session&&f.name===name&&f.origin===origin&&f.until>Date.now())
  pending.delete(state)
  ensure(!params.has('error'))
  const subject=name==='steam'?await steamSubject(f,params):await oidcSubject(f,params)
  ensure(f.until>Date.now())
  return {provider:name,subject,player:f.player,intent:f.intent}
 }
 return {available,start,finish}
}

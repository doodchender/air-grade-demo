import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {catalog,starter} from './seed.mjs'
import {rarities} from './rarity.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=f=>readFileSync(f,'utf8').replaceAll('\r','')
const items=catalog.map(([name,price,tone,game,file],id)=>({name,price,tone,game,file,id,enabled:1,...rarities[id]}))
const files=['public/math','public/community','public/partners','public/referrals','public/economy','public/recovery','public/portfolio','public/forecast','public/statement','public/operations','public/growth','public/growth-sample','public/growth-ui','public/profile','public/sky','public/metal','public/check','public/radar','portable']
const flatten=src=>src.replace(/^import .*$/gm,'').replace(/^export /gm,'')
const modules=files.map(f=>flatten(read(f+'.mjs'))).join('\n')
const app=flatten(read('public/app.mjs'))
 .replace(/const route=.*\n/,"const route=()=>location.hash.slice(1)||'/radar'\n")
 .replace(/async function request[^]*?(?=function adopt)/,'async function request(path="state",data={}){return local(path,{last:S?.events[0]?.id||0,rev:S?.rules.rev,...data})}\n')
 .replaceAll("href=\"/","href=\"#/").replace('href="${url}"','href="#${url}"')
 .replace("else if(route()==='/admin')admin()","else if(route()==='/admin')demoAdmin()")
 .replace(/<a class="link" href="#\/account".*?<\/a>/g,'')
 .replaceAll('Админ-панель','Демо-админка').replace('Профиль и админка','Профиль и админка')
 .replace('Пополнить баланс также можно через админ-панель.','Прогресс сохраняется в этом браузере.')
 .replace(/ <form data-form="code".*?<\/form>/,'')
 .replace(/function rewards\(\)[^]*?(?=async function send)/,`function rewards(){
  $('main').innerHTML='<section class="page"><h1>Награды</h1>'+inviteLink()+bonuses()+'<div class="box"><h2>Демопрофиль</h2><p>Все три режима работают на этом устройстве. После сброса снова будет 100 000 монет и 12 предметов. Текущий прогресс в демо будет удалён.</p>'+btn('resetdemo','Сбросить демопрофиль')+'</div></section>'
 }
 `)
 .replace("  case 'rules':",`  case 'resetdemo':modal('Начать заново?',btn('confirmreset','Сбросить баланс и историю','primary')+btn('close','Отмена'));break
  case 'confirmreset':local('reset').then(()=>location.reload()).catch(e=>toast(e.message));break
  case 'rules':`)
 .replaceAll("air-proof-","portable-proof-").replaceAll("air-client","portable-client")
 .replaceAll('localStorage','storage')
 .replace("src=\"/assets/${item(id).file}\"",'src="${asset(item(id).file)}"')
 .replace('src="/assets/air.png"','src="${asset("air.png")}"')
 .replaceAll('Секрет сервера','Секрет симулятора').replaceAll('сервер фиксирует','симулятор фиксирует')
 .replaceAll('после результата сервера','после расчёта')
 .replace('AIR GRADE · Демо · Без вывода предметов','NorthFox · Автономное демо · Без вывода')
 .replace("document.addEventListener('click',e=>{\n const action=",`document.addEventListener('click',e=>{
 if(busy&&e.target.closest('a')){e.preventDefault();return}
 const action=`)
 .replace("init()\n\nconst routeSteps",`window.addEventListener('hashchange',()=>{dialog.close();if(S&&!busy)render();scrollTo(0,0)})
init()

const routeSteps`)
const header=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0e1721"><title>AIR GRADE · NorthFox</title>`
const body='</head><body><header></header><main></main><dialog></dialog><div class="toast" role="status"></div>'
const css=['style','hangar','grade','mobile','flightdeck','community']
const script=`'use strict';
${modules}
const storage=(()=>{try{localStorage.setItem('portable-probe','1');localStorage.removeItem('portable-probe');return localStorage}catch{const data={};return {getItem:k=>data[k],setItem:(k,v)=>data[k]=v,removeItem:k=>delete data[k]}}})()
const local=demoStore(storage,${JSON.stringify(items)},${JSON.stringify(starter)})
${app}`
const serverScript="const asset=file=>new URL('./assets/'+file,document.querySelector('script[type=module]').src).href;\n"+script
new Function(serverScript)
writeFileSync('public/mobile-app.mjs',serverScript)
writeFileSync('public/mobile.html',header+css.map(f=>'<link rel="stylesheet" href="./'+f+'.css">').join('')+body+'<script type="module" src="./mobile-app.mjs"></script></body></html>')
function dataURL(file){
 const type=file.endsWith('.png')?'image/png':file.endsWith('.woff2')?'font/woff2':'image/webp'
 return 'data:'+type+';base64,'+readFileSync('public/assets/'+file).toString('base64')
}
const icons=Object.fromEntries(['air.png',...items.map(x=>x.file)].map(f=>[f,dataURL(f)]))
const sheet=css.map(f=>read('public/'+f+'.css')).join('\n').replace(/url\(\.\/assets\/([\w.-]+)\)/g,(_,name)=>'url('+dataURL(name)+')')
const client="const images="+JSON.stringify(icons)+";const asset=file=>images[file];\n"+script
mkdirSync('dist',{recursive:true})
writeFileSync('dist/AIR-GRADE.html',header+'<style>'+sheet+'</style>'+body+'<script type="module">'+client.replaceAll('</script','<\\/script')+'</script></body></html>')
console.log('Portable build:',items.length,'items')

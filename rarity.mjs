import grades from './grades.json' with {type:'json'}
import {catalog} from './seed.mjs'
export const tiers=['Common','Uncommon','Rare','Epic','Mythical','Legendary','Immortal','Arcana','Premium']
// Never infer a game's own tier from price. Unmatched listings use a separate house rank.
export const rarities=catalog.map(([name,price,,game])=>{
 if(grades[name])return {grade:grades[name],source:game==='Dota 2'?'Dota 2 · items_game':'Unturned · EconInfo'}
 if(game==='Unturned'&&/^(Radioactive|Burning|Meta|Firefly|Cosmic|Sky Lantern|Decked Out) /.test(name))
  return {grade:'Mythical',source:'По названию эффекта Unturned'}
 const cuts=game==='Telegram'?[500,1500,3500,6500]:[100,300,1000,3000]
 const rank=cuts.filter(n=>price>=n).length
 return {grade:['Common','Uncommon','Rare','Epic','Legendary'][rank],source:'Ранг AIR по исходной цене'}
})

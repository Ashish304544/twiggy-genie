import fs from 'node:fs';import path from 'node:path';import {parse} from 'csv-parse/sync';import {readDB,writeDB} from './store.js';import {DB,Dish,Restaurant} from './types.js';
if(readDB().restaurants.length>0 && process.env.FORCE_SEED!=='true'){
 console.log('Database already seeded; skipping to preserve users and orders. Set FORCE_SEED=true to replace it.');
 process.exit(0);
}
const root=process.argv[2]||'./dataset';
const files=(dir:string)=>fs.existsSync(dir)?fs.readdirSync(dir,{recursive:true}).filter(x=>typeof x==='string').map(x=>path.join(dir,x as string)):[];
const find=(terms:string[])=>files(root).find(f=>terms.every(t=>path.basename(f).toLowerCase().includes(t)));
function load(f?:string):any[]{if(!f)return[];const s=fs.readFileSync(f,'utf8');if(f.endsWith('.csv'))return parse(s,{columns:true,skip_empty_lines:true,relax_quotes:true});const j=JSON.parse(s);return Array.isArray(j)?j:(j.restaurants||j.dishes||j.data||[]);}
const val=(o:any,...keys:string[])=>{for(const k of keys){const x=o?.[k]??o?.[k.toLowerCase()];if(x!==undefined&&x!=='')return x;}return undefined};
const bool=(x:any)=>typeof x==='boolean'?x:/^(true|1|yes|veg)$/i.test(String(x??''));
const arr=(x:any)=>Array.isArray(x)?x.map(String):String(x||'').split(/[;,|]/).map(s=>s.trim()).filter(Boolean);
const restRaw=load(find(['restaurant','json'])||find(['restaurant','csv']));
const dishRaw=load(find(['dish','json'])||find(['dish','csv']));
const restaurants:Restaurant[]=restRaw.map((r:any,i)=>({id:String(val(r,'id','restaurant_id')??`rest_${i+1}`),name:String(val(r,'name','restaurant_name')??`Restaurant ${i+1}`),city:String(val(r,'city')??'Bengaluru'),cuisines:arr(val(r,'cuisines','cuisine')),rating:Number(val(r,'rating')??4),isOpen:val(r,'isOpen','is_open','open')===undefined?true:bool(val(r,'isOpen','is_open','open')),description:String(val(r,'description')??'').slice(0,500),latitude:Number(val(r,'latitude','lat'))||undefined,longitude:Number(val(r,'longitude','lng','lon'))||undefined,deliveryFee:Number(val(r,'deliveryFee','delivery_fee'))||25}));
const dishes:Dish[]=dishRaw.map((d:any,i)=>({id:String(val(d,'id','dish_id')??`dish_${i+1}`),restaurantId:String(val(d,'restaurantId','restaurant_id')??restaurants[0]?.id??'unknown'),name:String(val(d,'name','dish_name')??`Dish ${i+1}`),description:String(val(d,'description')??'').slice(0,300),cuisine:String(val(d,'cuisine')??''),diet:String(val(d,'veg_type','diet','food_type')??''),isVeg:String(val(d,'veg_type','diet','food_type')??'').toLowerCase()==='veg' || bool(val(d,'isVeg','is_veg')),jainFriendly:bool(val(d,'jainFriendly','jain_friendly','jain')),spiceLevel:Number(val(d,'spiceLevel','spice_level')??0),allergens:arr(val(d,'allergens','allergen')),price:Number(val(d,'price','price_inr')??0),prepTime:Number(val(d,'prepTime','prep_time','preparation_time')??20),rating:Number(val(d,'rating')??4)}));
if(!restaurants.length||!dishes.length){console.error('Dataset not found or not recognized. Unzip the provided archive into ./dataset and retry. Found',restRaw.length,'restaurants and',dishRaw.length,'dishes.');process.exit(1);}
const db:DB={users:[],restaurants,dishes,carts:[],orders:[],confirmations:[]};writeDB(db);console.log(`Seeded ${restaurants.length} restaurants and ${dishes.length} dishes.`);

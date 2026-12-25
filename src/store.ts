import fs from 'node:fs'; import path from 'node:path'; import {DB} from './types.js';
const file=process.env.DATABASE_FILE||'./data/twiggy.json';
const empty:DB={users:[],restaurants:[],dishes:[],carts:[],orders:[],confirmations:[]};
export function readDB():DB { try { return JSON.parse(fs.readFileSync(file,'utf8')) as DB; } catch { return structuredClone(empty); } }
export function writeDB(db:DB){ fs.mkdirSync(path.dirname(file),{recursive:true}); const tmp=file+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(db,null,2)); fs.renameSync(tmp,file); }
export function mutate<T>(fn:(db:DB)=>T):T { const db=readDB(); const result=fn(db); writeDB(db); return result; }

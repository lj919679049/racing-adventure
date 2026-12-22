import {readFileSync} from "node:fs"
import {DatabaseSync} from "node:sqlite"

// Local-only adapter. Production runs the same room queries directly on D1.
export const database=new DatabaseSync(":memory:");
database.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
export const db={
 prepare(sql){
   const q=database.prepare(sql)
   return {bind(...args){
     const all=()=>({results:q.all(...args)})
     return {run:()=>q.run(...args),all,first:()=>all().results[0]}
   }}
 },
 batch(queries){
   try{database.exec("BEGIN");const all=queries.map(q=>q.all());database.exec("COMMIT");return all}
   catch(e){database.exec("ROLLBACK");throw e}
 }
}

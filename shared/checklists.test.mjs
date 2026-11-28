import test from "node:test";
import assert from "node:assert/strict";
import {suggestChecklist,applyChecklistOperation,checklistText,checklistCopyPayload} from "./checklists.mjs";
test("recognizes marked and unmarked multiline lists without automatically converting messages",()=>{
 assert.deepEqual(suggestChecklist("Compras:\n- Arroz\n- Leite"),{title:"Compras",items:["Arroz","Leite"]});
 assert.deepEqual(suggestChecklist("1. Rice\n2. Milk"),{title:"",items:["Rice","Milk"]});
 assert.deepEqual(suggestChecklist("Arroz\nLeite\nCafé"),{title:"",items:["Arroz","Leite","Café"]});
 assert.deepEqual(suggestChecklist("Olá!\nTudo bem?\nAté amanhã."),{title:"",items:["Olá!","Tudo bem?","Até amanhã."]});
 assert.deepEqual(suggestChecklist("Arroz\n\nFeijão"),{title:"",items:["Arroz","Feijão"]});
 assert.deepEqual(suggestChecklist("Tarefas:\nComprar leite\nBuscar Pedro."),{title:"Tarefas",items:["Comprar leite","Buscar Pedro."]});
 assert.deepEqual(suggestChecklist("- Arroz\r\nComprar todos os ingredientes necessários para preparar o jantar de amanhã"),{title:"",items:["Arroz","Comprar todos os ingredientes necessários para preparar o jantar de amanhã"]});
 assert.equal(suggestChecklist("Arroz\n\n"),null);
 assert.equal(suggestChecklist("Compras:\nArroz"),null);
 assert.equal(suggestChecklist("Arroz\n"+ "x".repeat(201)),null);
 assert.equal(suggestChecklist("One ordinary message"),null);
 assert.deepEqual(suggestChecklist("https://example.com\nRice\nMilk"),{title:"",items:["https://example.com","Rice","Milk"]});
 assert.equal(suggestChecklist(Array(51).fill("- Item").join("\n")),null);
});
test("item operations are explicit and idempotent; independent edits are preserved",()=>{
 const base={title:"List",version:1,items:[{id:"a",text:"Rice",done:false},{id:"b",text:"Milk",done:false}]};
 const checked=applyChecklistOperation(base,{kind:"toggle",id:"a",done:true});
 assert.equal(checked.version,2);
 assert.equal(applyChecklistOperation(checked,{kind:"toggle",id:"a",done:true}),checked);
 const edited=applyChecklistOperation(checked,{kind:"edit",id:"b",text:"Coffee"});
 assert.equal(edited.items[0].done,true);
 assert.equal(edited.items[1].text,"Coffee");
 const added=applyChecklistOperation(edited,{kind:"add",id:"c",text:"Eggs"});
 assert.equal(applyChecklistOperation(added,{kind:"add",id:"c",text:"Eggs"}),added);
 assert.equal(applyChecklistOperation(added,{kind:"remove",id:"b"}).items.length,2);
 assert.equal(applyChecklistOperation(added,{kind:"rename",title:"Groceries"}).title,"Groceries");
 assert.equal(base.items[0].done,false);
 assert.throws(()=>applyChecklistOperation(base,{kind:"edit",id:"missing",text:"No"}),/NOT_FOUND/);
 assert.throws(()=>applyChecklistOperation({...base,items:Array.from({length:50},(_,i)=>({id:String(i),text:"x",done:false}))},{kind:"add",id:"new",text:"x"}),/INVALID_INPUT/);
});

test("export and copy preserve title, order and completion, including empty lists",()=>{
 const list={title:"Compras",version:4,items:[{id:"a",text:"Café",done:true},{id:"b",text:"Leite",done:false}]};
 assert.equal(checklistText(list),"Compras\n[x] Café\n[ ] Leite");
 assert.deepEqual(checklistCopyPayload(list,"copy"),{id:"copy",title:"Compras",items:["Café","Leite"],completed:[0]});
 assert.deepEqual(checklistCopyPayload({...list,items:[]},"empty"),{id:"empty",title:"Compras",items:[],completed:[]});
});

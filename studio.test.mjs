import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import {table} from './src/core.mjs';
import {stack,compare,stepTool,splitPlan,textOutput,workbookBytes} from './src/tools.mjs';
import {pdfRows} from './src/pdf.mjs';
import {readSheets} from './src/io.mjs';
test('read two XLSX workbooks and detect a time change on the same date',async()=>{
 const load=async hour=>{
   const wb=new ExcelJS.Workbook();
   const ws=wb.addWorksheet('Orders');
   ws.addRows([['ID','Time'],[7,new Date(Date.UTC(2026,10,1,hour,15))]]);
   ws.getCell('A2').numFmt='0000';
   const [s]=await readSheets({name:hour+'.xlsx',arrayBuffer:()=>wb.xlsx.writeBuffer()},ExcelJS,Papa,(a,b)=>b,true);
   return s;
 };
 const old=await load(9),next=await load(11);
 const diff=compare(old,next,{byKey:true,keyA:'ID',keyB:'ID'});
 assert.deepEqual(diff.rows,[['Changed','0007','Time','2026-11-01 09:15:00','2026-11-01 11:15:00',2,2]]);
});
const make=(name,data)=>({name,idx:0,sheets:[{...table(data),name:'Sheet1'}]});
const a=make('a.xlsx',[['No','Product','Price'],['001',' A ',20],['002','B',10]]);
const b=make('b.csv',[['Price','No','Product','Site'],[20,'001','A','China'],[9,'003','C','China']]);
const joined=stack([a,b]);
const step=(kind,properties={},data=joined)=>stepTool(data,{kind,...properties});
test('compare changed cells and column changes with dissimilar key names',()=>{
 const other=table([['Number','Price','Site'],['001',18,'China'],['002',10,'UK']]);
 const diff=compare(a.sheets[0],other,{byKey:true,keyA:'No',keyB:'Number'});
 assert.deepEqual(diff.counts,[1,0,0,1,1,0,0]);
 assert.deepEqual(diff.rows.at(-1),['Changed','001','Price',20,18,2,2]);
});
test('compare added, missing, duplicate and empty keys',()=>{
 const other=table([['No','Product','Price'],['001','A',20],['001','A',20],['003','C',10],['','D',2]]);
 const diff=compare(a.sheets[0],other,{byKey:true,keyA:'No',keyB:'No'});
 assert.deepEqual(diff.counts,[0,1,1,0,0,3,1]);
});
test('row number alignment after an empty line',()=>{
 const other=table([['No','Product','Price'],[],['001','A',20],['002','B',10]]);
 assert.deepEqual(compare(a.sheets[0],other,{}).counts.slice(0,3),[3,1,1]);
});
test('merge union, intersection, strict, source and column order',()=>{
 assert.deepEqual(joined.rows[2],['001','A',20,'China']);
 assert.equal(joined.rows[0].at(-1),null);
 assert.equal(stack([a,b],'shared').headers.length,3);
 assert.throws(()=>stack([a,b],'strict'));
 assert.deepEqual(stack([a,b],'union',true).rows[0].slice(-3),['a.xlsx','Sheet1',2]);
});
test('dedup keeps last, trims targeted columns and preserves input',()=>{
 const cleaned=step('trim',{cols:['Product'],trim:true,width:true,spaces:true,mode:'lower'});
 assert.equal(cleaned.rows[0][1],'a');
 assert.equal(joined.rows[0][1],' A ');
 assert.deepEqual(step('dedup',{cols:['No'],mode:'last'},cleaned).rows.map(r=>r[0]),['002','001','003']);
});
test('fill, drop, numeric filter and sort',()=>{
 assert.equal(step('drop',{cols:['Site'],mode:'all'}).rows.length,2);
 assert.equal(step('replace',{col:'Site',find:'',value:'N/A'}).rows[0][3],'N/A');
 assert.equal(step('filter',{col:'Price',mode:'gt',value:'10'}).rows.length,2);
 assert.equal(step('sort',{col:'Price',mode:'asc'}).rows[0][2],9);
});
test('project, rename, compute, invalid and missing schema',()=>{
 const cols=step('select',{cols:['Price','No']});
 const renamed=step('rename',{col:'Price',out:'Unit'},cols);
 assert.deepEqual(renamed.headers,['Unit','No']);
 const cfg={col:'Unit',out:'Value',constant:true,mode:'/',value:'0'};
 assert.equal(step('calc',cfg,renamed).invalid,4);
 assert.equal(step('calc',{...cfg,value:'2'},renamed).rows[0][2],10);
 assert.throws(()=>step('calc',cfg));
});
test('split validates sizes, avoids filename collisions and retains rows',()=>{
 assert.deepEqual(splitPlan(joined,'size','',3).map(p=>p.rows.length),[3,1]);
 assert.throws(()=>splitPlan(joined,'size','',0));
 const parts=splitPlan({headers:['Name'],rows:[['/'],['\\'],[''],['..']]},'column','Name',0);
 assert.equal(new Set(parts.map(x=>x.name)).size,4);
 assert.ok(parts.every(p=>!/[\\/]/.test(p.name)));
});
test('JSON preserves leading zero and special property values',()=>{
 const d={headers:['__proto__','key'],rows:[['x','001']]};
 const rec=JSON.parse(textOutput(d,{format:'json'},Papa))[0];
 assert.equal(rec.key,'001');assert.equal(rec.__proto__,'x');
});
test('CSV escapes formulas, keeps negative numeric cells',()=>{
 const d={headers:['Code','Amount'],rows:[['=1+1',-42],['  @bad',20]]};
 const csv=textOutput(d,{format:'csv'},Papa);
 assert.ok(csv.includes("'=1+1,-42")&&csv.includes("'  @bad,20"));
});
test('SQL quotes identifiers, Unicode and apostrophes, MySQL backslashes',()=>{
 const sql=(dialect,v)=>textOutput({headers:['a]','note'],rows:[[v,null]]},{table:'Stock',format:'sql',dialect},Papa);
 assert.equal(sql('mssql',"O'Neil"),"INSERT INTO [Stock] ([a]]], [note]) VALUES (N'O''Neil', NULL);");
 assert.match(sql('mysql','\\test'),/CONVERT\(0x/);
 assert.match(sql('sqlite','001'),/'001'/);
});
test('xlsx round-trip does not execute imported formulas',async()=>{
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(await workbookBytes({headers:['text'],rows:[['=NOW()']]},ExcelJS));
 assert.equal(wb.worksheets[0].getCell('A2').value,'=NOW()');
});
test('two-page text extraction, repeated headers, page and empty middle cell',()=>{
 const page=n=>({n,width:600,height:900,items:[['Order','Qty','Amount'],['001','','40']].flatMap((line,i)=>line.map((text,j)=>({text,x:40+170*j,w:35,y:60+i*20})).filter(k=>k.text))});
 const cfg={from:1,to:2,top:0,bottom:0,dy:3,gap:10,header:true,page:true,cuts:''};
 const res=pdfRows([page(1),page(2)],cfg);
 assert.deepEqual(res.rows,[['001','','40',1],['001','','40',2]]);
 assert.throws(()=>pdfRows([page(1),page(2)],{...cfg,cuts:'60,20'}));
});

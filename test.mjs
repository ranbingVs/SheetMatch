import test from 'node:test';
import assert from 'node:assert/strict';
import {cents,money,table,guess,reconcile,sampleOrders,samplePayments} from './src/core.mjs';
import {readSheets,report} from './src/io.mjs';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
const t=(zh,en)=>en;
function run(a,b,tol=0,fold=false,multi=false) {
  const sides=[a,b].map(rows=>table([['ID','Amount','Store'],...rows]));
  return reconcile(sides,sides.map(()=>({keys:multi?[0,2]:[0],amount:1})),tol,fold);
}
test('signed integer cents, zero, separators and invalid precision',()=>{
  assert.deepEqual(['$1,250.03','(6.20)','-2.1','0',' 3 ',0.1+0.2].map(cents),[125003,-620,-210,0,300,30]);
  for(const v of [undefined,'',NaN,'1,25','10.003','1e3','€','12.3.4',true,Infinity,'9007199254740999'])assert.equal(cents(v),null);
  assert.equal(money(-1),'−0.01');
});
test('demo totals and tolerance',()=>{
  const s=[sampleOrders,samplePayments].map(table),m=s.map((x,i)=>guess(x.headers,i));
  const r=reconcile(s,m,0,false);
  assert.deepEqual(r.counts,{match:12,diff:3,left:2,right:2,dup:1,invalid:0});
  assert.equal(r.rows[1].delta,-3000);
  assert.equal(reconcile(s,m,1,false).counts.match,13);
});
test('leading zeros, whitespace and case sensitivity',()=>{
  const a=[[' 001',0],['Yo',0]],b=[['1',0],['yo',0]];
  assert.equal(run(a,b).counts.match,0);
  assert.equal(run(a,b,0,true).counts.match,1);
});
test('composite keys do not collide, second field separates stores',()=>{
  const a=[['a / b',1,'c'],['a',1,'b / c'],['a',1,'x']];
  assert.equal(run(a,a,0,false,true).counts.match,3);
  assert.equal(run(a,a).counts.dup,1);
});
test('duplicates never summed and blank keys never paired',()=>{
  const r=run([['a',10],['',5],['b',null]],[['a',6],['a',4],['',5],['b',0]]);
  assert.equal(r.rows[0].delta,null);
  assert.equal(r.rows[0].sides[1].length,2);
  assert.equal(r.counts.invalid,3);
});
const file=(name,b)=>({name,size:b.byteLength,arrayBuffer:async()=>b});
test('CSV carries literal keys, commas, BOM, quoted multiline and row numbers',async()=>{
  const b=new TextEncoder().encode('\ufeffID,Amount,Note\r\n001,"1,250.00","x\ny"\r\n\r\n002,2,a');
  const [s]=await readSheets(file('a.csv',b),ExcelJS,Papa,t);
  assert.deepEqual(s.rows[0].cells,['001','1,250.00','x\ny']);
  assert.equal(s.rows[1].line,4);
});
test('Excel import respects zero masks and cached formula values',async()=>{
  const wb=new ExcelJS.Workbook(),s=wb.addWorksheet('Test');
  s.addRows([['ID','Amount'],[1,{formula:'1+1',result:2}],[2,{formula:'1+2'}]]);
  s.getCell('A2').numFmt='000000';
  const [data]=await readSheets(file('demo.xlsx',await wb.xlsx.writeBuffer()),ExcelJS,Papa,t);
  assert.deepEqual(data.rows[0].cells,['000001',2]);
  assert.equal(cents(data.rows[1].cells[1]),null);
});
test('reports retain every source record and prevent text becoming formulas',async()=>{
  const d=run([['=1+2',23.32],['=1+2','4.10']],[['=1+2',5]]);
  const w=report(ExcelJS,d,['Orders','Paid'],{dup:'Duplicate'},()=>'',[],t);
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load(await w.xlsx.writeBuffer());
  assert.equal(wb.worksheets[2].rowCount,4);
  assert.equal(wb.worksheets[1].getCell('B2').value,'=1+2');
  assert.equal(wb.worksheets[1].getCell('E2').value,null);
});
test('100,000 pairs reconcile without dropping a record',()=>{
  const rows=Array.from({length:100000},(_,i)=>[String(i),i]);
  const result=run(rows,rows);
  assert.equal(result.counts.match,100000);
});

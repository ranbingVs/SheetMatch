import fs from 'node:fs';
import {compile} from '@vue/compiler-dom';
import Papa from 'papaparse';
import {sampleOrders,samplePayments} from './src/core.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const write=(p,s)=>fs.writeFileSync(p,s);
const {code}=compile(read('src/view.html'),{mode:'function',prefixIdentifiers:true,hoistStatic:true});
const libs=['vue/dist/vue.runtime.global.prod.js','papaparse/papaparse.min.js','exceljs/dist/exceljs.min.js'];
const source=libs.map(l=>read('node_modules/'+l).replace(/\/\/# sourceMappingURL=.*$/gm,'')).join('\n;\n');
const logic=['src/core.mjs','src/io.mjs','src/batch.mjs','src/app.js'].map(f=>read(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const notices=['vue','papaparse','exceljs'].map(l=>l+'\n'+read('node_modules/'+l+'/LICENSE')).join('\n\n');
const app='(function(){const render=(function(Vue){'+code+'})(Vue);\n'+logic+'\n})();';
const script=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>';
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>SheetMatch · 订单与收款对账 / Order reconciliation</title><style>'+read('src/style.css')+'</style><div id="app"></div>'+script(source)+script(app)+'<!--\n'+notices.replaceAll('--','- -')+'\n--></html>';
fs.mkdirSync('docs',{recursive:true});
fs.mkdirSync('samples',{recursive:true});
write('docs/index.html',html);
write('THIRD_PARTY.txt',notices);
for(const [n,d] of [['orders',sampleOrders],['payments',samplePayments]])write('samples/'+n+'.csv',Papa.unparse(d));
console.log('Built docs/index.html ('+Buffer.byteLength(html)+' bytes)');
import {demoParts} from './src/batch.mjs';
fs.mkdirSync('samples/batch',{recursive:true});
for(const i of [0,1])for(const p of demoParts(i)){
  const s=p.sheets[0];
  write('samples/batch/'+p.name,Papa.unparse([s.headers,...s.rows.map(r=>r.cells)]));
}

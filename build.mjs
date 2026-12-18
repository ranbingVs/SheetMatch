import fs from 'node:fs';
import {compile} from '@vue/compiler-dom';
import Papa from 'papaparse';
import {sampleOrders,samplePayments} from './src/core.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const write=(p,s)=>fs.writeFileSync(p,s);
const {code}=compile(read('src/view.html').replace('<!--STUDIO-->',read('src/studio.html')),{mode:'function',prefixIdentifiers:true,hoistStatic:true});
const libs=['vue/dist/vue.runtime.global.prod.js','papaparse/papaparse.min.js','exceljs/dist/exceljs.min.js','jszip/dist/jszip.min.js'];
const source=libs.map(l=>read('node_modules/'+l).replace(/\/\/# sourceMappingURL=.*$/gm,'')).join('\n;\n');
const logic=['src/core.mjs','src/io.mjs','src/batch.mjs','src/tools.mjs','src/pdf.mjs','src/studio.js','src/app.js'].map(f=>read(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const embeddedPDF=['pdf','pdf.worker'].map((f,i)=>'<script type="application/octet-stream" id="'+(i?'pdf-worker':'pdf-js')+'">'+fs.readFileSync('node_modules/pdfjs-dist/build/'+f+'.min.mjs').toString('base64')+'</script>').join('');
const notices=['vue','papaparse','exceljs','pdfjs-dist','jszip'].map(l=>l+'\n'+read('node_modules/'+l+(l==='jszip'?'/LICENSE.markdown':'/LICENSE'))).join('\n\n');
const app='(function(){const demoPDF="'+fs.readFileSync('samples/orders-demo.pdf').toString('base64')+'";const render=(function(Vue){'+code+'})(Vue);\n'+logic+'\n})();';
const script=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>';
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' blob:; worker-src blob:; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>SheetMatch · 表格自动化 / Spreadsheet studio</title><style>'+read('src/style.css')+read('src/studio.css')+'</style><div id="app"></div>'+embeddedPDF+script(source)+script(app)+'<!--\n'+notices.replaceAll('--','- -')+'\n--></html>';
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

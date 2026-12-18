const {createApp,ref,computed,shallowRef,watch,markRaw,h}=Vue;
const paths={
  recon:'M3 4h18v16H3zM3 9h18M10 9v11m3-6 2 2 3-4',
  compare:'M3 5h7v14H3zM14 5h7v14h-7zM6 9h1m10 4h1',
  clean:'m4 19 11-11 4 4-8 9H5zM15 3v4m-2-2h4M5 6v6m-3-3h6m10 10h4m-2-2v4',
  split:'M12 21v-6q0-5-7-9m7 9q0-5 7-9M4 11V5h6m4 0h6v6',
  merge:'M4 20Q4 12 12 12t8 8M12 12V3M8 7l4-4 4 4',
  convert:'M3 8h17l-5-5M21 16H4l5 5',
  pdf:'M5 2h10l4 5v15H5zM14 2v6h5M8 12h8m-8 4h8',
  flow:'M3 3h7v6H3zM14 15h7v6h-7zM10 6h6a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h6',
  plus:'M4 12h16M12 4v16',up:'M6 14l6-6 6 6',grip:'M8 5h.1M15 5h.1M8 12h.1M15 12h.1M8 19h.1M15 19h.1',

  shield:'M12 3 4 6v6q1 6 8 9 7-3 8-9V6Z M8.8 11.8l2.1 2.1 4.6-4.6',
  export:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  upload:'M12 16V4 M7 9l5-5 5 5 M4 15v5h16v-5',
  rules:'M3 7h10m4 0h4M3 17h4m4 0h10M17 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  x:'M6 6l12 12M18 6 6 18',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
  link:'M9 14l6-5m-4-2 2-2a5 5 0 0 1 7 7l-3 3m-6 3-1 1a5 5 0 0 1-7-7l3-3',
  change:'M4 10a8 8 0 0 1 14-3l2 3M20 5v5h-5M20 14a8 8 0 0 1-14 3l-2-3M4 19v-5h5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
  tick:'M4 12l5 5L20 6',arrow:'M6 10l6 6 6-6'
};
const Icon=({name})=>h('svg',{viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true},[h('path',{d:paths[name]})]);
createApp({components:{Icon},render,setup(){
  const lang=ref(navigator.language.startsWith('zh')?'zh':'en');
  try{lang.value=localStorage.getItem('sheetmatch-lang')||lang.value}catch{}
  const t=(zh,en)=>lang.value==='zh'?zh:en;
  watch(lang,()=>{try{localStorage.setItem('sheetmatch-lang',lang.value)}catch{};error.value=''});
  const names=computed(()=>t(['订单金额','收款金额'],['Order amount','Payment amount']));
  const types=computed(()=>t(['订单表','收款表'],['Orders','Payments']));
  const labels=computed(()=>t({all:'全部',match:'已匹配',diff:'金额差异',left:'仅订单',right:'仅收款',dup:'重复待核',invalid:'数据异常'},
    {all:'All',match:'Matched',diff:'Difference',left:'Orders only',right:'Payments only',dup:'Duplicates',invalid:'Invalid'}));
  const files=ref([null,null]),sample=ref(false),busy=ref(''),error=ref(''),hover=ref(-1),filter=ref('all'),query=ref(''),page=ref(1),per=ref(10);
  const ruleDlg=ref(null),detailDlg=ref(null),helpDlg=ref(null),item=shallowRef(null),draft=ref({}),tolerance=ref(0),fold=ref(false);

  const period=ref(''),active=ref(''),templates=ref([]),presetName=ref(''),templateError=ref(''),templateDlg=ref(null);
  const fileDlg=ref(null),sideIndex=ref(0),staged=ref([]),fileError=ref(''),notice=ref('');
  const storageKey='sheetmatch.rules.v2';
  try{const data=JSON.parse(localStorage.getItem(storageKey));if(Array.isArray(data))templates.value=data}catch{}
  const sheet=i=>files.value[i];
  const dates=computed(()=>batchDates(files.value));
  const mappingError=computed(()=>files.value.some(f=>{
    if(!f)return false;
    const {keys,amount,date}=f.map;
    return keys.includes(amount)||(date>=0&&(keys.includes(date)||date===amount));
  }));
  const summary=computed(()=>files.value.includes(null)||mappingError.value ? null : summarize(dates.value,files.value,period.value));
  const result=computed(()=>summary.value?reconcile(summary.value.tables,files.value.map(f=>f.map),tolerance.value,fold.value):null);
  const monthOptions=computed(()=>dates.value.ready?dates.value.months:[]);
  const exportOK=computed(()=>!!result.value&&!busy.value&&summary.value.totals.every(n=>n!=null)&&summary.value.sources.every(s=>s.total!=null)&&summary.value.days.every(d=>d.amount.every(n=>n!=null)));
  function resetView(){filter.value='all';query.value='';page.value=1;error.value='';notice.value=''}
  function clear(){files.value=[null,null];sample.value=false;period.value='';active.value='';tolerance.value=0;fold.value=false;resetView()}
  function example(){
    clear();sample.value=true;
    files.value=[0,1].map(i=>prepare(demoParts(i),i,null));
    period.value='2026-11';
  }
  function prepare(parts,i,prev){
    const f=combine(parts,i,prev,t);
    if(f){
      markRaw(f.rows);markRaw(f.parts);
      if(!prev&&[...f.map.keys,f.map.amount].includes(f.map.date))f.map.date=-1;
    }
    return f;
  }
  function openBatch(i,parts=files.value[i]?.parts||[]){
    sideIndex.value=i;
    staged.value=parts.map(p=>({...p,sheets:markRaw(p.sheets)}));
    fileError.value='';
    fileDlg.value.showModal();
  }
  function commitBatch(){
    const i=sideIndex.value,parts=staged.value.map(p=>({name:p.name,idx:p.idx,sheets:p.sheets}));
    try{
      if(!parts.length&&!files.value[i]){fileDlg.value.close();return}
      const replacingSample=sample.value&&staged.value.some(p=>p.real);
      const prev=replacingSample?null:files.value[i];
      const combined=prepare(parts,i,prev);
      if(replacingSample)clear();
      files.value[i]=combined;
      if(!combined){files.value[1-i]?.map.keys.splice(1);active.value=''}
      if(!monthOptions.value.includes(period.value))period.value='';
      resetView();fileDlg.value.close();staged.value=[];
    }catch(e){fileError.value=e.message}
  }
  function openTemplates(){presetName.value=active.value;templateError.value='';templateDlg.value.showModal()}
  function persist(list){
    try{localStorage.setItem(storageKey,JSON.stringify(list));templates.value=list;return true}
    catch{templateError.value=t('当前浏览器禁止保存。请在普通窗口中打开。','Storage unavailable. Try a regular browser window.');return false}
  }
  const existing=computed(()=>templates.value.some(r=>r.name===presetName.value.trim()));
  function savePreset(){
    const name=presetName.value.trim();
    if(!name||!result.value)return;
    const preset={name,tol:tolerance.value,fold:fold.value,maps:files.value.map(f=>describeMap(f.headers,f.map))};
    if(!persist([preset,...templates.value.filter(r=>r.name!==name)]))return;
    active.value=name;notice.value=t('规则已保存到本机。','Rules saved locally.');templateDlg.value.close();
  }
  function removePreset(n){
    if(!confirm(t('从本机删除模板「','Remove local template “')+n+t('」？','”?')))return;
    if(persist(templates.value.filter(r=>r.name!==n))&&active.value===n)active.value='';
  }
  function applyPreset(p){
    if(!files.value.every(Boolean))return;
    const maps=files.value.map((f,i)=>mapByName(f.headers,p.maps[i]));
    if(maps.includes(null)){
      const missing=files.value.flatMap((f,i)=>[...p.maps[i].keys,p.maps[i].amount,p.maps[i].date].filter(k=>k!=null&&!f.headers.includes(k)).map(k=>types.value[i]+' · '+k));
      templateError.value=t('无法套用，缺少字段：','Missing columns: ')+missing.join(', ');
      return;
    }
    files.value.forEach((f,i)=>f.map=maps[i]);
    tolerance.value=p.tol;fold.value=p.fold;active.value=p.name;period.value='';
    resetView();notice.value=t('模板已应用，请确认报表月份。','Rules applied. Check the reporting month.');templateDlg.value.close();
  }
  example();
  const shown=computed(()=>{
    const q=query.value.trim().toLowerCase();
    return result.value?.rows.filter(r=>(filter.value==='all'||filter.value===r.status||(filter.value==='review'&&r.status!=='match'))&&(!q||r.search.includes(q)))||[];
  });
  const tabs=computed(()=>['all',...statuses.filter(s=>result.value?.counts[s]||s==='match'||s==='diff')]);
  const pages=computed(()=>Math.max(1,Math.ceil(shown.value.length/per.value)));
  const visible=computed(()=>shown.value.slice((page.value-1)*per.value,page.value*per.value));
  watch([query,filter,per,result],()=>page.value=1);
  watch(result,()=>{if(filter.value!=='review'&&!tabs.value.includes(filter.value))filter.value='all'});
  const notes=r=>{
    if(r.blank)return t('匹配字段为空，未自动对齐','Missing key. Not matched.');
    if(r.status==='dup')return t('同一键有多行，请逐条核查','Multiple rows share this key. Review individually.')+(r.badAmount?t('（含无效金额）',' Invalid amount present.'):'');
    if(r.badAmount)return t('金额为空或格式不支持','Missing or invalid amount');
    if(r.status==='left')return t('收款表中未找到此键','Key absent from payments');
    if(r.status==='right')return t('订单表中未找到此键','Key absent from orders');
    if(r.status==='match')return r.delta===0?t('金额一致','Exact match'):t('差额在容差内','Within tolerance');
    return r.delta>0?t('收款高于订单金额','Payment exceeds order amount'):t('收款低于订单金额','Payment below order amount');
  };
  function info(r){item.value=r;detailDlg.value.showModal()}
  const paint=()=>new Promise(resolve=>setTimeout(resolve,35));

  async function load(i,list){
    hover.value=-1;if(busy.value||!list?.length)return;
    const inputs=Array.from(list);
    const editing=fileDlg.value.open;
    const existing=editing?[...staged.value]:sample.value?[]:[...(files.value[i]?.parts||[])];
    busy.value=t('正在读取表格…','Reading files…');error.value='';fileError.value='';
    let name='';
    try{
      const combined=[...existing];
      for(const f of inputs){
        name=f.name;
        if(combined.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error(t('此侧已有同名文件。请先移除或重命名。','File name already present on this side. Remove it first or rename it.'));
        busy.value=t('正在读取 ','Reading ')+name;
        await paint();
        const sheets=markRaw(await readSheets(f,ExcelJS,Papa,t));
        combined.push({name,sheets,idx:0,real:true});
      }
      if(editing)staged.value=combined;
      else{
        openBatch(i,combined);
        if(inputs.length===1&&combined.length===1&&combined[0].sheets.length===1)commitBatch();
      }
    }catch(e){
      const msg=name+' · '+(e.message||t('无法读取','Could not read file'));
      if(editing)fileError.value=msg;else error.value=msg;
    }finally{busy.value=''}
  }
  function rules(){
    draft.value={tol:(tolerance.value/100).toFixed(2),fold:fold.value,extra:files.value.map(f=>f?.map.keys[1]??-1)};
    ruleDlg.value.showModal();
  }
  const valid=computed(()=>{
    let d=draft.value;const n=cents(d.tol);
    if(n==null||n<0||!d.extra)return false;
    if(d.extra.every(k=>k===-1))return true;
    return d.extra.every((k,i)=>k>=0 && files.value[i] && k!==files.value[i].map.keys[0] && k!==files.value[i].map.amount && k!==files.value[i].map.date);
  });
  function apply(){
    if(!valid.value)return;
    tolerance.value=cents(draft.value.tol);fold.value=draft.value.fold;
    files.value.forEach((f,i)=>{if(f) f.map.keys=[f.map.keys[0],draft.value.extra[i]].filter(k=>k>=0)});
    active.value="";resetView();ruleDlg.value.close();
  }
  function changed(){active.value="";period.value="";files.value.forEach(f=>f?.map.keys.splice(1));resetView()}
  async function download(){
    if(!exportOK.value)return;
    busy.value=t('正在生成 Excel 报告…','Building workbook…');error.value='';
    try{
      await paint();
      const options=[[t('数据来源','Dataset'),sample.value?t('模拟数据','Sample'):t('本地文件','Local files')]];
      files.value.forEach((f,i)=>{
        const s=sheet(i);
        options.push([types.value[i]+t('文件数',' files'),f.parts.length],[t('日期字段','Date field'),s.headers[f.map.date]||'—'],[types.value[i]+t('行数',' rows'),s.rows.length],
        [t('匹配字段','Key fields'),f.map.keys.map(k=>s.headers[k]).join(' / ')],[t('金额字段','Amount field'),s.headers[f.map.amount]]);
      });
      options.push([t('规则模板','Template'),active.value||'—'],[t('金额容差','Tolerance'),tolerance.value/100],[t('忽略大小写','Ignore case'),String(fold.value)],
        [t('差额','Difference'),t('收款减订单，仅计算一对一的有效金额','Payment minus order for valid one-to-one pairs only')]);
      const book=report(ExcelJS,result.value,names.value,labels.value,notes,options,t);
      addMonthlySheets(book,summary.value,period.value,types.value,t,result.value,labels.value,notes);
      const blob=new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);
      a.download='SheetMatch-'+(sample.value?'Sample-':'')+ (period.value||('Batch-'+new Date().toISOString().slice(0,10)))+'.xlsx';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{error.value=t('导出失败，请拆分文件后重试。','Export failed. Split the files and retry.')}
    finally{busy.value=''}
  }
  const pickFile=i=>document.getElementById('file'+i).click();
  function useResult(data,index){
    if(files.value[index]&&!sample.value&&!confirm(t('替换对账中的当前文件？','Replace the current input on this side?')))return false;
    const s={name:'Output',headers:data.headers.slice(),rows:data.rows.map((cells,i)=>({line:i+2,cells:cells.slice()}))};
    const next=prepare([{name:'SheetMatch-'+(index?'payments':'orders')+'.xlsx',idx:0,sheets:[s]}],index,null);
    if(sample.value)clear();
    files.value[index]=next;files.value[1-index]?.map.keys.splice(1);
    period.value='';active.value='';resetView();
    notice.value=t('已载入工作流结果。请核对匹配列和金额列，行号指向处理后的表。','Workflow output loaded. Verify key and amount. Row numbers refer to the processed table.');
    return true;
  }
  return {...studio(t,busy,useResult),resetView,period,active,templates,presetName,templateError,templateDlg,fileDlg,sideIndex,staged,fileError,notice,dates,summary,monthOptions,exportOK,openBatch,commitBatch,openTemplates,existing,savePreset,removePreset,applyPreset,pickFile,lang,t,names,types,labels,files,sample,busy,error,hover,filter,query,page,per,ruleDlg,detailDlg,helpDlg,item,draft,tolerance,fold,sheet,clear,example,mappingError,result,shown,tabs,pages,visible,notes,info,load,rules,valid,apply,changed,download,money,statuses};
}}).mount('#app');

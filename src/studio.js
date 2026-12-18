function studio(t,busy,useResult){
  const names={
    recon:['月度对账','Reconcile'],compare:['表格比较','Compare'],clean:['清洗去重','Clean'],split:['拆分','Split'],merge:['合并','Merge'],convert:['格式转换','Convert'],pdf:['PDF 提取','PDF tables'],flow:['自动化工作流','Workflows']
  };
  const tools=computed(()=>Object.entries(names).map(([id,v])=>({id,name:t(...v)})));
  const descriptions={
    compare:['按列名逐项核对，支持按原行号或唯一编号对齐。','Compare by column name, matching original row numbers or keys.'],
    clean:['按顺序执行清洗和去重，导出前可随时回退。','Clean and deduplicate in sequence. Toggle steps to check the outcome.'],
    split:['保留表头，按分组或行数拆分并打包为 ZIP。','Create a ZIP with one file per group or per batch of rows.'],
    merge:['按列名对齐多个工作表，可附加文件名、工作表和原行号。','Align multiple files by header and optionally include file, sheet and row.'],
    convert:['把当前数据导出为 XLSX、CSV、JSON 或 SQL 插入语句。','Convert the data to XLSX, CSV, JSON or SQL inserts.'],
    pdf:['适合可复制文字的横排表格。请核对预览，扫描件需要先做 OCR。','For horizontal tables with selectable text. Review the result. Scans need OCR first.'],
    flow:['拖动调整步骤顺序，保存流程后即可用新账单重复运行。','Drag steps to reorder, save the workflow and reuse it with new files.']
  };
  const entry=location.hash.slice(1);
  const tool=ref(Object.hasOwn(names,entry)?entry:'recon'),statusText=ref(''),problem=ref(''),uploaded=ref([]),demo=ref(true),dragging=ref(false);
  const heading=computed(()=>tools.value.find(k=>k.id===tool.value)?.name||'');
  const lead=computed(()=>descriptions[tool.value]?t(...descriptions[tool.value]):'');
  const kw=ref(''),pg=ref(1),category=ref(''),panel=ref(0),dragStep=ref(-1);
  const pdfDoc=shallowRef(null),pdfConfig=ref({});
  const pref=ref({byKey:true,keyA:'',keyB:'',trim:true,fold:false});
  const join=ref('union'),provenance=ref(false),split=ref({mode:'column',col:'',size:100}),makeFiles=ref(false);
  const fmt=ref({format:entry==='convert'?'json':'xlsx',table:'orders',dialect:'sqlite',delimiter:','});
  const stage=ref([]),basic=ref([]),selected=ref('filter'),flowName=ref(''),saved=ref([]),flowBox=ref(null),storage='sm-workflows-03',saveProblem=ref('');
  try{const arr=JSON.parse(localStorage.getItem(storage));if(Array.isArray(arr))saved.value=arr}catch{}
  const actLabels=computed(()=>t({trim:'清理文本',dedup:'去重',drop:'删除空值行',filter:'筛选',replace:'替换 / 填空',sort:'排序',select:'保留指定列',rename:'重命名列',calc:'计算新列'},
    {trim:'Normalize text',dedup:'Deduplicate',drop:'Drop empty rows',filter:'Filter',replace:'Replace / fill',sort:'Sort',select:'Keep columns',rename:'Rename',calc:'Calculate'}));
  const modes=computed(()=>t({trim:{keep:'保持大小写',lower:'转小写',upper:'转大写'},dedup:{first:'保留第一条',last:'保留最后一条'},drop:{all:'所选列全部为空',any:'任一所选列为空'},filter:{has:'包含',eq:'等于',ne:'不等于',gt:'大于',ge:'大于等于',lt:'小于',le:'小于等于',empty:'为空',present:'非空'},sort:{asc:'升序',desc:'降序'}},
    {trim:{keep:'Keep case',lower:'Lowercase',upper:'Uppercase'},dedup:{first:'Keep first',last:'Keep last'},drop:{all:'All selected cells empty',any:'Any selected cell empty'},filter:{has:'Contains',eq:'Equals',ne:'Not equal',gt:'Greater than',ge:'At least',lt:'Less than',le:'At most',empty:'Empty',present:'Not empty'},sort:{asc:'Ascending',desc:'Descending'}}));
  const steps=computed(()=>tool.value==='flow'?stage.value:basic.value);
  const selectedSheet=f=>f.sheets[f.idx];
  const sheetList=computed(()=>uploaded.value.map(selectedSheet));
  const transforming=computed(()=>['clean','flow'].includes(tool.value));
  const wantZip=computed(()=>tool.value==='split'||tool.value==='flow'&&makeFiles.value);
  const sourceCount=computed(()=>sheetList.value.reduce((n,s)=>n+s.rows.length,0));
  const preview=computed(()=>{
    const log=[],initial=tool.value;
    try{
      if(initial==='recon')return {log};
      let data;
      if(initial==='pdf'){
        if(!pdfDoc.value)return {log};
        data=pdfRows(pdfDoc.value.pages,pdfConfig.value,t);
      }else if(!uploaded.value.length)return {log};
      else if(initial==='compare'){
        if(uploaded.value.length!==2)throw Error(t('请保留两张表，第一张为旧表，第二张为新表。','Use exactly two inputs, older file first.'));
        data=compare(...sheetList.value,pref.value,t);
      }else{
        data=stack(uploaded.value,join.value,provenance.value,t);
        if(transforming.value)for(const [i,step] of steps.value.entries()){
          const entry={headers:data.headers,input:data.rows.length};log.push(entry);
          try{
            if(step.enabled)data=stepTool(data,step,t);
            entry.output=data.rows.length;
            entry.invalid=step.enabled&&step.kind==='calc'?data.invalid:0;
          }catch(e){throw Error((i+1)+' · '+actLabels.value[step.kind]+' · '+e.message)}
        }
      }
      return {log,data};
    }catch(e){return {error:e.message,log}}
  });
  const plan=computed(()=>{
    const data=preview.value.data;
    if(!data||!wantZip.value)return {};
    const v=split.value;
    try{return {files:splitPlan(data,v.mode,v.col,v.size,t)}}
    catch(e){return {error:e.message}}
  });
  const validOutput=computed(()=>!!preview.value.data&&!plan.value.error&&!busy.value&&!(fmt.value.format==='sql'&&!fmt.value.table.trim()));
  const filtered=computed(()=>{
    const rows=preview.value.data?.rows||[];
    const q=kw.value.trim().toLowerCase();
    return !category.value&&!q?rows:rows.filter(r=>(!category.value||r[0]===category.value)&&(!q||r.some(x=>str(x).toLowerCase().includes(q))));
  });
  const totalPages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/20)));
  const visibleRows=computed(()=>filtered.value.slice((pg.value-1)*20,pg.value*20));
  const snippet=computed(()=>{
    if(!preview.value.data||fmt.value.format==='xlsx')return '';
    const {headers,rows}=preview.value.data;
    try{return textOutput({headers,rows:rows.slice(0,3)},fmt.value,Papa).slice(0,1600)}catch(e){return e.message}
  });
  watch([filtered,kw,category],()=>pg.value=1);
  watch(preview,()=>{category.value='';statusText.value=''});
  watch(tool,()=>{kw.value='';category.value='';problem.value='';panel.value=0;statusText.value=''});
  const columnList=n=>preview.value.log[n]?.headers||[];
  function makeStep(kind,headers=[]){
    const mode={trim:'keep',dedup:'first',drop:'all',filter:'has',sort:'asc',calc:'+'}[kind]||'';
    return {kind,enabled:true,mode,trim:true,spaces:true,width:false,skip:true,fold:false,constant:false,exact:false,find:'',value:'',out:newHeader(headers,kind==='calc'?'Total':'Field'),col:headers[0]||'',other:headers[1]||headers[0]||'',cols:[]};
  }
  function addStep(){
    const list=steps.value;
    list.push(makeStep(selected.value,preview.value.data?.headers));
    panel.value=list.length-1;
  }
  function moveStep(from,to){
    const list=steps.value;
    if(from<0||to<0||from>=list.length||to>=list.length)return;
    list.splice(to,0,list.splice(from,1)[0]);panel.value=to;dragStep.value=-1;
  }
  function computeDefaults(reset=true){
    problem.value='';statusText.value='';kw.value='';
    const [a,b]=sheetList.value;
    if(!a)return;
    pref.value.keyA=a.headers[0];pref.value.keyB=b?.headers.includes(pref.value.keyA)?pref.value.keyA:b?.headers[0]||'';
    if(reset){
      basic.value=[makeStep('trim'),makeStep('dedup')];
      if(tool.value!=='flow'){stage.value=[makeStep('trim'),makeStep('dedup')];flowName.value=''}
      if(tool.value!=='flow'){join.value='union';provenance.value=false;split.value.col=a.headers[0];makeFiles.value=false}
      else if(!split.value.col)split.value.col=a.headers[0];
    }
  }
  function exampleStudio(){
    const sheets=[
      [['ID','Store','Item','Qty','Price'],['A101',' Shanghai ','Canvas tote',2,35],['A102','Nanjing',' Travel mug ',1,66],['A103','Shanghai','Rain jacket',3,128],['A104','Nanjing','Desk lamp',1,180],['A105','Xiamen','Cotton shirt',2,65],['A106','Xiamen','Cotton shirt',2,65]],
      [['ID','Store','Item','Qty','Price'],['A101','Shanghai','Canvas tote',2,35],['A103','Shanghai','Rain jacket',3,118],['A104','Nanjing','Desk lamp',2,180],['A105','Xiamen','Cotton shirt',2,65],['A106','Xiamen','Cotton shirt',2,65],['A107','Shanghai','Oat bowl',5,25]]
    ];
    uploaded.value=sheets.map((s,i)=>({name:i?'Week-02.xlsx':'Week-01.xlsx',sheets:markRaw([{...table(s),name:'Orders'}]),idx:0}));
    demo.value=true;join.value='union';provenance.value=false;
    computeDefaults();
    split.value={mode:'column',col:'Store',size:5};makeFiles.value=false;
    const dedup=makeStep('dedup');dedup.cols=['ID'];dedup.mode='last';
    const calc=makeStep('calc');Object.assign(calc,{col:'Qty',other:'Price',mode:'*'});
    stage.value=[makeStep('trim'),dedup,calc];
    flowName.value='';panel.value=0;
  }
  exampleStudio();
  function go(id){
    if(id===tool.value)return;
    if(id==='convert'&&fmt.value.format==='xlsx')fmt.value.format='json';
    if(id!=='convert'&&tool.value!=='flow')fmt.value.format='xlsx';
    tool.value=id;
    if(location.hash!=='#'+id)location.hash=id;
  }
  window.addEventListener('hashchange',()=>{const key=location.hash.slice(1);go(Object.hasOwn(names,key)?key:'recon')});
  function clearStudio(){
    if(tool.value==='pdf'){pdfDoc.value=null;problem.value='';return}
    if(demo.value&&!flowName.value){stage.value=[makeStep('trim'),makeStep('dedup')];split.value.col='';makeFiles.value=false}
    uploaded.value=[];demo.value=false;kw.value='';problem.value='';
  }
  function recipeDialog(){saveProblem.value='';flowBox.value.showModal()}
  function storePresets(list){
    try{localStorage.setItem(storage,JSON.stringify(list));saved.value=list;return true}
    catch{saveProblem.value=t('无法访问本机存储','Browser storage unavailable');return false}
  }
  function saveFlow(){
    const name=flowName.value.trim();
    if(!name||!validOutput.value)return;
    const entry=JSON.parse(JSON.stringify({name,join:join.value,source:provenance.value,split:split.value,zip:makeFiles.value,fmt:fmt.value,steps:stage.value}));
    if(storePresets([entry,...saved.value.filter(p=>p.name!==name)])){
      flowBox.value.close();statusText.value=t('已保存在此浏览器','Saved in this browser');
    }
  }
  function useFlow(raw){
    const flow=JSON.parse(JSON.stringify(raw));
    flowName.value=flow.name;stage.value=flow.steps;fmt.value=flow.fmt;makeFiles.value=flow.zip;
    split.value=flow.split;join.value=flow.join;provenance.value=flow.source;panel.value=0;
    flowBox.value.close();
  }
  function delFlow(name){
    if(confirm(t('删除本机流程？','Delete this saved workflow?')))storePresets(saved.value.filter(f=>f.name!==name));
  }
  const uiFile=ref(null);
  async function importTools(fileList,append=false){
    dragging.value=false;
    if(!fileList?.length||busy.value)return;
    const list=Array.from(fileList);
    problem.value='';statusText.value='';busy.value=t('正在读取…','Reading…');
    try{
      if(tool.value==='pdf'){
        pdfDoc.value=null;
        if(list.length!==1||!list[0].name.toLowerCase().endsWith('.pdf'))throw Error(t('请选择一份 PDF','Select one PDF'));
        const pages=await pdfRead(list[0],t,(i,n)=>busy.value='PDF · '+i+' / '+n);
        pdfConfig.value={from:1,to:pages.length,dy:3,gap:10,top:0,bottom:0,header:true,page:false,cuts:''};
        pdfDoc.value={name:list[0].name,pages};
        return;
      }
      const next=append&&!demo.value?[...uploaded.value]:[];
      for(const f of list){
        busy.value=t('读取 ','Reading ')+f.name;
        if(next.some(p=>p.name===f.name))throw Error(t('文件名重复：','Duplicate file name: ')+f.name);
        next.push({name:f.name,idx:0,sheets:markRaw(await readSheets(f,ExcelJS,Papa,t,true))});
      }
      if(tool.value==='compare'&&next.length>2)throw Error(t('比较模式只接受两份文件','Compare accepts two files'));
      if(tool.value==='flow'&&demo.value&&!flowName.value){stage.value=[makeStep('trim'),makeStep('dedup')];split.value.col=''}
      uploaded.value=next;demo.value=false;computeDefaults(!append);
    }catch(e){problem.value=e.message}
    finally{busy.value=''}
  }
  function tryPDF(){
    const bytes=Uint8Array.from(atob(demoPDF),s=>s.charCodeAt(0));
    return importTools([new File([bytes],'orders-demo.pdf',{type:'application/pdf'})]);
  }
  function toRecon(index){
    try{if(useResult(preview.value.data,index))go('recon')}catch(e){problem.value=e.message}
  }
  function sendToFlow(){
    const format=fmt.value.format;
    if(['clean','merge','split','convert'].includes(tool.value)){
      stage.value=tool.value==='clean'?JSON.parse(JSON.stringify(basic.value)):[];
      makeFiles.value=tool.value==='split';
    }else{
      if(!demo.value&&uploaded.value.length&&tool.value==='pdf'&&!confirm(t('将用 PDF 表格替换当前工作区的输入文件，原文件不变。继续吗？','Replace workspace inputs with this PDF table? Original files stay unchanged.')))return;
      const data=preview.value.data;
      const rows=data.rows.map((cells,i)=>({cells,line:i+2}));
      const wasDemo=tool.value==='pdf'?false:demo.value;
      uploaded.value=[{name:heading.value+'.xlsx',idx:0,sheets:markRaw([{name:'Sheet1',headers:data.headers,rows}])}];
      stage.value=[];join.value='union';provenance.value=false;makeFiles.value=false;demo.value=wasDemo;
      split.value.col=data.headers[0];computeDefaults(false);
    }
    flowName.value='';go('flow');fmt.value.format=format;
  }
  const appendMode=ref(false);
  function choose(add){appendMode.value=add;uiFile.value.click()}
  function removeInput(i){uploaded.value.splice(i,1);if(!uploaded.value.length)clearStudio();computeDefaults(false)}
  function shiftFile(i){uploaded.value.splice(i-1,0,uploaded.value.splice(i,1)[0]);computeDefaults(false)}
  function reverseFiles(){uploaded.value.reverse();computeDefaults(false)}
  async function saveOutput(){
    if(!validOutput.value)return;
    const opts={...fmt.value};
    const ext=opts.format;
    const make=data=>ext==='xlsx'?workbookBytes(data,ExcelJS,tool.value==='compare'):textOutput(data,opts,Papa);
    problem.value='';busy.value=t('正在导出…','Exporting…');
    try{
      await new Promise(resolve=>setTimeout(resolve,30));
      let blob;
      if(wantZip.value){
        const pack=new JSZip();
        const chunks=plan.value.files;
        for(const [i,chunk] of chunks.entries()){
          busy.value='ZIP · '+(i+1)+' / '+chunks.length;
          if(i%5===0)await new Promise(resolve=>setTimeout(resolve,1));
          pack.file(chunk.name+'.'+ext,await make(chunk));
        }
        blob=await pack.generateAsync({type:'blob'});
      }else blob=new Blob([await make(preview.value.data)],{type:'application/octet-stream'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);
      a.download='SheetMatch-'+tool.value+(demo.value&&tool.value!=='pdf'?'-sample':'')+'.'+(wantZip.value?'zip':ext);
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      statusText.value=t('已生成 ','Generated ')+a.download;
    }catch(e){problem.value=e.message}finally{busy.value=''}
  }
  return {tryPDF,toRecon,tool,tools,go,heading,lead,kw,pg,category,panel,dragStep,uploaded,demo,dragging,join,provenance,pref,fmt,split,makeFiles,steps,stage,selected,actLabels,modes,preview,sourceCount,sheetList,transforming,wantZip,plan,validOutput,filtered,totalPages,visibleRows,snippet,columnList,addStep,moveStep,computeDefaults,exampleStudio,clearStudio,removeInput,shiftFile,reverseFiles,flowBox,flowName,saved,saveProblem,recipeDialog,saveFlow,useFlow,delFlow,sendToFlow,uiFile,appendMode,choose,importTools,saveOutput,statusText,problem,pdfDoc,pdfConfig};
}

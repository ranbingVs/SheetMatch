const str=v=>v==null?'':String(v);
const empty=v=>!str(v).trim();
export function newHeader(list,base){
  let name=base,n=2;
  while(list.includes(name))name=base+'_'+n++;
  return name;
}
export function stack(parts,policy='union',source=false,t=(a,b)=>b){
  if(!parts.length)throw Error(t('请先导入文件','Choose files first'));
  const sources=parts.map(p=>p.sheets[p.idx]);
  const union=[...new Set(sources.flatMap(s=>s.headers))];
  const headers=policy==='shared'?union.filter(h=>sources.every(s=>s.headers.includes(h))):union;
  if(!headers.length)throw Error(t('没有同名列','No shared columns'));
  if(policy==='strict'&&sources.some(s=>s.headers.length!==headers.length))throw Error(t('严格模式要求每张表的列名相同','Strict mode requires identical header sets'));
  if(headers.length>300||sources.reduce((a,s)=>a+s.rows.length,0)>100000)throw Error(t('合计最多 10 万行、300 列，请分批处理','Limit 100,000 rows and 300 columns per batch'));
  const rows=[];
  sources.forEach((s,i)=>{
    const index=headers.map(h=>s.headers.indexOf(h));
    for(const r of s.rows){
      const row=index.map(k=>k<0?null:r.cells[k]??null);
      if(source)row.push(parts[i].name,s.name,r.line);
      rows.push(row);
    }
  });
  if(source)for(const name of ['_file','_sheet','_row'])headers.push(newHeader(headers,name));
  return {headers,rows};
}

export function compare(a,b,options,t=(a,b)=>b){
  const {keyA,keyB,byKey,trim,fold}=options;
  const norm=x=>{let s=str(x);if(trim)s=s.trim();return fold?s.toLowerCase():s};
  const headers=t(['类型','匹配值','列名','旧值','新值','旧行号','新行号'],['Change','Key','Column','Before','After','Old row','New row']);
  const kinds=t(['修改','新增行','删除行','新增列','删除列','重复键','空键'],['Changed','Added row','Removed row','Added column','Removed column','Duplicate key','Missing key']);
  const rows=[],counts=kinds.map(()=>0);
  const put=(kind,id,col,v,w,x,y)=>{
    if(rows.length>=200000)throw Error(t('差异超过 20 万项，请分批比较','More than 200,000 differences. Compare smaller batches.'));
    counts[kind]++;rows.push([kinds[kind],id,col,v??'',w??'',x??'',y??'']);
  };
  const ka=a.headers.indexOf(keyA),kb=b.headers.indexOf(keyB);
  if(byKey&&(ka<0||kb<0))throw Error(t('选择左右两侧的匹配列','Select a key on both sides'));
  const columns=[];
  a.headers.forEach((h,i)=>{
    if(byKey&&i===ka)return;
    const j=b.headers.indexOf(h);
    if(j<0||(byKey&&j===kb))put(4,'',h);else columns.push([h,i,j]);
  });
  b.headers.forEach((h,j)=>{
    if(byKey&&j===kb)return;
    if(!columns.some(c=>c[2]===j))put(3,'',h);
  });
  const groups=new Map();
  const describe=(s,r)=>s.headers.map((h,k)=>h+'='+str(r.cells[k])).join(' | ');
  for(const [side,sheet] of [a,b].entries()){
    sheet.rows.forEach(r=>{
      const raw=byKey?r.cells[side?kb:ka]:r.line;
      if(byKey&&empty(raw)){
        const val=describe(sheet,r);
        put(6,'','',side?'':val,side?val:'',side?'':r.line,side?r.line:'');
        return;
      }
      const id=norm(raw);
      if(!groups.has(id))groups.set(id,[[],[]]);
      groups.get(id)[side].push(r);
    });
  }
  let equal=0;
  for(const [id,[left,right]] of groups){
    if(left.length>1||right.length>1){
      for(const r of left)put(5,id,'',describe(a,r),'',r.line,'');
      for(const r of right)put(5,id,'','',describe(b,r),'',r.line);
      continue;
    }
    const [x]=left,[y]=right;
    if(!x){put(1,id,'','',describe(b,y),'',y.line);continue}
    if(!y){put(2,id,'',describe(a,x),'',x.line,'');continue}
    const before=rows.length;
    for(const [col,i,j] of columns)if(norm(x.cells[i])!==norm(y.cells[j]))put(0,id,col,x.cells[i],y.cells[j],x.line,y.line);
    if(before===rows.length)equal++;
  }
  return {headers,rows,counts,kinds,equal};
}

export function stepTool(data,step,t=(a,b)=>b){
  const {headers,rows}=data;
  const col=name=>{
    const idx=headers.indexOf(name);
    if(idx<0)throw Error(t('找不到列：','Missing column: ')+(name||'—'));
    return idx;
  };
  const single=()=>col(step.col);
  const target=step.cols?.length?step.cols.map(col):headers.map((_,i)=>i);
  const set=new Set(target);
  const finish=(list,cols=headers)=>({headers:cols,rows:list});
  if(step.kind==='trim'){
    return finish(rows.map(row=>row.map((v,i)=>{
      if(!set.has(i)||typeof v!=='string')return v;
      let s=v;
      if(step.width)s=s.normalize('NFKC');
      if(step.trim)s=s.replace(/[\u200B\uFEFF]/g,'').trim();
      if(step.spaces)s=s.replace(/\s+/g,' ');
      if(step.mode==='upper')s=s.toUpperCase();
      if(step.mode==='lower')s=s.toLowerCase();
      return s;
    })));
  }
  if(step.kind==='dedup'){
    const seen=new Set(),keep=[];
    for(let n=0;n<rows.length;n++){
      const r=rows[step.mode==='last'?rows.length-1-n:n];
      const keys=target.map(k=>str(r[k]));
      if(step.skip&&keys.some(empty)){keep.push(r);continue}
      const key=JSON.stringify(step.fold?keys.map(v=>v.toLowerCase()):keys);
      if(!seen.has(key))keep.push(r);
      seen.add(key);
    }
    return finish(step.mode==='last'?keep.reverse():keep);
  }
  if(step.kind==='drop')return finish(rows.filter(r=>step.mode==='any'?target.every(i=>!empty(r[i])):target.some(i=>!empty(r[i]))));
  if(step.kind==='select')return finish(rows.map(r=>target.map(i=>r[i])),target.map(i=>headers[i]));
  if(step.kind==='rename'){
    const i=single(),h=step.out.trim();
    if(!h||headers.includes(h))throw Error(t('请输入不重复的新列名','Enter an unused column name'));
    return finish(rows,headers.map((v,j)=>i===j?h:v));
  }
  if(step.kind==='replace'){
    const i=single();
    return finish(rows.map(row=>{
      let val=row[i];
      if(!step.find){if(empty(val))val=step.value}
      else if(!step.exact)val=str(val).includes(step.find)?str(val).split(step.find).join(step.value):val;
      else if(str(val)===step.find)val=step.value;
      const copy=row.slice();copy[i]=val;return copy;
    }));
  }
  if(step.kind==='sort'){
    const i=single(),sign=step.mode==='desc'?-1:1;
    const cmp=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
    return finish(rows.slice().sort((a,b)=>{
      const x=a[i],y=b[i];
      if(empty(x)||empty(y))return Number(empty(x))-Number(empty(y));
      return sign*(Number.isFinite(+x)&&Number.isFinite(+y)?Number(x)-Number(y):cmp.compare(str(x),str(y)));
    }));
  }
  if(step.kind==='filter'){
    const i=single(),mode=step.mode,v=step.value;
    if(['gt','ge','lt','le'].includes(mode)&&(empty(v)||!Number.isFinite(+v)))throw Error(t('请输入数字筛选条件','Enter a number to filter by'));
    return finish(rows.filter(r=>{
      const x=str(r[i]);
      if(mode==='empty')return empty(x);
      if(mode==='present')return !empty(x);
      if(mode==='eq')return x===v;
      if(mode==='ne')return x!==v;
      if(mode==='has')return x.includes(v);
      if(empty(x)||!Number.isFinite(+x))return false;
      return mode==='gt'?+x>+v:mode==='ge'?+x>=+v:mode==='lt'?+x<+v:+x<=+v;
    }));
  }
  if(step.kind==='calc'){
    const i=single(),j=step.constant?-1:col(step.other);
    const out=step.out.trim();
    if(!out||headers.includes(out))throw Error(t('计算列需要不重复的列名','Provide a new calculated column name'));
    let invalid=0;
    const list=rows.map(r=>{
      const a=r[i],b=j<0?step.value:r[j];
      const x=Number(a),y=Number(b);
      const z=step.mode==='+'?x+y:step.mode==='-'?x-y:step.mode==='*'?x*y:x/y;
      if(empty(a)||empty(b)||!Number.isFinite(z)){invalid++;return [...r,null]}
      return [...r,Number(z.toFixed(6))];
    });
    return {...finish(list,[...headers,out]),invalid};
  }
  throw Error(t('无法识别的步骤','Unsupported step'));
}

export function splitPlan(data,mode,col,size,t=(a,b)=>b){
  if(!data.rows.length)throw Error(t('没有可拆分的行','No rows to split'));
  const groups=new Map();
  const idx=data.headers.indexOf(col);
  if(mode==='column'&&idx<0)throw Error(t('请选择拆分列','Choose a split column'));
  if(mode==='size'&&(!Number.isInteger(size)||size<1))throw Error(t('每份行数必须为正整数','Rows per file must be a positive integer'));
  data.rows.forEach((r,n)=>{
    const k=mode==='column'?str(r[idx]):String(Math.floor(n/size)+1);
    if(!groups.has(k))groups.set(k,[]);
    if(groups.size>500)throw Error(t('会生成超过 500 份文件，请调整条件。','More than 500 outputs. Adjust the split settings.'));
    groups.get(k).push(r);
  });
  return [...groups.entries()].map(([key,rows],i)=>{
    const base=(key.trim()||'empty').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/g,'');
    return {name:String(i+1).padStart(3,'0')+'-'+[...base].slice(0,64).join(''),headers:data.headers,rows};
  });
}

export function textOutput(data,opts,Papa){
  const {headers,rows}=data;
  if(opts.format==='json')return JSON.stringify(rows.map(r=>Object.fromEntries(headers.map((h,j)=>[h,r[j]??null]))),null,2);
  if(opts.format==='csv'){
    const safe=v=>typeof v==='string'&&/^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/.test(v)?"'"+v:v;
    return '\ufeff'+Papa.unparse([headers.map(safe),...rows.map(r=>r.map(safe))],{delimiter:opts.delimiter||','});
  }
  const mysql=opts.dialect==='mysql',mssql=opts.dialect==='mssql';
  const q=mysql?'\x60':mssql?'[':'"',end=mssql?']':q;
  const ident=v=>q+str(v).replaceAll(end,end+end)+end;
  const val=v=>{
    if(v==null)return 'NULL';
    if(typeof v==='number')return String(v);
    const s=str(v);
    if(mysql&&/[\\\x00]/.test(s))return 'CONVERT(0x'+Array.from(new TextEncoder().encode(s),x=>x.toString(16).padStart(2,'0')).join('')+' USING utf8mb4)';
    if(s.includes('\0'))throw Error('NUL character in SQL text');
    return (mssql?'N':'')+"'"+s.replaceAll("'","''")+"'";
  };
  const table=opts.table.trim();
  if(!table||[table,...headers].some(s=>/[\x00-\x1f]/.test(s)))throw Error('Invalid SQL identifier');
  const prefix='INSERT INTO '+ident(table)+' ('+headers.map(ident).join(', ')+') VALUES (';
  return rows.map(row=>prefix+row.map(val).join(', ')+');').join('\n');
}

export async function workbookBytes(data,ExcelJS,colors=false){
  const wb=new ExcelJS.Workbook();
  const ws=wb.addWorksheet('SheetMatch',{views:[{state:'frozen',ySplit:1}]});
  if(data.headers.length>16384)throw Error('Too many Excel columns');
  ws.columns=data.headers.map((v,i)=>({width:Math.max(14,Math.min(48,Math.max(str(v).length,...data.rows.slice(0,60).map(r=>str(r[i]).length))*1.28+4))}));
  const add=vals=>{
    if(vals.some(v=>typeof v==='string'&&v.length>32767))throw Error('Excel cell > 32767 characters. Export CSV instead.');
    return ws.addRow(vals);
  };
  const head=add(data.headers);
  head.height=28;
  head.eachCell(c=>{
    c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF164052'}};
    c.font={bold:true,color:{argb:'FFFFFFFF'}};
    c.alignment={vertical:'middle',indent:1};
  });
  for(const row of data.rows){
    const r=add(row);
    if(colors){
      for(const j of [4,5])r.getCell(j).fill={type:'pattern',pattern:'solid',fgColor:{argb:j===4?'FFFFE7DA':'FFDCF6ED'}};
    }
  }
  ws.autoFilter={from:{row:1,column:1},to:{row:1,column:data.headers.length}};
  return wb.xlsx.writeBuffer();
}

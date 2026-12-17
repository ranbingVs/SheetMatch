import {cents,guess,sampleOrders,samplePayments,table} from './core.mjs';

export function isoDay(value) {
  // Reject ambiguous day/month and serial numbers with unknown date systems.
  const m=String(value??'').trim().match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?:(?:T| )\d\d?:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?)?$/);
  if(!m)return '';
  const [,y,mo,d]=m, date=new Date(Date.UTC(+y,+mo-1,+d));
  if(date.getUTCFullYear()!==+y||date.getUTCMonth()!==+mo-1||date.getUTCDate()!==+d)return '';
  return date.toISOString().slice(0,10);
}

export function describeMap(headers,map){
  return {keys:map.keys.map(k=>headers[k]),amount:headers[map.amount],date:headers[map.date]??null};
}

export function mapByName(headers,rule){
  const pos=name=>headers.indexOf(name);
  const map={keys:rule.keys.map(pos),amount:pos(rule.amount),date:rule.date==null?-1:pos(rule.date)};
  const ids=[...map.keys,map.amount,...(rule.date==null?[]:[map.date])];
  if(ids.includes(-1)||new Set(ids).size!==ids.length)return null;
  return map;
}

// The intersection of headers lets users combine reordered files without a positional join.
export function combine(parts,i,previous,t){
  if(!parts.length)return null;
  const selected=parts.map(f=>f.sheets[f.idx]);
  const headers=selected[0].headers.filter(h=>selected.every(s=>s.headers.includes(h)));
  if(headers.length<2)throw Error(t('同侧文件至少需要两个同名字段。请核对表头和工作表。','Files on one side need at least two common headers. Check the selected sheets.'));
  const total=selected.reduce((n,s)=>n+s.rows.length,0);
  if(total>100000)throw Error(t('合并后单侧超过 10 万行，请拆分批次。','Split this batch into at most 100,000 rows per side.'));
  const rows=[];
  selected.forEach((s,p)=>{
    const idx=headers.map(h=>s.headers.indexOf(h));
    const keep=idx.every((j,k)=>j===k);
    for(const row of s.rows) {
      rows.push({cells:keep?row.cells:idx.map(j=>row.cells[j]),line:row.line,file:parts[p].name,tab:s.name,source:p});
    }
  });
  const stored=previous&&describeMap(previous.headers,previous.map);
  const map=stored?mapByName(headers,stored):{...guess(headers,i),date:headers.findIndex(h=>/日期|时间|账期|date|paid at|created at|timestamp/i.test(h))};
  if(!map)throw Error(t('新表缺少已选字段。请先统一表头或清空后重新导入。','Missing a selected field. Align the headers or clear the batch before importing.'));
  return {parts,headers,rows,map};
}

export function batchDates(files){
  const months=new Set();
  const sides=files.map(f=>{
    if(!f)return [];
    return f.rows.map(row=>{
      const dateRaw=f.map.date>=0?row.cells[f.map.date]:'';
      const day=isoDay(dateRaw);
      if(day)months.add(day.slice(0,7));
      return {...row,day,dateRaw};
    });
  });
  return {sides,months:[...months].sort().reverse(),ready:files.every(f=>f&&f.map.date>=0)};
}

export function summarize(batch,files,period){
  const days=new Map(), excluded=[], sources=[], totals=[0,0];
  const inc=(a,b)=>{
    const n=a+b;
    return a==null||!Number.isSafeInteger(n)||Math.abs(n)>999999999999999?null:n;
  };
  const tables=batch.sides.map((side,i)=>{
    const rows=[];
    const audit=files[i].parts.map(part=>({side:i,file:part.name,tab:part.sheets[part.idx].name,all:0,included:0,other:0,badDate:0,badAmount:0,total:0}));
    sources.push(...audit);
    for(const row of side){
      const s=audit[row.source];
      s.all++;
      if(!row.day && files[i].map.date>=0){
        s.badDate++;
        if(period){excluded.push({side:i,row,key:files[i].map.keys.map(k=>row.cells[k]).join(' / '),amount:row.cells[files[i].map.amount]});continue}
      }
      if(period&&!row.day.startsWith(period+'-')){s.other++;continue}
      s.included++;rows.push(row);
      const v=cents(row.cells[files[i].map.amount]);
      const d=row.day||'';
      if(!days.has(d))days.set(d,{date:d,count:[0,0],amount:[0,0],invalid:0});
      const day=days.get(d);
      day.count[i]++;
      if(v==null){s.badAmount++;day.invalid++;continue}
      s.total=inc(s.total,v);totals[i]=inc(totals[i],v);day.amount[i]=inc(day.amount[i],v);
    }
    return {rows};
  });
  return {tables,totals,sources,excluded,days:Array.from(days.values()).sort((a,b)=>a.date.localeCompare(b.date)),
    badAmount:sources.reduce((a,b)=>a+b.badAmount,0),other:sources.reduce((a,b)=>a+b.other,0)};
}

export function demoParts(i){
  const matrix=i?samplePayments:sampleOrders;
  const head=[...matrix[0],i?'Payment date':'Order date'];
  const entries=matrix.slice(1).map((r,k)=>[...r,'2026-11-'+String(k+1).padStart(2,'0')]);
  const extra=i?[['SO-10502','East',120,'2026-12-01'],['SO-10503','North',190,'2026-12-02']]:
                [['SO-10502','East',120,'2026-12-01'],['SO-10503','North',200,'2026-12-02']];
  return [entries.slice(0,9),entries.slice(9).concat(extra)].map((rows,k)=>{
    const matrix=[head,...rows];
    return {name:(i?'payments':'orders')+'-0'+(k+1)+'.csv',idx:0,sheets:[{name:'CSV',...table(k?matrix.map(r=>[r[1],r[0],r[3],r[2]]):matrix)}]};
  });
}

export function addMonthlySheets(book,summary,period,types,t,result,labels,notes){
  const num=n=>n==null?null:n/100;
  const fmt='#,##0.00;[Red](#,##0.00);0.00';
  function add(title,headers,widths,rows,amounts){
    const ws=book.addWorksheet(title,{views:[{state:'frozen',ySplit:1}]});
    ws.columns=widths.map(width=>({width}));
    const head=ws.addRow(headers);head.height=27;
    head.eachCell(c=>{
      c.font={bold:true,color:{argb:'FFFFFFFF'}};
      c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF006F63'}};
      c.alignment={vertical:'middle',indent:1};
    });
    for(const row of rows){
      const r=ws.addRow(row);
      for(const j of amounts)r.getCell(j).numFmt=fmt;
      if(r.number%2===0)r.eachCell(c=>c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF0F7FA'}});
    }
    ws.autoFilter={from:{row:1,column:1},to:{row:1,column:headers.length}};
    return ws;
  }
  const summaryTab=book.worksheets[0];
  const label=period||t('全部日期','All dates');
  summaryTab.name=period?t('月报概览','Monthly summary'):t('批次概览','Batch summary');
  summaryTab.spliceRows(2,0,
    [t('期间','Period'),label],
    [t('订单原始金额合计','Gross order amounts'),num(summary.totals[0])],
    [t('收款原始金额合计','Gross payment amounts'),num(summary.totals[1])],
    [t('匹配率','Match rate'),result.rows.length?result.counts.match/result.rows.length:0],
    [t('待处理组数','Groups to review'),result.rows.length-result.counts.match],
    [t('统计口径','Basis'),t('按两侧各自日期筛选。原始合计含重复行，跳过无效金额，不代表实际欠款。','Each side uses its own date. Totals include duplicates and skip invalid amounts. Not receivables.')],
    [t('无效金额行数','Invalid amounts'),summary.badAmount],
    [t('期间外行数','Out-of-period rows'),summary.other],
    [t('日期不明未计入','Undated exclusions'),summary.excluded.length]);
  for(const r of [3,4])summaryTab.getCell('B'+r).numFmt=fmt;
  for(const r of [2,3,4])summaryTab.getRow(r).font={bold:true,color:{argb:'FF007462'}};
  summaryTab.getCell('B5').numFmt='0.0%';
  summaryTab.getCell('B7').alignment={wrapText:true};summaryTab.getRow(7).height=40;
  summaryTab.getColumn(1).width=32;
  summaryTab.pageSetup={orientation:'portrait',fitToPage:true,fitToHeight:1,fitToWidth:1};
  summaryTab.eachRow((row,n)=>{
    if(n===1)return;
    if(n!==7)row.height=n<=6?26:20;
    row.eachCell((c,j)=>{
      c.alignment={...c.alignment,vertical:'middle',horizontal:'left',indent:1};
      const key=n<=6;
      c.fill={type:'pattern',pattern:'solid',fgColor:{argb:key?(n===6?'FFFFF0D6':'FFE2F4F1'):(n%2===0?'FFF2F6FA':'FFFFFFFF')}};
      c.font={bold:key&&j===2,size:key?12:11,color:{argb:key&&n===6?'FF9B4801':'FF18394C'}};
    });
  });
  add(t('每日汇总','Daily totals'),t(['日期','订单行数','收款行数','订单原始合计','收款原始合计','无效金额行数'],['Date','Order rows','Payment rows','Gross orders','Gross payments','Invalid amounts']),
    [21,16,18,23,23,20],summary.days.map(d=>[d.date||t('日期不明','Undated'),...d.count,...d.amount.map(num),d.invalid]),[4,5]);
  add(t('文件清单','File audit'),t(['来源','文件名','工作表','导入行数','计入行数','其他月份','日期异常','计入的无效金额行数','原始金额合计'],['Side','File','Sheet','Total rows','Included','Other months','Invalid dates','Invalid amounts in scope','Gross amount']),
    [16,36,22,15,15,19,19,28,24],summary.sources.map(s=>[types[s.side],s.file,s.tab,s.all,s.included,s.other,s.badDate,s.badAmount,num(s.total)]),[9]);
  if(summary.excluded.length)add(t('日期异常','Date exceptions'),t(['来源','文件名','工作表','原记录序号','匹配键','原日期','原金额'],['Side','File','Sheet','Record','Key','Raw date','Raw amount']),
    [16,36,22,16,32,26,22],summary.excluded.map(x=>[types[x.side],x.row.file,x.row.tab,x.row.line,x.key,String(x.row.dateRaw??''),String(x.amount??'')]),[]);

  function* reviewRows(){
    for(const [i,r] of result.rows.entries()){
      if(r.status==='match')continue;
      yield [i+1,r.key,labels[r.status],num(r.a),num(r.b),num(r.delta),notes(r),'',''];
    }
  }
  const ws=add(t('待处理清单','Review queue'),t(['组号','匹配键','状态','订单金额','收款金额','差额','核查原因','处理人','处理备注'],['Group','Key','Status','Orders','Payments','Difference','Reason','Owner','Resolution']),
    [10,34,22,18,18,18,56,18,42],reviewRows(),[4,5,6]);
  ws.properties.tabColor={argb:'FFDE8D2B'};
  ws.pageSetup={orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:1'};
}

import {table,statuses} from './core.mjs';

function plain(v,format,keepTime=false){
  if(v==null) return '';
  if(v instanceof Date){
    const iso=v.toISOString();
    return keepTime&&!iso.endsWith('T00:00:00.000Z')?iso.replace('T',' ').replace(/(?:\.000)?Z$/,''):iso.slice(0,10);
  }
  if(typeof v==='number' && Number.isInteger(v) && /^0{2,30}$/.test(format||'')) return String(v).padStart(format.length,'0');
  if(typeof v!=='object') return v;
  if(v.richText) return v.richText.map(x=>x.text).join('');
  if(v.formula || v.sharedFormula) return plain(v.result,format,keepTime);
  if(v.error) return '';
  return v.text??'';
}
export async function readSheets(file,ExcelJS,Papa,t,studioMode=false){
  if(file.size>25*1024*1024) throw Error(t('文件超过 25 MB，请先拆分。','Split files larger than 25 MB.'));
  const buf=await file.arrayBuffer();
  const sheets=[];
  function add(name,rows){
    if(studioMode){
      const first=rows.findIndex(r=>r?.some(v=>v!=null&&String(v).trim()));
      if(first>=0){
        let max=0;
        for(const r of rows)if(r)max=Math.max(max,r.length);
        if(max>300)throw Error(t('超过 300 列','Over 300 columns'));
        rows[first].length=max;
      }
    }
    const data=table(rows);
    if(!data||!data.rows.length||data.headers.length<(studioMode?1:2)) return;
    if(data.rows.length>100000 || data.headers.length>300)
      throw Error(t('请拆分至每表 10 万行、300 列以内。','Split each sheet into at most 100,000 rows and 300 columns.'));
    sheets.push({name,...data});
  }
  if(/\.xlsx$/i.test(file.name)){
    const book=new ExcelJS.Workbook();
    await book.xlsx.load(buf);
    book.eachSheet(sheet=>{
      if(sheet.state==='hidden'||sheet.state==='veryHidden')return;
      const rows=[];
      sheet.eachRow((r,n)=>{
        let row=[];
        r.eachCell((cell,j)=>{
          if(j>300) throw Error(t('工作表超过 300 列。','Worksheet exceeds 300 columns.'));
          row[j-1]=plain(cell.value,cell.numFmt,studioMode);
        });
        rows[n-1]=row;
      });
      add(sheet.name,rows);
    });
  }else if(/\.(csv|tsv)$/i.test(file.name)){
    let str;
    const bytes=new Uint8Array(buf);
    try{
      const enc=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
      str=new TextDecoder(enc,{fatal:true}).decode(buf);
    }catch{str=new TextDecoder('gb18030',{fatal:true}).decode(buf)}
    const parsed=Papa.parse(str,{delimiter:/\.tsv$/i.test(file.name)?'\t':undefined,delimitersToGuess:[',','\t',';','|'],skipEmptyLines:false});
    if(parsed.errors.some(e=>!studioMode||e.code!=='UndetectableDelimiter')) throw Error(t('CSV 格式异常，请检查分隔符或引号。','Check your CSV delimiter and quotation marks.'));
    add('CSV',parsed.data);
  }else throw Error(t('仅支持 .xlsx、.csv 或 .tsv，旧版 .xls 请另存为 .xlsx。','Use .xlsx, .csv or .tsv. Save old .xls files as .xlsx first.'));
  if(!sheets.length) throw Error(studioMode?t('未找到有效工作表。请检查表头和数据行。','Include a header and at least one data row.'):t('未找到有效工作表。首行需含至少两列表头，下方需有数据。','Include two or more headers on the first row and at least one data row.'));
  return sheets;
}

export const colors={match:'08795F',diff:'B45309',left:'BC394C',right:'3054B6',dup:'7944B7',invalid:'79533A'};
export function report(ExcelJS, data, names, labels, notes, options,t){
  const book=new ExcelJS.Workbook();
  book.creator='SheetMatch';
  const mk=(name,head,widths)=>{
    const w=book.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});
    w.columns=widths.map(width=>({width}));
    const row=w.addRow(head);
    row.height=28;
    row.eachCell(c=>{
      c.font={bold:true,color:{argb:'FFFFFFFF'}};
      c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF193653'}};
      c.alignment={vertical:'middle',indent:1};
    });
    return w;
  };
  const summary=mk(t('概览','Summary'),[t('项目','Item'),t('内容','Value')],[30,78]);
  for(const pair of options) summary.addRow(pair);
  summary.addRow([t('对账组数','Groups'),data.rows.length]);
  for(const s of statuses)summary.addRow([labels[s],data.counts[s]]);
  const grid=mk(t('对账结果','Results'),[t('组号','Group'),t('匹配键','Key'),names[0],names[1],t('差额（收款减订单）','Paid minus order'),t('状态','Status'),t('说明','Explanation'),t('订单行数','Order rows'),t('收款行数','Payment rows')],[11,32,19,19,24,23,54,16,16]);
  const raw=mk(t('来源明细','Source rows'),[t('组号','Group'),t('来源','Source'),t('原记录序号','Record no.'),t('匹配键','Key'),t('原金额','Raw amount'),t('解析金额','Amount'),t('状态','Status'),t('文件名','File'),t('工作表','Sheet'),t('日期','Date')],[11,22,17,36,24,20,23,38,23,24]);
  const num=v=>v==null?null:v/100;
  const fmt='#,##0.00;[Red](#,##0.00);0.00';
  data.rows.forEach((item,i)=>{
    const {key,a,b,delta,status,sides}=item;
    const r=grid.addRow([i+1,key,num(a),num(b),num(delta),labels[status],notes(item),sides[0].length,sides[1].length]);
    for(const j of [3,4,5]) r.getCell(j).numFmt=fmt;
    r.getCell(6).font={bold:true,color:{argb:'FF'+colors[status]}};
    r.getCell(6).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+({match:'E2F7EF',diff:'FFF1D8',left:'FFE6EB',right:'E7EEFF',dup:'F2E9FF',invalid:'F2EDE7'})[status]}};
    sides.forEach((side,k)=>side.forEach(x=>{
      const rr=raw.addRow([i+1,names[k],x.line,x.key,String(x.raw??''),num(x.value),labels[status],x.file??'',x.tab??'',x.day||String(x.dateRaw??'')]);
      rr.getCell(6).numFmt=fmt;
    }));
  });
  grid.autoFilter='A1:I1';
  raw.autoFilter='A1:J1';
  return book;
}

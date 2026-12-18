import {newHeader} from './tools.mjs';
let pdfEngine;
export async function pdfRead(file,t,progress){
  if(file.size>25*1024*1024)throw Error(t('PDF 不可超过 25 MB','Maximum PDF size is 25 MB'));
  const moduleURL=id=>URL.createObjectURL(new Blob([Uint8Array.from(atob(document.getElementById(id).textContent),c=>c.charCodeAt(0))],{type:'text/javascript'}));
  if(!pdfEngine){
    const url=moduleURL('pdf-js');
    try{pdfEngine=await import(url)}finally{URL.revokeObjectURL(url)}
    pdfEngine.GlobalWorkerOptions.workerSrc=moduleURL('pdf-worker');
  }
  const task=pdfEngine.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
  const pages=[];
  try{
    const doc=await task.promise;
    if(doc.numPages>200)throw Error(t('请把 PDF 拆至 200 页以内','Split the PDF into at most 200 pages'));
    for(let n=1;n<=doc.numPages;n++){
      progress(n,doc.numPages);
      const page=await doc.getPage(n);
      const viewport=page.getViewport({scale:1});
      const txt=await page.getTextContent();
      const items=txt.items.filter(x=>x.str?.trim()).map(x=>{
        const [a,b,,,,]=x.transform;
        const [x0,y]=viewport.convertToViewportPoint(x.transform[4],x.transform[5]);
        return {x:x0,y,w:x.width,text:x.str.trim(),size:Math.hypot(a,b)};
      });
      pages.push({n,width:viewport.width,height:viewport.height,items});
      page.cleanup();
    }
    if(!pages.some(p=>p.items.length))throw Error(t('未找到文字层。扫描件请先做 OCR 再导入。','No text layer found. Use OCR on scans before importing.'));
    return pages;
  }finally{await task.destroy()}
}

export function pdfRows(pages,cfg,t=(a,b)=>b){
  const lines=[],missing=[];
  if(!(cfg.from>=1&&cfg.to>=cfg.from&&cfg.to<=pages.length&&Number.isInteger(cfg.from)&&Number.isInteger(cfg.to)))throw Error(t('请核对页码范围','Check page range'));
  if(!(Number(cfg.top)+Number(cfg.bottom)<100&&cfg.top>=0&&cfg.bottom>=0))throw Error(t('上下裁切范围不正确','Check top and bottom margins'));
  for(const page of pages.slice(cfg.from-1,cfg.to)){
    const sorted=page.items.filter(i=>i.y/page.height*100>=cfg.top&&i.y/page.height*100<=100-cfg.bottom).sort((a,b)=>a.y-b.y||a.x-b.x);
    if(!sorted.length)missing.push(page.n);
    const groups=[];
    for(const item of sorted){
      let g=groups.at(-1);
      if(!g||Math.abs(g.y-item.y)>cfg.dy){g={y:item.y,items:[]};groups.push(g)}
      g.items.push(item);
    }
    for(const g of groups){
      const spans=[];
      for(const i of g.items.sort((a,b)=>a.x-b.x)){
        const prev=spans.at(-1);
        if(!cfg.cuts.trim()&&prev&&i.x-prev.end<cfg.gap){
          prev.text+=(i.x>prev.end+1?' ':'')+i.text;prev.end=Math.max(prev.end,i.x+i.w);
        }else spans.push({...i,end:i.x+i.w});
      }
      lines.push({n:page.n,spans:spans.map(s=>({x:s.x/page.width*100,end:s.end/page.width*100,text:s.text}))});
    }
  }
  if(!lines.length)throw Error(t('未选到文字行。请调整页码和裁切比例。','No lines in this region. Adjust pages or margins.'));
  let cuts;
  if(cfg.cuts.trim()){
    cuts=cfg.cuts.split(/[,，]/).map(Number);
    if(cuts.some((x,i)=>!(x>0&&x<100)||i>0&&x<=cuts[i-1]))throw Error(t('分隔位置需在 0 至 100 之间递增','Enter increasing separator positions between 0 and 100'));
  }else{
    const count=new Map();
    for(const l of lines)if(l.spans.length>1)count.set(l.spans.length,1+(count.get(l.spans.length)||0));
    const width=[...count].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]||1;
    const ref=lines.filter(l=>l.spans.length===width);
    cuts=Array.from({length:width-1},(_,k)=>{
      const left=Math.max(...ref.map(l=>l.spans[k].end)),right=Math.min(...ref.map(l=>l.spans[k+1].x));
      const first=ref[0].spans;
      return left<right?(left+right)/2:(first[k].end+first[k+1].x)/2;
    });
  }
  if(cuts.length>299||lines.length>100000)throw Error(t('请缩小提取范围','Reduce the extraction range'));
  const matrix=lines.map(l=>{
    const vals=Array(cuts.length+1).fill('');
    for(const sp of l.spans){
      const k=cuts.filter(c=>sp.x>=c).length;
      vals[k]=(vals[k]+' '+sp.text).trim();
    }
    return vals;
  });
  const titles=cfg.header?matrix[0]:[];
  const headers=[];
  for(let i=0;i<=cuts.length;i++)headers.push(newHeader(headers,titles[i]||'Column '+(i+1)));
  if(cfg.page)headers.push(newHeader(headers,'_page'));
  const rows=[];
  matrix.forEach((row,i)=>{
    if(cfg.header&&(!i||row.every((v,j)=>v===titles[j])))return;
    rows.push(cfg.page?[...row,lines[i].n]:row);
  });
  return {headers,rows,missing,cuts};
}

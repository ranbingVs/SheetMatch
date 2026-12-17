export const statuses = ['match','diff','left','right','dup','invalid'];

// Fixed two-decimal, single-currency inputs. Never round a third decimal.
export function cents(raw) {
  if (raw == null || typeof raw === 'boolean') return null;
  if (typeof raw === 'number') {
    const n = Math.round(raw * 100);
    if (!Number.isSafeInteger(n) || Math.abs(n/100-raw)>1e-8 || Math.abs(n)>999999999999999) return null;
    return n;
  }
  let s = String(raw).trim();
  if (/^\(.+\)$/.test(s)) s = '-' + s.slice(1,-1).trim();
  s = s.replace(/^([+-]?)[￥¥$€£]\s*/, '$1');
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)) return null;
  let [whole, frac=''] = s.replace(/,/g,'').replace(/^[+-]/,'').split('.');
  let n = Number(whole)*100 + Number(frac.padEnd(2,'0'));
  if (!Number.isSafeInteger(n) || n>999999999999999) return null;
  return s.startsWith('-') ? -n : n;
}

export function money(n) {
  if (n == null) return '—';
  const a = Math.abs(n);
  return (n < 0 ? '−' : '') + Math.floor(a/100).toLocaleString('en-US') + '.' + String(a % 100).padStart(2,'0');
}

export function reconcile(sheets, maps, tolerance, fold) {
  const byId = new Map();
  const counts = Object.fromEntries(statuses.map(s=>[s,0]));
  sheets.forEach((sheet,i) => {
    const {keys,amount} = maps[i];
    for (const row of sheet.rows) {
      const parts = keys.map(k=> String(row.cells[k] ?? '').trim());
      const blank = parts.includes('');
      const id = blank ? i+'#'+(row.source??0)+'#'+row.line : JSON.stringify(fold?parts.map(s=>s.toLowerCase()):parts);
      let item = byId.get(id);
      if (!item) {
        item = {key:parts.map(x=>x||'∅').join(' / '), parts, sides:[[],[]], blank};
        byId.set(id,item);
      }
      const raw = row.cells[amount];
      item.sides[i].push({file:row.file,tab:row.tab,day:row.day,dateRaw:row.dateRaw,line:row.line, key:parts.join(' / '), raw, value:cents(raw)});
    }
  });
  const rows = Array.from(byId.values());
  for (const item of rows) {
    const [a,b] = item.sides;
    item.a = a.length===1 ? a[0].value : null;
    item.b = b.length===1 ? b[0].value : null;
    item.delta = item.a == null || item.b == null ? null : item.b - item.a;
    item.badAmount = item.sides.some(side=>side.some(r=>r.value==null));
    item.status = item.blank ? 'invalid' : a.length>1 || b.length>1 ? 'dup' :
      item.badAmount ? 'invalid' : !a.length ? 'right' : !b.length ? 'left' :
      Math.abs(item.delta) <= tolerance ? 'match' : 'diff';
    counts[item.status]++;
    item.search = item.key.toLowerCase();
  }
  return {rows,counts};
}

export function table(matrix) {
  const nonempty = r=>r && r.some(v=>v!=null && String(v).trim()!=='');
  const pos = matrix.findIndex(nonempty);
  if (pos<0) return null;
  const seen = new Set();
  const headers = Array.from(matrix[pos],(v,i)=>{
    let text=String(v??'').trim()||'#'+(i+1);
    while(seen.has(text)) text+=' ('+(i+1)+')';
    seen.add(text);
    return text;
  });
  const rows = [];
  for(let i=pos+1;i<matrix.length;i++) {
    if(nonempty(matrix[i])) rows.push({line:i+1,cells:matrix[i]});
  }
  return {headers,rows};
}

export function guess(headers,i) {
  const find = re=>headers.findIndex(h=>re.test(h.toLowerCase().replace(/[\s_-]/g,'')));
  const k = find(/订单编号|订单号|单据号|交易号|商户单号|order(id|no|number|#)|reference|^id$|^编号$|invoice(id|no|number)/);
  const a = i ? find(/实收|收款金额|支付金额|到账|paid|received/) : find(/应收|订单金额|应付|total|due/);
  const b = a<0 ? find(/金额|合计|总价|总额|amount|price|total|payment|value|sales/) : a;
  return {keys:[k<0?0:k],amount:b>=0?b:Math.min(1,headers.length-1)};
}

export const sampleOrders = [
  ['Order ID','Store','Order total'],
  ['SO-10482','North',1280],['SO-10483','North',459.9],['SO-10484','East',799],
  ['SO-10485','West',325],['SO-10486','North',249.5],['SO-10487','East',1580],
  ['SO-10488','West',109.9],['SO-10489','North',360],['SO-10490','East',124],
  ['SO-10491','West',598],['SO-10492','North',268.88],['SO-10493','East',918],
  ['SO-10494','West',1250],['SO-10495','East',678.99],['SO-10496','North',798],
  ['SO-10497','East',128.6],['SO-10498','North',1350],['SO-10499','West',220]
];
export const samplePayments = [
  ['Order No.','Store','Amount paid'],
  ...sampleOrders.slice(1).filter((_,i)=>i!==2 && i!==12).map(([key,store,n],i)=>[key,store,i===1?429.9:i===6?380:i===9?268.89:n]),
  ['SO-10485','West',325],['SO-10500','East',540],['SO-10501','North',92.5]
];

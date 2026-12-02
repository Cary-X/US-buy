/* Indicator formulas operate on closed bars. Never execute user input as JavaScript. */
const indicatorCatalog = {};
const lengths = [5,9,10,14,20,26,50,200];
const avg = a => a.reduce((sum,x)=>sum+x,0)/a.length;
const finite = x => typeof x==='number'&&Number.isFinite(x);
const cleanNumber = x => Number.isFinite(x)?x:null;
const windowed = (values,n,fn) => values.map((_,i)=>{
 if(i<n-1)return null;
 const slice=values.slice(i-n+1,i+1);
 return slice.every(finite)?cleanNumber(fn(slice)):null;
});
const ema = (values,n) => {
 let previous=null, observations=0;
 return values.map(value=>{
  if(!finite(value))return null;
  previous=previous===null?value:previous+2/(n+1)*(value-previous);
  return ++observations>=n?previous:null;
 });
};
const seriesOf = (rows,column) => rows.map(r=>finite(r[column])?r[column]:null);
function trueRanges(rows) {
 return rows.map((r,i)=>Math.max(r[2]-r[3],i?Math.abs(r[2]-rows[i-1][4]):0,i?Math.abs(r[3]-rows[i-1][4]):0));
}
for(const n of lengths){
 const families={
  SMA:r=>windowed(seriesOf(r,4),n,avg),
  EMA:r=>ema(seriesOf(r,4),n),
  WMA:r=>windowed(seriesOf(r,4),n,a=>a.reduce((s,x,i)=>s+(i+1)*x,0)/(n*(n+1)/2)),
  ROC:r=>r.map((b,i)=>i>=n?(b[4]/r[i-n][4]-1)*100:null),
  RSI:r=>windowed(r.map((b,i)=>i?b[4]-r[i-1][4]:null),n,d=>{
   const up=avg(d.map(x=>Math.max(0,x))),down=avg(d.map(x=>Math.max(0,-x)));
   return !up&&!down?50:down===0?100:100-100/(1+up/down);
  }),
  ATR:r=>windowed(trueRanges(r),n,avg),
  STD:r=>windowed(seriesOf(r,4),n,a=>{const m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)));}),
  HIGH:r=>windowed(seriesOf(r,2),n,a=>Math.max(...a)),
  LOW:r=>windowed(seriesOf(r,3),n,a=>Math.min(...a)),
  VMA:r=>windowed(seriesOf(r,5),n,avg),
 };
 for(const [family,fn] of Object.entries(families)) indicatorCatalog[family+n]=fn;
}
Object.assign(indicatorCatalog,{
 HL2:r=>r.map(x=>(x[2]+x[3])/2),
 HLC3:r=>r.map(x=>(x[2]+x[3]+x[4])/3),
 OHLC4:r=>r.map(x=>(x[1]+x[2]+x[3]+x[4])/4),
 GAP:r=>r.map((x,i)=>i?(x[1]/r[i-1][4]-1)*100:null),
 RANGE:r=>r.map(x=>x[2]-x[3]),
 BODY:r=>r.map(x=>x[4]-x[1]),
 MACD:r=>{const c=seriesOf(r,4),fast=ema(c,12),slow=ema(c,26);return fast.map((x,i)=>fast[i]===null||slow[i]===null?null:x-slow[i]);},
 BBUP:r=>{const a=indicatorCatalog.SMA20(r),s=indicatorCatalog.STD20(r);return a.map((x,i)=>x===null?null:x+2*s[i]);},
 BBLOW:r=>{const a=indicatorCatalog.SMA20(r),s=indicatorCatalog.STD20(r);return a.map((x,i)=>x===null?null:x-2*s[i]);},
});

function parseIndicator(expression) {
 if(expression.length>200)throw Error('Formula is limited to 200 characters');
 const source=expression.toUpperCase().replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replace(/\s/g,'');
 const tokens=source.match(/\d*\.\d+|\d+|[A-Z][A-Z0-9]*|[()+*/-]/g)||[];
 if(!tokens.length||tokens.join('')!==source||tokens.length>100)throw Error('Invalid formula syntax');
 let cursor=0;
 const columns={OPEN:1,HIGH:2,LOW:3,CLOSE:4,VOLUME:5};
 function atom(){
  const token=tokens[cursor++];
  if(token==='('){
   const node=operator(0);
   if(tokens[cursor++]!==')')throw Error('Missing closing parenthesis');
   return node;
  }
  if(token==='-'||token==='+')return [token==='-'?'neg':'pos',atom()];
  if(token&&/^\d|^\./.test(token))return ['number',Number(token)];
  if(token&&(Object.hasOwn(indicatorCatalog,token)||Object.hasOwn(columns,token)))return ['series',token];
  throw Error('Unknown indicator or incomplete formula: '+(token||''));
 }
 const precedence={'+':1,'-':1,'*':2,'/':2};
 function operator(minimum){
  let node=atom();
  while((precedence[tokens[cursor]]||0)>minimum){
   const op=tokens[cursor++];
   node=[op,node,operator(precedence[op])];
  }
  return node;
 }
 const tree=operator(0);
 if(cursor!==tokens.length)throw Error('Unexpected formula token');
 return rows=>{
  const cache={};
  function compute([op,left,right],index){
   if(op==='number')return left;
   if(op==='series'){
    cache[left]??=Object.hasOwn(columns,left)?seriesOf(rows,columns[left]):indicatorCatalog[left](rows);
    return cache[left][index];
   }
   const a=compute(left,index);
   if(!finite(a))return null;
   if(op==='neg'||op==='pos')return op==='neg'?-a:a;
   const b=compute(right,index);
   if(!finite(b))return null;
   return cleanNumber(op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:a/b);
  }
  return rows.map((_,i)=>compute(tree,i));
 };
}

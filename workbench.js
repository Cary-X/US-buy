const drawingTools={none:'十字光标',line:'趋势线',ray:'射线',horizontal:'水平线',vertical:'垂直线',
 rectangle:'矩形',ellipse:'椭圆',arrow:'箭头',fib:'斐波那契回撤',channel:'平行通道',range:'区间测量',
 long:'多头仓位',short:'空头仓位',text:'文本标注'};
const extraFeatures={return5:'5 日收益',return20:'20 日收益',relative5:'相对 SPY 的 5 日收益',
 sma_gap:'偏离 20 日均线',volatility20:'20 日年化波动率'};
const readSettings=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const drawings=readSettings('desk-drawings',{});
const indicators=readSettings('desk-indicators',[]);
const board={data:[],active:null};
let replaySession=null, replayTimer=null, dragDrawing=null;

function parseSymbols(id,limit){
 const values=[...new Set($(id).value.toUpperCase().split(/[,，\s]+/).filter(Boolean))];
 if(!values.length||values.length>limit||values.some(s=>!/^[A-Z][A-Z0-9.-]{0,9}$/.test(s)))throw Error('Enter 1–'+limit+' valid stock tickers.');
 return values;
}
async function loadSeries(symbols){
 const data=[];
 for(let i=0;i<symbols.length;i+=4){
  const group=symbols.slice(i,i+4);
  const settled=await Promise.allSettled(group.map(symbol=>api('chart',{symbol})));
  settled.forEach((result,j)=>data.push(result.status==='fulfilled'?{symbol:group[j],...result.value}:
   {symbol:group[j],bars:[],error:result.reason.message}));
 }
 return data;
}
function extraction(entry,period){
 if(period==='D')return entry.bars;
 const groups=new Map();
 for(const row of entry.bars){
  const [day,o,h,l,c,v]=row,key=periodKey(day,period);
  if(!groups.has(key))groups.set(key,[key,o,h,l,c,finite(v)?v:null]);
  else{
   const bar=groups.get(key);
   bar[2]=Math.max(bar[2],h);bar[3]=Math.min(bar[3],l);bar[4]=c;
   bar[5]=finite(v)&&finite(bar[5])?bar[5]+v:null;
  }
 }
 return [...groups.values()];
}
function seriesEntries(rows){
 return rows.map(([key,open,high,low,close])=>({key,open,high,low,close}));
}
function svgNode(tag,attributes,content=''){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
 if(content)node.textContent=content;
 return node;
}
function drawShapes(svg,key,preview,project){
 svg.replaceChildren();
 const list=drawings[key]||[];
 for(const shape of preview?[...list,preview]:list){
  const {kind,label}=shape;
  const [x,y]=shape.anchors?project(shape.anchors[0]):shape.a,[u,v]=shape.anchors?project(shape.anchors[1]):shape.b;
  const left=Math.min(x,u),top=Math.min(y,v),w=Math.abs(u-x),h=Math.abs(v-y);
  const add=(tag,attrs,text)=>svg.append(svgNode(tag,{stroke:'currentColor','stroke-width':1.6,'vector-effect':'non-scaling-stroke',fill:'none',...attrs},text));
  const line=(x1,y1,x2,y2)=>add('line',{x1,y1,x2,y2});
  const rect=(rx,ry,rw,rh,fill='currentColor')=>add('rect',{x:rx,y:ry,width:rw,height:rh,fill,'fill-opacity':.12});
  const annotation=(tx,ty,text)=>add('text',{x:tx,y:ty,fill:'currentColor',stroke:'none','font-size':38},text);
  if(kind==='text'){annotation(x,y,label);continue;}
  if(kind==='horizontal'){line(0,y,1000,y);continue;}
  if(kind==='vertical'){line(x,0,x,1000);continue;}
  if(kind==='rectangle'||kind==='range'){rect(left,top,w,h);if(kind==='range')annotation(left,top-8,label);continue;}
  if(kind==='ellipse'){add('ellipse',{cx:left+w/2,cy:top+h/2,rx:w/2,ry:h/2});continue;}
  if(kind==='fib'){
   for(const level of [0,.236,.382,.5,.618,.786,1]){line(left,y+(v-y)*level,left+w,y+(v-y)*level);annotation(left,y+(v-y)*level-5,String(level));}
   continue;
  }
  if(kind==='long'||kind==='short'){
   rect(left,top,w,h/2,kind==='long'?'#15956a':'#c04e60');
   rect(left,top+h/2,w,h/2,kind==='long'?'#c04e60':'#15956a');
   line(left,top+h/2,left+w,top+h/2);
   continue;
  }
  if(kind==='ray'){
   const dx=u-x,dy=v-y;
   const factor=Math.min(dx>0?(1000-x)/dx:dx<0?-x/dx:Infinity,dy>0?(1000-y)/dy:dy<0?-y/dy:Infinity);
   if(Number.isFinite(factor))line(x,y,x+dx*factor,y+dy*factor);
   continue;
  }
  line(x,y,u,v);
  if(kind==='channel')line(x,y+85,u,v+85);
  if(kind==='arrow'){
   const angle=Math.atan2(v-y,u-x);
   for(const offset of [-.52,.52])line(u,v,u-38*Math.cos(angle+offset),v-38*Math.sin(angle+offset));
  }
 }
}
function indicatorLines(canvas,rows){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(!width||!height)return;
 const scale=devicePixelRatio||1;
 canvas.width=width*scale;canvas.height=height*scale;
 const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
 const values=[];
 for(const [i,entry] of indicators.entries()){
  const series=(entry.formula?parseIndicator(entry.formula):indicatorCatalog[entry.name])(rows);
  const view=series.slice(-90),valid=view.filter(finite),color=palette[i%palette.length];
  if(valid.length){
   const bottom=Math.min(...valid),top=Math.max(...valid),span=top-bottom||1;
   ctx.strokeStyle=color;ctx.beginPath();
   let started=false;
   view.forEach((value,j)=>{
    if(!finite(value)){started=false;return;}
    const x=61+(j+.5)*(width-74)/view.length,y=height-12-((value-bottom)/span)*(height-24);
    if(started)ctx.lineTo(x,y);else{ctx.moveTo(x,y);started=true;}
   });
   ctx.stroke();
  }
  values.push({name:entry.name,series:view});
 }
 return values;
}
function displayIndicators(detail,values,index){
 detail.textContent=(values||[]).map(({name,series})=>{
  const value=series[index??series.length-1];
  return name+' '+(finite(value)?value.toFixed(3):'—');
 }).join(' · ');
}
function boardRender(){
 const root=$('chart-board');
 root.replaceChildren();
 const period=$('board-period').value;
 const cards=[];
 for(const entry of board.data){
  const card=document.createElement('article');
  card.className='panel';
  const title=document.createElement('h2');title.textContent=entry.symbol;
  card.append(title);
  root.append(card);
  if(!entry.bars.length){
   const note=document.createElement('p');note.textContent=entry.error||'此股票暂无本地历史行情。请绑定 API 或导入 CSV。';card.append(note);continue;
  }
  const rows=extraction(entry,period), view=rows.slice(-90), key=entry.symbol+'-'+period;
  const wrap=document.createElement('div');wrap.className='review-chart';
  const canvas=document.createElement('canvas');canvas.className='chart';
  const svg=svgNode('svg',{viewBox:'0 0 1000 1000',preserveAspectRatio:'none','aria-label':'Drawing surface'});
  const hair=document.createElement('div');hair.className='hair';hair.hidden=true;
  const horizontal=document.createElement('div');horizontal.className='hair-horizontal';horizontal.hidden=true;
  const detail=document.createElement('small');
  wrap.append(canvas,svg,hair,horizontal);card.append(wrap,detail);
  drawMarket(canvas,seriesEntries(view),'candles',detail);
  const indicatorCanvas=document.createElement('canvas'), indicatorDetail=document.createElement('small');
  let indicatorData;
  if(indicators.length){
   indicatorCanvas.className='chart indicator-panel';card.append(indicatorCanvas,indicatorDetail);
   indicatorData=indicatorLines(indicatorCanvas,rows);
   displayIndicators(indicatorDetail,indicatorData);
  }
  const high=Math.max(...view.map(r=>r[2])),low=Math.min(...view.map(r=>r[3]));
  const pad=Math.max((high-low)*.08,.01),priceSpan=high-low+2*pad;
  const priceY=price=>wrap.clientHeight-29-(price-low+pad)/priceSpan*(wrap.clientHeight-44);
  const days=rows.map(r=>r[0]), offset=rows.length-view.length;
  const intervalWidth=()=> (wrap.clientWidth-74)/view.length;
  const pointIndex=point=>(point[0]*wrap.clientWidth/1000-61)/intervalWidth();
  const anchor=point=>{
   const i=Math.max(0,Math.min(view.length-1,Math.floor(pointIndex(point))));
   return [view[i][0], low-pad+(wrap.clientHeight-29-point[1]*wrap.clientHeight/1000)*priceSpan/(wrap.clientHeight-44)];
  };
  const project=([day,price])=>{
   const i=days.findIndex(value=>value>=day);
   return [(61+((i<0?days.length:i)-offset+.5)*intervalWidth())*1000/wrap.clientWidth,priceY(price)*1000/wrap.clientHeight];
  };
  drawShapes(svg,key,null,project);
  const local={view,wrap,hair,horizontal,detail,indicatorDetail,indicatorData,priceY};
  cards.push(local);
  const position=event=>{const r=svg.getBoundingClientRect();return [(event.clientX-r.left)*1000/r.width,(event.clientY-r.top)*1000/r.height];};
  svg.onpointerdown=event=>{
   board.active=key;
   const kind=$('board-tool').value;
   if(kind==='none')return;
   const a=position(event);
   if(kind==='text'){
    const label=prompt(translate('文本标注'),'');
    if(label)saveDrawing(key,{kind,anchors:[anchor(a),anchor(a)],label:label.slice(0,120)},svg,project);
    return;
   }
   svg.setPointerCapture(event.pointerId);
   dragDrawing={kind,a,b:a,key};
  };
  svg.onpointermove=event=>{
   const point=position(event);
   if(dragDrawing?.key===key){dragDrawing.b=point;drawShapes(svg,key,dragDrawing,project);return;}
   const index=Math.floor(pointIndex(point));
   const day=view[index]?.[0];
   if(!day)return;
   for(const target of cards){
    if($('board-sync').value==='off'&&target!==local){target.hair.hidden=target.horizontal.hidden=true;continue;}
    const i=target.view.findIndex(row=>row[0]===day);
    target.hair.hidden=target.horizontal.hidden=i<0;
    if(i<0)continue;
    const row=target.view[i];
    target.hair.style.left=(61+(i+.5)*(target.wrap.clientWidth-74)/target.view.length)+'px';
    target.horizontal.style.top=(target===local?point[1]*wrap.clientHeight/1000:target.priceY(row[4]))+'px';
    target.detail.textContent=day+' · O '+money(row[1])+' H '+money(row[2])+' L '+money(row[3])+' C '+money(row[4]);
    if(indicators.length)displayIndicators(target.indicatorDetail,target.indicatorData,i);
   }
  };
  const finish=event=>{
   if(dragDrawing?.key!==key)return;
   const shape={kind:dragDrawing.kind,anchors:[anchor(dragDrawing.a),anchor(position(event))]};
   dragDrawing=null;
   if(shape.kind==='range'){
    shape.label=money(shape.anchors[1][1]-shape.anchors[0][1]);
   }
   saveDrawing(key,shape,svg,project);
  };
  svg.onpointerup=finish;
  svg.onpointercancel=()=>{dragDrawing=null;drawShapes(svg,key,null,project);};
 }
 translatePage();
}
function saveDrawing(key,shape,svg,project){
 (drawings[key]??=[]).push(shape);
 localStorage.setItem('desk-drawings',JSON.stringify(drawings));
 drawShapes(svg,key,null,project);
}
function renderIndicators(){
 $('indicator-active').replaceChildren();
 for(const [i,item] of indicators.entries()){
  const button=document.createElement('button');button.textContent=item.name+' ×';button.dataset.help='remove-indicator';
  button.onclick=()=>{indicators.splice(i,1);saveIndicators();};
  $('indicator-active').append(button);
 }
}
function saveIndicators(){
 localStorage.setItem('desk-indicators',JSON.stringify(indicators));
 renderIndicators();boardRender();
}

function addCondition(root,type,value={}){
 const row=document.createElement('div');row.className='rule-line';
 if(type==='alert'){
  row.innerHTML='<input class="condition-field" aria-label="股票代码" placeholder="NVDA"><select class="condition-op"><option value="above">达到或高于</option><option value="below">达到或低于</option></select><input class="condition-value" min=".01" type="number" step="any" aria-label="价格（USD）">';
  row.querySelector('.condition-field').value=value.symbol||selected||'';
 }else{
  row.innerHTML='<select class="condition-field">'+Object.entries(extraFeatures).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select><select class="condition-op">'+['>=','<=','>','<'].map(op=>'<option>'+escape(op)+'</option>').join('')+'</select><input class="condition-value" type="number" step="any" aria-label="%">';
  row.querySelector('.condition-field').value=value.feature||'return5';
 }
 row.querySelector('.condition-op').value=type==='alert'?value.direction||'above':value.op||'>=';
 row.querySelector('.condition-value').value=value.level??value.value??'';
 const remove=document.createElement('button');remove.textContent='移除';remove.dataset.help='remove-condition';remove.onclick=()=>row.remove();
 row.append(remove);root.append(row);translatePage();
}
function readConditions(id,type){
 return [...$(id).querySelectorAll('.rule-line')].map(row=>{
  const field=row.querySelector('.condition-field').value,op=row.querySelector('.condition-op').value;
  const value=row.querySelector('.condition-value').value;
  if(!value.trim())throw Error('Enter a threshold for each condition');
  return type==='alert'?{symbol:field,direction:op,level:Number(value)}:{feature:field,op,value:Number(value)};
 });
}
function setupRules(rules){
 for(const side of ['entry','exit']){
  const root=$(side+'-rules');root.replaceChildren();
  $(side+'-combine').value=rules?.[side].combine||'all';
  for(const row of rules?.[side].conditions||(side==='entry'?[{value:1}]:[]))addCondition(root,'rule',row);
 }
}
function renderValidation(result){
 if(!result)return;
 const pbo=result.pbo?pct(result.pbo.rate)+' ('+result.pbo.splits+')':'—';
 $('validation-summary').textContent='DSR '+pct(result.dsr)+' · '+translate('有效试验次数')+' '+result.trials+' · CSCV PBO '+pbo+' · '+translate('滚动模拟累计收益')+' '+pct(result.walk_total);
 $('cost-check').innerHTML=table(['单边成本（基点）','净收益','最大回撤','退出笔数'],result.cost.map(r=>
  '<tr>'+cells([r.bps.toFixed(1),pct(r.net),pct(r.drawdown),r.trades])+'</tr>'));
 $('walk-check').innerHTML=table(['训练窗口','测试窗口','入选策略','净收益','最大回撤'],result.walk.map(r=>
  '<tr>'+cells([r.train_start+' → '+r.train_end,r.start+' → '+r.end,labels[r.mode],pct(r.net),pct(r.drawdown)])+'</tr>'));
}
function replayFill(order,row,remainingCapacity,session){
 const [date,open,high,low,,volume]=row;
 let price=open;
 if(order.type==='limit'){
  if(order.side==='buy'?low>order.level:high<order.level)return 0;
  price=order.side==='buy'?Math.min(open,order.level):Math.max(open,order.level);
 }
 if(order.type==='stop'&&!order.activated){
  if(order.side==='buy'?high<order.level:low>order.level)return 0;
  price=order.side==='buy'?Math.max(open,order.level):Math.min(open,order.level);
  order.activated=true;
 }
 const costFactor=1+(order.side==='buy'?1:-1)*session.cost;
 const held=session.shares[order.symbol]||0;
 const funds=order.side==='buy'?session.cash/(price*costFactor):held;
 const shares=Math.min(order.remaining,funds,remainingCapacity,finite(volume)?volume*.01:Infinity);
 if(shares<=1e-9)return 0;
 session.cash+=(order.side==='buy'?-1:1)*price*shares*costFactor;
 session.shares[order.symbol]=held+(order.side==='buy'?shares:-shares);
 order.remaining-=shares;
 order.status=order.remaining<1e-9?'Filled':'Partial';
 session.fills.push({date,symbol:order.symbol,side:order.side,shares,price,cash:session.cash});
 return shares;
}
function nextReplay(){
 const replay=replaySession;
 if(!replay||replay.index+1>=replay.dates.length){pauseReplay();return;}
 const day=replay.dates[++replay.index],used={};
 for(const order of replay.orders){
  if(!['Working','Partial'].includes(order.status))continue;
  const row=replay.data[order.symbol].get(day);
  if(!row)continue;
  const available=finite(row[5])?Math.min(replay.cap,row[5]*.01):replay.cap;
  const quantity=replayFill(order,row,available-(used[order.symbol]||0),replay);
  used[order.symbol]=(used[order.symbol]||0)+quantity;
  if(order.tif==='DAY'&&order.status!=='Filled')order.status='Expired';
 }
 for(const [symbol,series] of Object.entries(replay.data)){
  if(series.has(day))replay.marks[symbol]=series.get(day)[4];
 }
 showReplay();
}
function pauseReplay(){
 if(replayTimer)clearInterval(replayTimer);
 replayTimer=null;$('replay-play').textContent='播放';translatePage();
}
function showReplay(){
 const replay=replaySession;if(!replay)return;
 const day=replay.dates[replay.index],symbol=$('replay-chart-symbol').value;
 const values=[...replay.data[symbol].values()].filter(r=>r[0]<=day).slice(-75);
 const equity=Object.entries(replay.shares).reduce((sum,[s,q])=>sum+q*replay.marks[s],replay.cash);
 $('replay-status').textContent=day+' · '+translate('现金')+' '+money(replay.cash)+' · '+translate('模拟估值')+' '+money(equity)+
  ' · '+Object.entries(replay.shares).filter(([,q])=>q>1e-9).map(([s,q])=>s+' '+q.toFixed(3)).join(', ');
 const detail=document.createElement('span');
 drawMarket($('replay-chart'),seriesEntries(values),'candles',detail);
 $('replay-orders').innerHTML=table(['股票','方向','订单类型','触发或限价','未成交数量','状态','操作'],replay.orders.map((o,i)=>
  '<tr>'+cells([o.symbol,o.side==='buy'?'买入':'卖出',o.type,money(o.level),o.remaining.toFixed(4),o.status,
   ['Working','Partial'].includes(o.status)?'<button data-cancel="'+i+'">取消挂单</button>':'—'])+'</tr>'));
 $('replay-fills').innerHTML=table(['成交日','股票','方向','数量','成交价','现金'],replay.fills.slice().reverse().map(f=>
  '<tr>'+cells([f.date,f.symbol,f.side==='buy'?'买入':'卖出',f.shares.toFixed(4),money(f.price),money(f.cash)])+'</tr>'));
 for(const button of $('replay-orders').querySelectorAll('[data-cancel]')){
  button.onclick=()=>{replay.orders[Number(button.dataset.cancel)].status='Cancelled';showReplay();};
 }
 $('replay-step').disabled=replay.index+1>=replay.dates.length;
 translatePage();
}
function setupWorkbench(){
 $('board-tool').innerHTML=Object.entries(drawingTools).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('');
 $('indicator-select').innerHTML=Object.keys(indicatorCatalog).map(name=>'<option>'+name+'</option>').join('');
 addCondition($('alert-terms'),'alert');
 $('alert-more').onclick=()=>{
  if($('alert-terms').children.length<5)addCondition($('alert-terms'),'alert');
 };
 action('alert-create',()=>change('alert_add',{conditions:readConditions('alert-terms','alert'),
  combine:$('alert-combine').value,channel:$('alert-channel').value}));
 action('destination-save',async()=>{
  await change('destination',{kind:$('destination-kind').value,url:$('destination-url').value,target:$('destination-chat').value});
  $('destination-url').value='';$('destination-chat').value='';
 });
 action('destination-remove',()=>change('destination',{kind:$('destination-kind').value,remove:true}));
 for(const side of ['entry','exit']){
  $(side+'-add').onclick=()=>{
   const root=$(side+'-rules');
   if(root.children.length<8)addCondition(root,'rule');
  };
 }
 action('rules-save',async()=>{
  const rule=side=>({combine:$(side+'-combine').value,conditions:readConditions(side+'-rules','rule')});
  await change('rules',{entry:rule('entry'),exit:rule('exit')});
  setupFields();
 });
 action('board-load',async()=>{
  board.data=await loadSeries(parseSymbols('board-symbols',16));boardRender();
 });
 $('board-period').onchange=boardRender;
 $('board-undo').onclick=()=>{
  if(!board.active||!drawings[board.active]?.length)return;
  drawings[board.active].pop();localStorage.setItem('desk-drawings',JSON.stringify(drawings));boardRender();
 };
 action('indicator-add',()=>{
  const name=$('indicator-select').value;
  if(!indicators.some(i=>i.name===name))indicators.push({name});
  saveIndicators();
 });
 action('indicator-custom',()=>{
  const name=$('indicator-name').value.trim(),formula=$('indicator-expr').value;
  if(!name||name.length>32||indicators.some(i=>i.name===name))throw Error('Enter a unique indicator name, up to 32 characters');
  parseIndicator(formula);
  indicators.push({name,formula});saveIndicators();
 });
 renderIndicators();
 action('paper-submit',async()=>{
  await change('paper_submit',{symbol:selected,side:$('paper-side').value,kind:$('paper-kind').value,
   qty:$('paper-qty').value,level:$('paper-price').value,cap:$('paper-cap').value,note:$('trade-note').value});
  $('trade-note').value='';
 });
 action('replay-load',async()=>{
  const cap=Number($('replay-cap').value),start=$('replay-start').value,symbols=parseSymbols('replay-symbols',16);
  if(!Number.isFinite(cap)||cap<=0||!start)throw Error('Enter a start date and positive capacity');
  const history=await loadSeries(symbols),missing=history.filter(h=>!h.bars.length).map(h=>h.symbol);
  if(missing.length)throw Error('Missing historical bars: '+missing.join(', '));
  const data=Object.fromEntries(history.map(h=>[h.symbol,new Map(h.bars.map(r=>[r[0],r]))]));
  const dates=[...new Set(history.flatMap(h=>h.bars.map(r=>r[0])))].filter(d=>d>=start).sort();
  if(dates.length<2)throw Error('Select a start date with at least two available sessions');
  pauseReplay();
  replaySession={data,dates,index:0,cap,cash:state.cfg.capital,cost:state.cfg.cost/10000,orders:[],fills:[],shares:{},marks:{}};
  for(const id of ['replay-chart-symbol','replay-order-symbol'])$(id).innerHTML=symbols.map(s=>'<option>'+escape(s)+'</option>').join('');
  showReplay();
 });
 $('replay-step').onclick=nextReplay;
 $('replay-play').onclick=()=>{
  if(replayTimer){pauseReplay();return;}
  if(!replaySession)return;
  $('replay-play').textContent='暂停';translatePage();
  replayTimer=setInterval(nextReplay,550);
 };
 $('replay-chart-symbol').onchange=showReplay;
 action('replay-submit',()=>{
  if(!replaySession||replaySession.index+1>=replaySession.dates.length)throw Error('Start replay with at least one future session');
  const type=$('replay-kind').value,side=$('replay-side').value,symbol=$('replay-order-symbol').value;
  const remaining=Number($('replay-shares').value),level=type==='market'?null:Number($('replay-price').value);
  if(!Number.isFinite(remaining)||remaining<=0||(type!=='market'&&(!Number.isFinite(level)||level<=0)))throw Error('Invalid order quantity or price');
  if(side==='sell'&&(replaySession.shares[symbol]||0)<remaining-1e-9)throw Error('Sell quantity exceeds the replay position');
  replaySession.orders.push({symbol,side,type,remaining,level,tif:$('replay-tif').value,status:'Working'});
  showReplay();
 });
 const ticker=()=>parseSymbols('company-research-symbol',1)[0];
 action('season-run',async()=>{
  const result=await api('chart',{symbol:ticker()});
  if(!result.bars.length)throw Error('No historical data for seasonality');
  $('company-data').innerHTML=table(['月','样本数','平均月收益','正收益比例'],result.seasonal.map(m=>
   '<tr>'+cells([m.month,m.samples,pct(m.mean),pct(m.positive)])+'</tr>'));
 });
 action('earnings-run',async()=>{
  const result=await api('earnings',{symbol:ticker(),key:$('earnings-key').value});
  $('earnings-key').value='';
  $('company-data').innerHTML=table(['股票','报告日期','财季结束','EPS 预估','币种'],result.map(r=>
   '<tr>'+cells([escape(r.symbol),escape(r.reportDate),escape(r.fiscalDateEnding),escape(r.estimate),escape(r.currency)])+'</tr>'));
 });
 action('dividends-run',async()=>{
  const result=await api('dividends',{symbol:ticker()});
  $('company-data').innerHTML=table(['股票','除息日','支付日','每股金额'],result.map(r=>
   '<tr>'+cells([escape(r.symbol),escape(r.ex_date),escape(r.payable_date),money(r.rate??r.amount)])+'</tr>'));
 });
 window.addEventListener('resize',()=>{if(tab==='multichart')boardRender();if(tab==='replay')showReplay();});
}

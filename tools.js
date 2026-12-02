const researchTools = {
 screener: {widget:'screener', url:'https://www.tradingview.com/screener/', settings:{market:'america',defaultColumn:'overview',defaultScreen:'most_capitalized',showToolbar:true}},
 heatmap: {widget:'stock-heatmap', url:'https://www.tradingview.com/heatmap/stock/', settings:{dataSource:'SPX500',blockSize:'market_cap_basic',blockColor:'change',grouping:'sector',isZoomEnabled:true,hasSymbolTooltip:true}},
 calendar: {widget:'events', url:'https://www.tradingview.com/economic-calendar/', settings:{countryFilter:'us',importanceFilter:'-1,0,1'}},
 fundamentals: {widget:'financials', url:'https://www.tradingview.com/markets/stocks-usa/',settings:{displayMode:'regular',isTransparent:false}},
};
let researchFrameKey = '';

function renderResearch(state, instrument) {
 const query=$('scan-filter').value.trim().toUpperCase(), sort=$('scan-sort').value;
 const watch=state.watch.filter(w=>w.symbol.includes(query));
 watch.sort((a,b)=>sort==='spread'?(a.spread??Infinity)-(b.spread??Infinity):(b[sort]??-Infinity)-(a[sort]??-Infinity));
 $('scan-table').innerHTML=table(['股票','参考价','日涨跌','20 日涨跌','20 日年化波动率','报价价差'],watch.map(w=>
  '<tr><td><button data-chart-symbol="'+escape(w.symbol)+'">'+escape(w.symbol)+'</button></td>'+
  cells([money(w.price),pct(w.change),pct(w.month),pct(w.volatility),pct(w.spread)])+'</tr>'));
 for(const button of $('scan-table').querySelectorAll('button[data-chart-symbol]')){
  button.onclick=()=>{selected=button.dataset.chartSymbol;company=null;document.querySelector('[data-tab="desk"]').click();};
 }
 const kind=$('research-tool').value, tool=researchTools[kind], theme=document.documentElement.dataset.theme;
 const locale=document.documentElement.lang==='en'?'en':'zh_CN';
 const symbol=instrument?.exchange?instrument.exchange+':'+instrument.symbol:instrument?.symbol||'NVDA';
 const settings={...tool.settings,locale,colorTheme:theme,width:'100%',height:'100%'};
 if(kind==='fundamentals')settings.symbol=symbol;
 const key=tool.widget+JSON.stringify(settings);
 if(key===researchFrameKey)return;
 researchFrameKey=key;
 const iframe=document.createElement('iframe');
 iframe.title=tool.widget;
 iframe.width='100%';iframe.height='510';
 iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
 iframe.referrerPolicy='no-referrer';
 iframe.style.border='0';
 iframe.src='https://www.tradingview-widget.com/embed-widget/'+tool.widget+'/?locale='+locale+'#'+encodeURIComponent(JSON.stringify(settings));
 $('research-frame').replaceChildren(iframe);
 $('research-external').href=kind==='fundamentals'?'https://www.tradingview.com/symbols/'+encodeURIComponent(symbol.replace(':','-'))+'/financials-overview/':tool.url;
}

function realizedPnl(log) {
 const basis={};
 let total=0;
 for(const fill of log){
  if(fill.side==='buy')basis[fill.symbol]=fill.price;
  else if(fill.realized!=null||fill.symbol in basis){
   total+=fill.realized??(fill.price-basis[fill.symbol])*fill.qty;
   delete basis[fill.symbol];
  }
 }
 return total;
}

function renderPaperOrders(state,chosen){
 $('paper-submit').disabled=Boolean(pending||!state.connected||!chosen);
 $('paper-orders').innerHTML=table(['股票','方向','订单类型','触发或限价','未成交数量','状态','操作'],state.account.orders.slice().reverse().map(o=>
  '<tr>'+cells([escape(o.symbol),o.side==='buy'?'买入':'卖出',o.kind,money(o.level),o.remaining.toFixed(4),o.status,
   ['Working','Partial'].includes(o.status)?'<button data-paper-cancel="'+escape(o.id)+'">取消挂单</button>':'—'])+'</tr>'));
 for(const button of $('paper-orders').querySelectorAll('[data-paper-cancel]')){
  button.onclick=async()=>{
   button.disabled=true;
   try{await change('paper_cancel',{id:button.dataset.paperCancel});}
   catch(error){$('notice').textContent=error.message;button.disabled=false;}
  };
 }
}

function renderRisk(state){
 const {account,watch}=state;
 const positions=Object.values(account.positions).map(p=>{
  const row=watch.find(w=>w.symbol===p.symbol);
  const quote=row?.quote;
  const price=p.pricing==='api'?quote?.bp:row?.price;
  const stale=p.pricing==='api'&&(!quote||Date.now()-Date.parse(quote.t)>60000);
  const marketValue=price==null?null:price*p.qty;
  return {...p,marketValue,stale,unrealized:marketValue==null?null:marketValue*(1-p.cost)-p.entry*p.qty};
 });
 const complete=positions.every(p=>p.marketValue!=null);
 const gross=complete?positions.reduce((sum,p)=>sum+p.marketValue,0):null;
 const equity=gross==null?null:gross+account.cash;
 const unrealized=complete?positions.reduce((sum,p)=>sum+p.unrealized,0):null;
 const concentration=equity&&positions.length?Math.max(...positions.map(p=>p.marketValue))/equity:equity?0:null;
 $('risk-cards').innerHTML=[['已实现盈亏',money(realizedPnl(account.log))],['未实现盈亏',money(unrealized)],['最大单股权重',pct(concentration)]]
  .map(([label,value])=>'<div class="panel"><small>'+label+'</small><div class="big">'+value+'</div></div>').join('');
 const shock=Math.max(0,Math.min(100,Number($('risk-shock').value)||0))/100;
 $('risk-summary').textContent=translate('按当前报价估算')+' · '+translate('股价同步下跌')+' '+pct(shock)+' · '+translate('组合损失')+' '+money(gross==null?null:gross*shock)+
  (positions.some(p=>p.stale)?' · '+translate('部分报价已过期'):'');
 $('risk-table').innerHTML=table(['股票','市值','权重','未实现盈亏','止损价','报价状态'],positions.map(p=>'<tr>'+
  cells([escape(p.symbol),money(p.marketValue),pct(equity&&p.marketValue!=null?p.marketValue/equity:null),money(p.unrealized),money(p.stop),p.stale?'已过期':p.pricing==='demo'?'合成演示':'有效'])+'</tr>'));
 $('alert-status').textContent=state.connected?'运行期间按最新报价中间价检查。触发后记录在此。':'提醒可先保存。绑定行情 API 后开始检查。';
 $('destination-status').textContent=state.destinations.length?state.destinations.join(' · '):'未连接通知渠道';
 $('alert-table').innerHTML=table(['股票','触发条件','通知渠道','状态','触发价','时间（北京时间）','操作'],state.alerts.map(a=>'<tr>'+
  cells([escape(a.symbol),(a.conditions||[a]).map(term=>escape(term.symbol)+' '+(term.direction==='above'?'≥ ':'≤ ')+money(term.level)).join(a.combine==='any'?' OR ':' AND '),
         escape(a.channel||'local')+(a.delivery?' · '+escape(a.delivery):''),a.triggered?'已触发':'待触发',
         money(a.price),a.triggered?timeText(a.triggered):'—','<button data-alert="'+escape(a.id)+'">移除</button>'])+'</tr>'));
 for(const button of $('alert-table').querySelectorAll('button[data-alert]')){
  button.onclick=async()=>{
   button.disabled=true;
   try{await change('alert_delete',{id:button.dataset.alert});}
   catch(error){$('notice').textContent=error.message;button.disabled=false;}
  };
 }
}

function downloadCSV(name, data, keys) {
 const cell=value=>{
  const text=String(value??'');
  const safe=typeof value==='string'&&/^[\s\uFEFF]*[=+@-]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 const content=[keys.map(cell).join(','),...data.map(row=>keys.map(key=>cell(row[key])).join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/csv;charset=utf-8'}));
 const element=document.createElement('a');
 element.href=url;element.download=name;element.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

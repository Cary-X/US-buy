/* Market display is isolated in an iframe. Research charts use local OHLC data. */
const marketChart = {widget: "", key: "", loading: false, result: null, retryAt: 0};

function setupCompanySearch(api, select) {
 const input = document.getElementById('company-query'), list = document.getElementById('search-results');
 let version = 0, timer;
 function pick(item) {
  version++;
  input.value = item.symbol;
  list.hidden = true;
  select(item);
 }
 input.addEventListener('input', () => {
  clearTimeout(timer);
  const query = input.value.trim(), current = ++version;
  list.hidden = !query;
  list.textContent = '正在搜索…';
  translatePage();
  if (!query) return;
  timer = setTimeout(async () => {
   try {
    const matches = await api('search?q=' + encodeURIComponent(query));
    if (current !== version) return;
    list.replaceChildren();
    for (const item of matches) {
     const button = document.createElement('button');
     button.type = 'button';
     button.dataset.help = 'search-result';
     button.textContent = item.symbol + ' · ' + item.name;
     button.onclick = () => pick(item);
     list.append(button);
    }
    if (!matches.length) list.textContent = '没有匹配的公司。可直接输入股票代码。';
   } catch (error) {
    if (current === version) list.textContent = error.message;
   }
   translatePage();
  }, 250);
 });
 input.addEventListener('keydown', event => {
  if (event.key === 'Escape') list.hidden = true;
  if (!['Enter','ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const first = list.hidden ? null : list.querySelector('button');
  if (first) return event.key === 'Enter' ? first.click() : first.focus();
  const symbol = input.value.trim().toUpperCase();
  if (event.key === 'Enter' && /^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)) pick({symbol});
 });
 document.addEventListener('click', event => {
  if (!event.target.closest('.search')) list.hidden = true;
 });
}

function periodKey(day, period) {
 if (period === 'D') return day;
 if (period === 'M') return day.slice(0, 7);
 if (period === 'Y') return day.slice(0, 4);
 const monday = new Date(day + 'T00:00:00Z');
 monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
 return monday.toISOString().slice(0, 10);
}

function aggregateChart(rows, period) {
 const groups = new Map();
 for (const [day, open, high, low, close] of rows) {
  const key = periodKey(day, period);
  if (!groups.has(key)) groups.set(key, {key, open, high, low, close, values: []});
  const group = groups.get(key);
  group.high = Math.max(group.high, high);
  group.low = Math.min(group.low, low);
  group.close = close;
  group.values.push(...(period === 'D' ? [open, high, low, close] : [close]));
 }
 return [...groups.values()].slice(-({D:90,W:80,M:60,Y:15}[period]));
}

function quantile(values, p) {
 const position = (values.length - 1) * p;
 const lower = Math.floor(position);
 return values[lower] + (values[Math.ceil(position)] - values[lower]) * (position - lower);
}

function drawMarket(canvas, entries, kind, detail, average) {
 const width = canvas.clientWidth, height = canvas.clientHeight;
 if (!width || !height) return;
 const scale = devicePixelRatio || 1;
 canvas.width = width * scale;
 canvas.height = height * scale;
 const ctx = canvas.getContext('2d');
 ctx.scale(scale, scale);
 canvas.onpointermove = null;
 if (!entries.length) return;
 const css = getComputedStyle(document.documentElement);
 const color = key => css.getPropertyValue('--' + key).trim();
 const floor = Math.min(...entries.map(e => e.low)), ceiling = Math.max(...entries.map(e => e.high));
 const pad = Math.max((ceiling-floor)*.08, .01);
 const left = 61, right = width-13, top = 15, bottom = height-29;
 const step = (right-left)/entries.length, body = Math.min(22, step*.63);
 const x = i => left+step*(i+.5);
 const y = n => bottom-(n-floor+pad)/(ceiling-floor+2*pad)*(bottom-top);
 const fmt = n => '$'+n.toFixed(2);
 const text = (n, cx, cy) => ctx.fillText(n, cx, cy);
 ctx.font = '11px Segoe UI';
 for(let i=0;i<=4;i++){
  const n=floor-pad+(ceiling-floor+2*pad)*i/4;
  ctx.strokeStyle=color('line');ctx.fillStyle=color('muted');
  ctx.beginPath();ctx.moveTo(left,y(n));ctx.lineTo(right,y(n));ctx.stroke();
  text(fmt(n),3,y(n)+4);
 }
 text(entries[0].key,left,height-8);
 ctx.textAlign='right';text(entries.at(-1).key,right,height-8);ctx.textAlign='left';
 function line(x1,y1,x2,y2){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
 if(kind==='line'){
  ctx.strokeStyle=color('blue');ctx.lineWidth=2;ctx.beginPath();
  entries.forEach((e,i)=>i?ctx.lineTo(x(i),y(e.close)):ctx.moveTo(x(i),y(e.close)));
  if(entries.length===1)ctx.lineTo(x(0)+2,y(entries[0].close));
  ctx.stroke();
 }else entries.forEach((e,i)=>{
  const px=x(i);
  if(kind==='candles'){
   ctx.strokeStyle=ctx.fillStyle=color(e.close>=e.open?'green':'red');
   line(px,y(e.high),px,y(e.low));
   ctx.fillRect(px-body/2,y(Math.max(e.open,e.close)),body,Math.max(1,Math.abs(y(e.open)-y(e.close))));
  }else{
   const data=e.values.sort((a,b)=>a-b);
   const [lo,q1,mid,q3,hi]=[0,.25,.5,.75,1].map(p=>quantile(data,p));
   e.box=[lo,q1,mid,q3,hi];
   ctx.strokeStyle=color('blue');
   line(px,y(lo),px,y(q1));line(px,y(q3),px,y(hi));
   line(px-body/3,y(lo),px+body/3,y(lo));line(px-body/3,y(hi),px+body/3,y(hi));
   ctx.strokeRect(px-body/2,y(q3),body,Math.max(1,y(q1)-y(q3)));
   line(px-body/2,y(mid),px+body/2,y(mid));
  }
 });
 if(average && kind!=='box' && entries.length>=average){
  ctx.beginPath();ctx.strokeStyle='#ad7819';ctx.lineWidth=1.6;
  for(let i=average-1;i<entries.length;i++){
   const sum=entries.slice(i-average+1,i+1).reduce((total,e)=>total+e.close,0);
   if(i===average-1)ctx.moveTo(x(i),y(sum/average));else ctx.lineTo(x(i),y(sum/average));
  }
  ctx.stroke();
 }
 const describe=e=>{
  detail.textContent=e.key+' · '+(kind==='box'
    ? ['Min','Q1','Median','Q3','Max'].map((label,i)=>label+' '+fmt(e.box[i])).join('  ·  ')
    : ['O','H','L','C'].map((label,i)=>label+' '+fmt([e.open,e.high,e.low,e.close][i])).join('  ·  '));
 };
 describe(entries.at(-1));
 canvas.onpointermove=event=>{
  const index=Math.floor((event.offsetX-left)/step);
  if(entries[index]) describe(entries[index]);
 };
}

function updateMarketChart(company, state, api) {
 const frame = document.getElementById('market-frame'), canvas = document.getElementById('native-chart');
 const kind = document.getElementById('chart-kind').value, period = document.getElementById('chart-period').value;
 const detail = document.getElementById('chart-detail'), source = document.getElementById('chart-source');
 frame.hidden = kind !== 'market';
 canvas.hidden = kind === 'market';
 document.getElementById('chart-overlays').hidden=kind==='market';
 document.getElementById('chart-average').disabled=kind==='box';
 if(kind === 'market') {
  const theme=document.documentElement.dataset.theme, locale=document.documentElement.lang==='en'?'en':'zh_CN';
  const symbol=company.exchange ? company.exchange+':'+company.symbol : company.symbol;
  const settings={symbol,theme,locale,interval:period==='Y'?'12M':period,timezone:'America/New_York',
                  style:'1',autosize:true,hide_side_toolbar:false,allow_symbol_change:false,withdateranges:true};
  const key=JSON.stringify(settings);
  if(marketChart.widget!==key){
   marketChart.widget=key;
   const widget=document.createElement('iframe');
   widget.id='market-widget';widget.title='TradingView market chart';
   widget.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
   widget.referrerPolicy='no-referrer';
   widget.src='https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale='+locale+'#'+encodeURIComponent(JSON.stringify({...settings,width:'100%',height:'100%'}));
   frame.replaceChildren(widget);
  }
  detail.textContent='';
  source.replaceChildren();
  const link=document.createElement('a');
  link.href='https://www.tradingview.com/';link.target='_blank';link.rel='noopener noreferrer';
  link.textContent='TradingView';
  source.append(link,' · 行情时效取决于交易所与权限');
  return;
 }
 const key=JSON.stringify([company.symbol,state.source,state.connected,state.feed,state.history_revision]);
 if(marketChart.key!==key){
  Object.assign(marketChart,{key,loading:false,result:null,retryAt:0});
 }
 if(!marketChart.result&&!marketChart.loading&&Date.now()>=marketChart.retryAt){
  marketChart.loading=true;
  api('chart',{symbol:company.symbol}).then(data=>{
   if(marketChart.key===key) marketChart.result=data;
  }).catch(error=>{
   if(marketChart.key===key){marketChart.result={bars:[],error:error.message};marketChart.retryAt=Date.now()+30000;}
  }).finally(()=>{
   if(marketChart.key===key){marketChart.loading=false;updateMarketChart(company,state,api);translatePage();}
  });
 }
 const result=marketChart.result;
 drawMarket(canvas,aggregateChart(result?.bars||[],period),kind,detail,Number(document.getElementById('chart-average').value));
 if(!result?.bars.length)detail.textContent=result?.error||(marketChart.loading?'正在加载历史行情…':'此股票暂无本地历史行情。请绑定 API 或导入 CSV。');
 source.textContent=(result?.bars.length?sources[result.source]+' · ':'')+
  (kind==='box'?(period==='D'?'箱线图基于当日 OHLC 四价，须线为最小值和最大值。':'箱线图基于周期内每日收盘价，须线为最小值和最大值。'):'');
}

/* Chinese source copy and English display strings shared by the local interface. */
const translations = new Map(`美股策略台|US Equities Desk
主导航|Main navigation
交易工作台|Market Desk
多图与指标|Multi-chart & Indicators
历史回放|Bar Replay
并排查看多只股票并同步定位。|Compare multiple stocks with synchronized tracking.
用逐根历史数据练习挂单和成交。|Practice orders and fills one historical bar at a time.
季节性、财报与股息|Seasonality, Earnings & Dividends
分析月度季节性|Analyze monthly seasonality
读取公司财报日历|Load company earnings calendar
读取现金股息历史|Load cash dividend history
公开财报日历|Public earnings calendar
多图工作区|Multi-chart workspace
同步十字光标|Synchronized crosshair
开启|On
绘图工具|Drawing tool
加载图表|Load charts
撤销最后绘图|Undo last drawing
最多 16 个图表。绘图按股票和周期保存在浏览器。|Up to 16 charts. Drawings are saved in this browser by symbol and interval.
指标目录|Indicator catalog
自定义指标名称|Custom indicator name
自定义公式|Custom formula
叠加指标|Add indicator
保存并叠加公式|Save and add formula
公式支持指标代码、数字和 +、−、×、÷、括号。各指标按独立范围绘制，同一面板显示原始数值。|Use indicator identifiers, numbers, arithmetic, and parentheses. Indicator lines use independent scales and retain their raw readouts.
十字光标|Crosshair
趋势线|Trend line
射线|Ray
水平线|Horizontal line
垂直线|Vertical line
矩形|Rectangle
椭圆|Ellipse
箭头|Arrow
斐波那契回撤|Fibonacci retracement
平行通道|Parallel channel
区间测量|Range measurement
多头仓位|Long position
空头仓位|Short position
文本标注|Text note
逐根历史回放|Step-by-step bar replay
首个可见交易日|First visible session
每根最多成交股数|Maximum shares per bar
图表股票|Chart symbol
开始新回放|Start new replay
前进一根|Next bar
播放|Play
暂停|Pause
订单最早在下一根 K 线成交。成交量可用时，同时限制为该根成交量的 1%。|Orders are eligible from the next bar. When volume is available, fills also cap at 1% of bar volume.
回放订单|Replay orders
报价模拟挂单|Quote-driven paper orders
使用当前选中的股票。订单只用提交之后的新报价。每条新报价的成交上限为模拟参数。|Uses the selected stock and quotes received after submission. The per-quote fill cap is a simulation setting.
每条报价最多成交股数|Maximum shares per quote
提交模拟挂单|Place paper order
模拟挂单|Paper order
订单类型|Order type
市价|Market
限价|Limit
止损单|Stop
触发或限价|Stop or limit price
有效期|Time in force
提交回放订单|Place replay order
未成交数量|Remaining shares
取消挂单|Cancel order
成交日|Fill date
条件组合|Condition match
全部满足|Match all
任一满足|Match any
通知渠道|Notification channel
本地|Local
添加条件|Add condition
通知连接|Notification connections
保存连接只配置目的地。提醒触发时才发送。连接凭据在重启后清除。|Saving a connection sets the destination. Messages are sent only when an alert triggers. Credentials clear on restart.
保存通知连接|Save notification connection
断开通知连接|Disconnect notification channel
未连接通知渠道|No notification channels connected
有效试验次数|Effective number of trials
自定义策略规则|Custom strategy rules
使用已结束日线计算百分比信号。通过入场规则后在下一根开盘模拟成交。退出规则与止盈止损共同作用。|Rules use completed daily bars and percent-based inputs. Entries fill at the next open. Exit rules run alongside take-profit and stop-loss.
入场条件|Entry matching
退出条件|Exit matching
入场规则|Entry rules
退出规则|Exit rules
加入入场条件|Add entry condition
加入退出条件|Add exit condition
保存策略规则|Save strategy rules
自定义规则|Custom rules
5 日收益|5-day return
20 日收益|20-day return
相对 SPY 的 5 日收益|5-day return minus SPY
偏离 20 日均线|Distance from 20-day SMA
量化验证|Quantitative validation
交易成本敏感性|Trading cost sensitivity
滚动样本外验证|Walk-forward validation
滚动模拟累计收益|Compounded walk-forward return
训练窗口|Training window
测试窗口|Test window
入选策略|Selected strategy
样本数|Samples
平均月收益|Mean monthly return
正收益比例|Positive months
报告日期|Report date
财季结束|Fiscal period end
EPS 预估|Estimated EPS
币种|Currency
除息日|Ex-dividend date
支付日|Pay date
每股金额|Amount per share
市场研究|Market Research
组合与提醒|Portfolio & Alerts
比较自选股、浏览市场与公司数据。|Compare your watchlist, browse the market, and research companies.
监控价格、资金敞口和模拟组合盈亏。|Monitor price levels, exposure, and paper portfolio performance.
自选股筛选器|Watchlist scanner
筛选股票代码|Filter tickers
筛选排序|Sort scanner
按 20 日涨跌|20-day return
按波动率|Volatility
按价差|Spread
按日涨跌|Daily return
参考价|Reference price
日涨跌|Daily move
20 日涨跌|20-day return
20 日年化波动率|20-day annualized volatility
报价价差|Quoted spread
市场工具|Market tools
美股全市场筛选|US stock screener
美股热力图|US market heatmap
美国经济日历|US economic calendar
当前股票财务数据|Selected company financials
在网站打开|Open on TradingView
组合敞口|Portfolio exposure
股价下跌压力（%）|Stock decline stress (%)
已实现盈亏|Realized P/L
未实现盈亏|Unrealized P/L
最大单股权重|Largest position weight
按当前报价估算|Based on latest available marks
股价同步下跌|Parallel stock decline
组合损失|Portfolio loss
部分报价已过期|Some marks are stale
市值|Market value
权重|Weight
止损价|Stop price
报价状态|Quote status
有效|Current
价格提醒|Price alerts
运行期间按最新报价中间价检查。触发后记录在此。|Checks the latest quote midpoint while the app is running. Triggered alerts are logged here.
提醒可先保存。绑定行情 API 后开始检查。|Alerts can be saved now and will be checked once a quote API is connected.
股票代码|Ticker
触发条件|Condition
达到或高于|At or above
达到或低于|At or below
价格（USD）|Price (USD)
创建提醒|Create alert
下载成交 CSV|Export fills CSV
下载回测交易 CSV|Export backtest trades CSV
触发价|Triggered price
操作|Action
移除|Remove
已触发|Triggered
待触发|Armed
交易备注|Trade note
可选|Optional
回测与未来情景|Backtests & Scenarios
外部事件|Market Events
策略与 API|Strategies & API
本地工作区|Local workspace
USD · 多股票组合 · 模拟账户|USD · US equities · Paper account
看行情、比较候选股并管理模拟持仓。|Discover stocks, compare signals, and manage your paper portfolio.
比较策略、观察回撤并测试资金底线。|Compare strategies, drawdowns, and downside scenarios.
检查新闻来源、重复标题和可用时点。|Review news sources, duplicates, and availability timestamps.
设定股票池、交易参数与数据连接。|Configure symbols, strategy parameters, and data connections.
浅色|Light
深色|Dark
价格走势|Price chart
加入自选|Add to watchlist
搜索公司名称或股票代码|Search companies or tickers
图表类型|Chart type
图表周期|Chart interval
移动均线|Moving average
关闭|Off
刷新历史行情|Refresh historical bars
市场 K 线|Market chart
数据 K 线|Data candles
收盘折线|Close line
箱线图|Box plot
日|Daily
周|Weekly
月|Monthly
年|Yearly
历史价格图|Historical price chart
自选股|Watchlist
模拟订单|Paper order ticket
模拟买入|Paper buy
模拟卖出|Paper sell
启用模拟自动止盈止损|Enable automated paper exits
停用模拟自动止盈止损|Disable automated paper exits
候选排序|Strategy signals
按最近已结束的日线计算。未过阈值时等待。|Signals use completed daily bars. Candidates below the threshold are skipped.
当前持仓|Open positions
模拟成交记录|Paper fills
模拟估值|Paper equity
可用模拟现金|Paper buying power
代码|Ticker
报价中间价 / 历史收盘|Quote midpoint / prior close
历史日涨跌|Prior daily move
报价时间（北京时间）|Quote time (Beijing)
已过期|Stale
买价|Ask
卖价|Bid
等待新报价|Waiting for a fresh quote
按合成收盘价模拟|Paper fill at synthetic close
请绑定 API 获取报价|Connect an API for executable paper quotes
入场|Entry
止盈|Target
止损|Stop
选定|Selected
单股投入最多|Max allocation
股票|Symbol
策略|Strategy
股数|Shares
入场价|Entry
估值参考价|Mark
信号|Signal
状态|Status
待核对事件|Review events
候选|Candidate
等待|Wait
时间（北京时间）|Time (Beijing)
方向|Side
成交价|Fill
数量|Quantity
现金|Cash
原因|Reason
买入|Buy
卖出|Sell
手动|Manual
跳空止损|Gap stop
双触及 · 按止损|Both crossed · stop assumed
到期|Time exit
实验参数|Experiment setup
固定轮动、动量、均值回归、相对 SPY 强弱、空仓与 SPY 持有使用相同区间。最后 40% 可作为预留评估段，避免反复用该区间选参数。|Compare strategies over the same dates. Reserve the last 40% for evaluation and keep it out of parameter selection.
起始日期|Start date
结束日期|End date
评估区间|Evaluation window
最后 40%|Last 40%
全部区间|Full range
未来情景年数|Scenario years
生存底线（本金 %）|Capital floor (% of initial)
额外账户冲击（%）|Additional portfolio shock (%)
运行历史回测与压力测试|Run backtest and stress test
历史权益曲线|Historical equity
历史回测权益|Backtest equity
未来压力情景|Forward stress scenarios
对回测账户收益做 10 交易日分块重采样，同时加入设定冲击。曲线为 300 条情景的第 5、50、95 百分位，不是未来价格预测。|Resamples strategy returns in 10-session blocks and applies the selected shock. Lines show the 5th, 50th, and 95th percentiles across 300 scenarios.
未来压力情景区间|Forward stress bands
历史交易流水|Historical trades
流水策略|Trade log strategy
净收益|Net return
最大回撤|Max drawdown
退出笔数|Exits
持仓过夜占比|Time invested
平均已平仓盈亏|Average closed P/L
起点|Start
跌破本金|Capital floor
的情景占比|breach rate
事件过滤覆盖|Event filter coverage
个股票交易日|symbol sessions
数据不足，无法运行压力测试。|Insufficient data to run stress scenarios.
入场日|Entry date
退出日|Exit date
退出价|Exit price
盈亏|P/L
事件来源与可用时间|Event sources and availability
相同日期与规范化标题仅计一次。转载、改写和反向解释仍需人工核对。已绑定的新闻接口可采集最新事件；历史事件可导入带可用时间的 JSON。|Identical normalized headlines on the same date are deduplicated. Import timestamped JSON events or fetch current stories from a connected news API.
抓取 API 新闻|Fetch API news
历史事件 JSON|Historical event JSON
导入事件|Import events
回测比较相对强弱与「相对强弱 + 事件后首个交易日跳过入场」。它检验新闻过滤是否有增益，适用股票和覆盖数会随数据源变化。|The comparison tests whether skipping the first session after an event improves the relative-strength strategy.
事件记录|Event log
已过滤重复记录|Duplicates filtered
条|items
原文|Source
历史导入|Historical import
API 采集|API capture
发布|Published
可用|Available
尚未采集事件。|No events collected.
策略与账户假设|Portfolio assumptions
按股票指定策略|Strategy by symbol
未单独指定的股票沿用默认策略。混合回测按轮动顺序在同一笔资金内分配。|Symbols inherit the default strategy unless overridden. Mixed backtests allocate from one shared cash balance.
保存策略|Save strategy
已开仓的模拟止盈止损按建仓时的设置执行。|Open paper positions keep the targets and stops set at entry.
行情 API 绑定|Market data connection
Alpaca Basic 免费提供 IEX 美股行情及历史数据，需要免费账户的 Key ID 和 Secret。IEX 只覆盖一个交易所。也可绑定使用同一接口格式的可信 HTTPS 服务。|Alpaca Basic provides free U.S. equity IEX quotes and historical bars with an account key and secret. IEX covers one exchange. Compatible HTTPS providers are also supported.
API 基地址|API base URL
行情覆盖|Feed
延迟 SIP|Delayed SIP
使用免费 Alpaca IEX|Use free Alpaca IEX
测试并绑定|Test and connect
解除绑定|Disconnect
历史起始日期|History start
历史结束日期|History end
下载自选股及 SPY 日线|Download watchlist and SPY daily bars
本地数据|Local data
CSV 首行格式|CSV headers
。导入统一拆股口径的数据，并包含 SPY。当前数据集|. Use consistently split-adjusted bars and include SPY. Current dataset
历史行情 CSV|Historical price CSV
导入行情|Import price history
加载合成演示数据|Load synthetic sample data
初始本金（USD）|Starting cash (USD)
最多同时持仓|Maximum open positions
单股投入上限（权益 %）|Allocation per stock (% of equity)
止盈（%）|Take profit (%)
止损（%）|Stop loss (%)
回测最长持有（交易日）|Backtest holding limit (sessions)
单边成本（基点）|One-way cost (bps)
同股再入场等待（交易日）|Re-entry wait (sessions)
最低信号（%）|Minimum signal (%)
默认策略|Default strategy
沿用默认|Use default
固定轮动|Fixed rotation
短期动量|Short-term momentum
均值回归|Mean reversion
相对 SPY 强弱|Relative strength vs. SPY
相对强弱 + 事件过滤|Relative strength + event filter
持有现金|Cash
SPY 买入持有|SPY buy and hold
按股票混合策略|Mixed strategies
未导入行情|No imported data
合成演示|Synthetic sample
导入历史|Imported history
API 历史|API history
暂无记录|No records
暂无图表数据|No chart data
请选择文件|Select a file
正在处理…|Working…
已完成|Done
正在搜索…|Searching…
没有匹配的公司。可直接输入股票代码。|No matching companies. Enter a ticker to open it directly.
行情时效取决于交易所与权限|Quote timing depends on exchange and entitlements
正在加载历史行情…|Loading historical prices…
此股票暂无本地历史行情。请绑定 API 或导入 CSV。|No historical bars for this symbol. Connect a data API or import a CSV.
箱线图基于当日 OHLC 四价，须线为最小值和最大值。|Daily boxes describe the four OHLC prices, with min–max whiskers.
箱线图基于周期内每日收盘价，须线为最小值和最大值。|Boxes summarize daily closes within each period, with min–max whiskers.`.split('\n').map(line=>line.split('|')));

const dynamicKeys = ['行情时效取决于交易所与权限','报价时间（北京时间）','的情景占比','事件过滤覆盖','个股票交易日','跌破本金','正在搜索…','已过滤重复记录','等待新报价','按合成收盘价模拟','请绑定 API 获取报价','合成演示','API 历史','未导入行情','导入历史','请选择文件','单股投入最多','已过期','历史导入','API 采集','可用','发布','止盈','止损','入场','选定','起点','买价','卖价','条'];
const originalText = new WeakMap(), originalAttributes = new WeakMap();
function translate(value) {
 if (document.documentElement.lang !== 'en') return value;
 const trimmed=value.trim();
 if (translations.has(trimmed)) return value.replace(trimmed,translations.get(trimmed));
 if (trimmed.startsWith('。导入统一拆股口径')) return value.replace(trimmed,translations.get(trimmed) || trimmed);
 return dynamicKeys.reduce((result,key)=>result.replaceAll(key,' '+translations.get(key)+' '),value)
  .replace(/(\d) 年/g,'$1 yr');
}
function translatePage(){
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(node.parentElement.closest('script,style,[data-user-text],#search-results button,#chart-title,#event-list strong'))continue;
  const previous=originalText.get(node);
  const original=previous?.last===node.data?previous.original:node.data;
  if(!/[\u3400-\u9fff]/.test(original))continue;
  node.data=translate(original);
  originalText.set(node,{original,last:node.data});
 }
 for(const el of document.querySelectorAll('[placeholder],[aria-label]')){
  const original=originalAttributes.get(el)||Object.fromEntries(['placeholder','aria-label'].filter(a=>el.hasAttribute(a)).map(a=>[a,el.getAttribute(a)]));
  originalAttributes.set(el,original);
  for(const [key,value] of Object.entries(original))el.setAttribute(key,translate(value));
 }
}
function setupLocale(render){
 const lang=document.getElementById('language'),theme=document.getElementById('theme');
 lang.value=localStorage.getItem('desk-language')==='zh-CN'?'zh-CN':'en';
 theme.value=localStorage.getItem('desk-theme')==='dark'?'dark':'light';
 const apply=()=>{
  document.documentElement.lang=lang.value;
  document.documentElement.dataset.theme=theme.value;
  document.title=lang.value==='en'?'US Equities Desk':'美股策略台';
  localStorage.setItem('desk-language',lang.value);
  localStorage.setItem('desk-theme',theme.value);
  render();
  translatePage();
 };
 lang.onchange=theme.onchange=apply;
 apply();
}

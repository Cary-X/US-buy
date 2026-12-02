/* Keep action help independent of the button label, which may change with state. */
const buttonHelp = {
 desk: ['Open charts, your watchlist, and the simulated order ticket.', '打开行情图、自选股和模拟下单面板。'],
 research: ['Open stock screening, company data, and market calendars.', '打开股票筛选、公司数据和市场日历。'],
 multichart: ['Compare up to 16 charts with synchronized tracking, indicators, and drawings.', '同时比较最多 16 张图表，使用同步光标、指标和绘图。'],
 replay: ['Practice placing orders as historical candles appear one at a time.', '逐根揭示历史 K 线，练习挂单和成交。'],
 risk: ['Review portfolio exposure and configure quote-triggered alerts.', '查看组合敞口，配置由行情触发的提醒。'],
 lab: ['Compare trading rules, run backtests, and review downside scenarios.', '比较交易规则，运行回测并查看下行压力情景。'],
 events: ['Review news and imported events with their availability timestamps.', '查看新闻、导入事件及其可用时间。'],
 settings: ['Configure the watchlist, position limits, strategies, and data connections.', '配置自选股、仓位上限、策略及数据连接。'],
 'add-symbol': ['Add the displayed company to your watchlist.', '将正在查看的公司加入自选股。'],
 'refresh-chart': ['Reload historical bars for this symbol from the current data source.', '从当前数据源重新读取这只股票的历史 K 线。'],
 buy: ['Simulate a buy for the selected stock using the configured allocation and available cash.', '按配置的仓位上限和可用现金，模拟买入当前股票。'],
 sell: ['Simulate selling the entire open position in the selected stock.', '模拟卖出当前股票的全部持仓。'],
 automation: ['Turn automatic paper exits at the position’s take-profit or stop-loss price on or off.', '启用或停用按持仓止盈价、止损价触发的模拟卖出。'],
 'paper-submit': ['Queue a simulated order for the selected stock. Only a later quote can fill it.', '为当前股票提交模拟挂单，仅使用提交后的新报价判断成交。'],
 'season-run': ['Summarize average returns and positive-month frequency by calendar month.', '按自然月份统计历史平均收益和上涨比例。'],
 'earnings-run': ['Fetch upcoming earnings dates for this ticker using an Alpha Vantage key.', '使用 Alpha Vantage 密钥查询该股票接下来预计公布财报的日期。'],
 'dividends-run': ['Read the stock’s cash dividend history through the connected Alpaca data API.', '通过已连接的 Alpaca 数据 API 读取该股的现金股息历史。'],
 'board-load': ['Load historical bars for up to 16 entered symbols and display them side by side.', '读取输入的最多 16 个股票代码的历史行情，并排显示。'],
 'board-undo': ['Remove the most recent drawing from the last chart you interacted with.', '移除最近操作的那张图表上的最后一笔绘图。'],
 'indicator-add': ['Add the selected indicator preset to the chart workspace.', '将选定的指标预设添加到图表工作区。'],
 'indicator-custom': ['Validate, save, and display the custom arithmetic indicator formula.', '检查并保存自定义算术公式，再将结果显示在图表上。'],
 'replay-load': ['Start a new replay with a fresh simulated balance and the selected start date.', '从设定日期开始新回放，并重置回放专用的模拟余额。'],
 'replay-step': ['Reveal the next session and process orders eligible on its bar.', '显示下一个交易日，并处理在该根 K 线上符合成交条件的订单。'],
 'replay-play': ['Start or pause automatic playback of historical bars.', '开始或暂停自动逐根播放历史 K 线。'],
 'replay-submit': ['Queue the replay order. It becomes eligible on the next available bar.', '提交回放挂单，最早在下一根可用 K 线上处理。'],
 'alert-more': ['Add one price condition. Each alert supports up to five.', '添加一条价格条件。每条提醒最多支持五个条件。'],
 'alert-create': ['Arm the alert with the selected conditions and notification channel.', '按所选条件和通知渠道启用价格提醒。'],
 'fills-export': ['Download a CSV of simulated fills, including any trade notes.', '下载模拟成交记录 CSV，包含已填写的交易备注。'],
 'destination-save': ['Configure the selected notification channel. Delivery starts when an alert triggers.', '保存所选通知渠道的连接信息，提醒触发后才会发送。'],
 'destination-remove': ['Remove the saved connection for the selected notification channel.', '解除当前所选通知渠道的连接。'],
 run: ['Run strategy comparisons and validation checks, then simulate downside scenarios.', '运行策略对照和量化验证，再模拟未来下行情景。'],
 'entry-add': ['Add a condition based on completed daily bars to the entry rule group.', '给入场规则组添加一条基于已结束日线的条件。'],
 'exit-add': ['Add a condition based on completed daily bars to the exit rule group.', '给退出规则组添加一条基于已结束日线的条件。'],
 'rules-save': ['Save the rule groups for backtests and make the entry group available in strategy settings.', '保存规则组用于回测，并将入场规则加入策略设置的可选项。'],
 'backtest-export': ['Download the trades for the selected backtest strategy as CSV.', '将当前选中的回测策略的逐笔交易导出为 CSV。'],
 news: ['Fetch the latest watchlist headlines from the connected news API.', '从已连接的新闻 API 获取自选股的最新消息。'],
 'events-import': ['Import the selected event JSON with publication and availability times.', '导入选中的事件 JSON，保留发布时间和可用时间。'],
 save: ['Apply the watchlist, strategy settings, and portfolio limits to future decisions.', '保存股票池、策略参数和组合上限，应用于之后的决策。'],
 free: ['Fill in the free Alpaca IEX connection settings. You still need an API key and secret.', '填入免费 Alpaca IEX 的连接设置，仍需提供 API Key 和 Secret。'],
 connect: ['Test the selected quote feed and bind it if the connection succeeds.', '测试所选行情接口，成功后绑定。'],
 disconnect: ['Disconnect the quote API and pause quote-driven fills and alerts.', '解除报价 API 绑定，暂停基于报价的模拟成交和提醒。'],
 history: ['Download daily price bars for the watchlist and SPY over the selected dates.', '下载选定日期范围内自选股及 SPY 的日线行情。'],
 'csv-import': ['Load the selected historical price CSV for research and replay.', '导入选定的历史行情 CSV，用于研究和逐根回放。'],
 demo: ['Load synthetic prices to try the tools without connecting to a data source.', '加载合成行情，无需绑定数据源即可体验功能。'],
 'search-result': ['Open this company’s chart.', '打开这家公司的图表。'],
 'remove-indicator': ['Remove this indicator from the chart workspace.', '从图表工作区移除这个指标。'],
 'remove-condition': ['Remove this condition from the current rule group.', '从当前规则组移除这一条条件。'],
 'cancel-order': ['Cancel the unfilled balance. Existing fills remain in the account history.', '取消尚未成交的部分，已成交的记录会保留。'],
 'remove-alert': ['Delete this alert and stop checking its conditions.', '删除这条提醒，并停止检查对应条件。'],
};

function helpKey(button) {
 if (button.id || button.dataset.tab || button.dataset.help) return button.id || button.dataset.tab || button.dataset.help;
 if (button.hasAttribute('data-chart-symbol')) return 'search-result';
 if (button.matches('[data-cancel], [data-paper-cancel]')) return 'cancel-order';
 if (button.hasAttribute('data-alert')) return 'remove-alert';
}

function installButtonHelp() {
 const tooltip = document.createElement('div');
 tooltip.id = 'button-tooltip';
 tooltip.setAttribute('role', 'tooltip');
 tooltip.hidden = true;
 document.body.append(tooltip);

 let hovered = null, focused = null, shown = null, timer;
 const anchor = target => target instanceof Element ? target.closest('button') : null;

 function hide() {
  clearTimeout(timer);
  if (shown) {
   const ids = (shown.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== tooltip.id);
   if (ids.length) shown.setAttribute('aria-describedby', ids.join(' '));
   else shown.removeAttribute('aria-describedby');
  }
  shown = null;
  tooltip.hidden = true;
 }

 function show(button) {
  const help = button && buttonHelp[helpKey(button)];
  if (!help || !button.isConnected || !button.getClientRects().length) return;
  shown = button;
  tooltip.textContent = help[document.documentElement.lang === 'zh-CN' ? 1 : 0];
  tooltip.hidden = false;
  const rect = button.getBoundingClientRect();
  const {offsetWidth: width, offsetHeight: height} = tooltip;
  const below = rect.bottom + height + 10 <= document.documentElement.clientHeight;
  const left = Math.max(8, Math.min(rect.left + (rect.width - width) / 2, document.documentElement.clientWidth - width - 8));
  const top = below ? rect.bottom + 6 : Math.max(8, rect.top - height - 6);
  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';
  const ids = new Set((button.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  ids.add(tooltip.id);
  button.setAttribute('aria-describedby', [...ids].join(' '));
 }

 function schedule(button, delay) {
  hide();
  if (button && buttonHelp[helpKey(button)]) timer = setTimeout(() => show(button), delay);
 }

 document.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return;
  const button = anchor(event.target);
  if (!button || button === hovered) return;
  hovered = button;
  schedule(button, 360);
 }, true);
 document.addEventListener('pointerout', event => {
  if (anchor(event.target) !== hovered || anchor(event.relatedTarget) === hovered) return;
  hovered = null;
  schedule(focused, 0);
 }, true);
 document.addEventListener('focusin', event => {
  const button = anchor(event.target);
  focused = button?.matches(':focus-visible') ? button : null;
  if (focused) schedule(focused, 0);
 });
 document.addEventListener('focusout', event => {
  if (anchor(event.target) !== focused) return;
  focused = null;
  schedule(hovered, 360);
 });
 document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
 document.addEventListener('pointerdown', hide, true);
 window.addEventListener('resize', hide);
 window.addEventListener('scroll', hide, true);
 new MutationObserver(() => {
  if (shown && !shown.isConnected) hide();
 }).observe(document.body, {childList: true, subtree: true});
}

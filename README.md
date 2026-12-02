# US-buy · 美股策略台

US-buy is a local U.S. equity research and paper-trading workstation. It includes company search, market charts, a synchronized multi-chart workspace, portfolio replay, simulated orders, price alerts, and strategy validation. The interface defaults to English and light mode, with Simplified Chinese and dark mode available. Hover over a button or focus it with the keyboard to see its action help.

## Quick start

Requires Python 3.11 or newer. No Python packages are needed.

```sh
git clone https://github.com/Cary-X/US-buy.git
cd US-buy
python app.py
```

Open [http://127.0.0.1:8877](http://127.0.0.1:8877). For an offline walkthrough, choose **Strategies & API → Load synthetic sample data**. For real historical research, import a daily OHLC CSV or connect Alpaca and download history for the watchlist and SPY. The TradingView market chart is available without an API key.

| Feature | Data or access |
| --- | --- |
| Market charts, stock screener, heatmap, financials, and economic calendar | TradingView embeds for display |
| Multi-chart analysis, indicators, replay, seasonality, and backtests | Imported history or Alpaca market data |
| Quote-driven alerts and paper orders | Connected Alpaca-compatible quote feed |
| Earnings and cash dividend history | Alpha Vantage and Alpaca corporate actions, respectively |

Trades are simulated locally. Native replay, backtests, and scenario results depend on data quality and execution assumptions. The server listens only on loopback. Local account history and imported data are stored in `workspace.json`, which Git ignores.

## 中文说明

在项目目录运行 `python app.py`，再打开 <http://127.0.0.1:8877>。需要 Python 3.11 或更新版本，仅使用标准库。服务只监听本机。如果端口被占用，运行 `$env:STOCK_PLAN_PORT='0'; python app.py` 并打开终端显示的地址。

## 看盘与图表

默认英文和浅色，可在右上角切换语言和主题。按公司名称或股票代码搜索 Nasdaq Trader 的美国证券目录，打开后可以加入自选。首次打开即加载交易所行情的 TradingView 市场图表，无需输入 API 密钥。图表的实际延迟取决于标的、交易所和使用权限。

用图表工具栏切换日、周、月、年以及市场图表、数据 K 线、收盘折线和箱线图。市场图表支持其内置图表工具。数据 K 线、收盘折线、箱线图使用已绑定行情 API 或已导入的历史数据。数据图层支持可选 SMA，箱线图日周期按四个 OHLC 价格汇总，其他周期按周期内每日收盘价汇总。须线表示最小值和最大值。部分周期可能尚未结束。

TradingView 嵌入行情仅供屏幕显示。回测和模拟订单使用独立的数据连接。无凭证时可以导入历史 CSV 做分析，或在设置中主动加载合成样本体验离线流程。

## 市场研究、组合与提醒

- 市场研究页可筛选自选股并按近 20 日收益、年化波动率、日涨跌和报价价差排序。全市场筛选、热力图、美国经济日历和当前股票财务数据可直接查看。
- 组合页按模拟账户成交记录和最新可用报价显示已实现盈亏、未实现盈亏、单股权重及同步下跌压力。过时报价会标出。压力值是持仓市值乘设定跌幅，未加入额外滑点。
- 价格提醒可组合最多五个股票价格条件，选择全部满足或任一满足。程序运行且绑定报价 API 时按新鲜报价中间价检查。每条提醒首次触发时写入本地记录，也可发往明确配置的通用 HTTPS Webhook、Discord 或 Telegram。通知连接只会在触发时发出请求，界面提交的地址或令牌保存在内存中，重启需重新配置。失败会留在提醒记录中，当前不会自动重发。
- 手动模拟订单可填写交易备注。模拟成交和回测交易都可导出为 CSV。
- 月度季节性按已完成月份的月末价格计算，表中包含样本数、平均收益和正收益比例。公司财报日历可用 Alpha Vantage 的 API 密钥或公开财报日历入口。现金股息历史使用 Alpaca 公司行动接口。SPY 对照和季节性均为价格口径，未加现金股息。

## 多图、公式与绘图

在「多图与指标」输入最多 16 个股票代码。已有历史数据或已绑定行情 API 时，可选日、周、月、年，并用同步十字光标按日期比较。可以加 89 个指标预设中的任意组合。预设涵盖移动均线、动量、简单 RSI、ATR、标准差、区间、均量等算法及不同窗口。也支持 `SMA20 - EMA20`、`CLOSE / SMA50 - 1` 这类算术公式。图上的指标线各自缩放，十字光标读数仍用原始单位。量价指标需要数据中包含成交量。

绘图工具包括趋势线、射线、水平线、垂直线、矩形、椭圆、箭头、斐波那契回撤、平行通道、区间测量、多头框、空头框和文本标注。绘图锚定日期和价格，并按股票、周期保存在当前浏览器。撤销只作用于最近选中的图。

## 挂单与逐根回放

「历史回放」加载多只美股的日线，依次揭示历史 K 线。市价、限价和止损单从提交后的下一根可用 K 线起处理。支持 DAY、GTC、撤单、队列以及部分成交。每根 K 线的容量上限可设置，成交量存在时额外使用其 1% 作为上限。回放使用独立的模拟余额，关闭页面会结束当前回放。导入 CSV 可附加 `volume` 列。

工作台的「报价模拟挂单」使用新到的报价处理市价、限价和止损模拟单。采用配置的每报价成交容量，按账户可用现金、仓位上限和可卖数量执行。挂单在本地持久化，API 断开时暂停；重连后，未撤销的挂单继续等待新报价。报价模拟和 K 线回放都不能还原交易所真实排队、盘中路径和深度。

## 自定义规则与量化验证

内置入场策略包括固定轮动、五日动量、均值回归、相对 SPY 强弱和带事件过滤的相对强弱。支持按股票混用策略，并以现金与 SPY 买入持有作对照。默认采用相对 SPY 强弱筛选，模拟本金为 100 美元，最多同时持有三只，单股投入上限为权益的 33%。回测默认止盈 +2%、止损 −3%、最长持有五个交易日。

在「回测与未来情景」给买入和退出分别建立规则组，可选全部满足或任一满足。阈值单位为百分比，可使用五日收益、二十日收益、相对 SPY 收益、均线偏离和年化波动率。保存后可在回测中直接比较，也可在策略设置里指定为个股的入场规则。

每次回测自动计算 0、1、2、3 倍成本下的结果。在滚动验证中，每个训练段按收益和回撤选策略，再用后续测试段模拟。CSCV 使用六块日收益作对称分割，显示训练最优策略在测试中低于中位线的比例。DSR 使用候选策略日频夏普的离散度、有效试验次数及偏度、峰度作估计。有效试验次数应包含被尝试过的配置，并反映候选之间的依赖；样本不足或收益退化时指标显示为空。分块 Bootstrap 另用于情景压力测试。这些结果是模型检验，不代表未来收益或统计保证。

## 使用流程

1. 在「策略与 API」保存股票池和策略参数。新工作区默认本金 100 美元，最多同时持有三只，每只投入上限为账户权益的 33%。可把持仓上限设为 1、投入上限设为 100%，复现单股轮动。每只股票可沿用默认策略或单独配置入场信号，同一个模拟账户共享现金。旧单仓工作区会保留原有上限。
2. 导入拆股口径一致的日线 CSV，或绑定 Alpaca 行情 API 后下载历史。股票池和 SPY 都需要覆盖相同研究周期。CSV 表头为 `symbol,date,open,high,low,close`，日期用 `YYYY-MM-DD`。数据文件来自可信供应商，导入前应核对缺日、复权和停牌。
3. 在「回测与未来情景」设置区间，运行对照组和压力测试。保留一段从未用于选择策略和阈值的最终观察期。
4. 在交易台点击模拟买卖。绑定成功后后台约每 5 秒请求最新报价，行情超过 60 秒暂停模拟成交。启用自动止盈止损后，进程运行期间会按买一价检查并模拟退出，入场由用户选择。

API 字段使用 Alpaca 格式。选择「使用免费 Alpaca IEX」，输入 Alpaca Basic 账户的 Key ID 和 Secret 后测试绑定，再点击下载日线。IEX 实时报价仅覆盖一个交易所。也可在启动进程前设置 `STOCK_PLAN_ALPACA_KEY` 和 `STOCK_PLAN_ALPACA_SECRET`，让程序自动连接 IEX。自定义基址必须实现对应的日线、最新报价及新闻接口。账户、记录和导入数据保存在本地 `workspace.json`，界面提交的连接密钥只在内存中。若以 API 报价建仓后退出程序，重启应重新绑定原来的行情源后再平仓。成交是本机模拟记录，不发送给券商。

## 研究口径

- 同一资金池逐日回放，前一日及更早的收盘价形成信号，下一个可交易时点按开盘价进入。组合模式允许多只持仓，同一日卖出的现金从下一交易日的入场开始使用。等待期在组合模式里按股票计算，单仓模式里按账户计算。混合策略按轮动顺序填充合格候选，避免直接比较不同信号的原始分数。现金和 SPY 持有是对照。日线同一根同时触及两条线时按止损处理，开盘跳空优先。成本按单边基点扣除，期末未平仓按扣除预计退出成本的价值计入曲线。
- 日线无法验证委托排队、盘内成交顺序或流动性。回测是按价格触及模拟全额成交。SPY 持有为价格口径，未另计股息。实时报价也是快照轮询，可能错过两次轮询之间的冲击，模拟单按买卖报价加设定成本成交。真实交易前需要更细粒度行情、券商回报与交易时段、碎股、结算规则的独立验证。
- 未来路径从历史策略账户日收益中抽取连续十日区块，并在路径中段加一次可配置冲击。它只回答在这些假设下财富路径会怎样波动。采样依赖所选历史阶段，无法推断未见过的危机发生率。

## 外部信息会不会放大噪声？

会。常见来源包括转载被重复计票、市场价格已反映公告、事后回填修订值，以及尝试许多信号后只保留最好看的回测。新闻在不同状态下可能增加波动，也可能提供可验证的新信息。第一版把新闻当作待检验的风险过滤条件，在相同区间和成本下比较有、无过滤的相对强弱策略。

绑定 API 后后台约每五分钟尝试拉取新闻，界面也提供手动抓取。保存原来源、关联股票、发布时间和可用时间，按发布日期和规范化标题过滤重复记录。历史导入是 JSON 数组，例如：

```json
[
  {
    "headline": "公司发布季度财报",
    "symbols": ["NVDA"],
    "source": "Company IR",
    "created_at": "2024-05-22T20:10:00Z",
    "available_at": "2024-05-22T20:11:00Z"
  }
]
```

策略保守地从可用日期之后第一个 SPY 交易日进行过滤。首次历史导入应使用可证明的当时可用时间，新闻接口刚收到的旧文章以实际收到时间为准。有同主题改写时，当前标题去重仍可能遗漏。进一步判断信息价值，需要比较原始公告、市场预期、政策状态、产业敞口和反向解释，并使用新增信息和成交表现做样本外检验。历史样本太少时，应保留“证据不足”的结论。

当参数只在少数股票或个别年份有效、提高成本后优势消失、或者回撤恶化，优先保留空仓和简单基准。将通过新样本检验的策略人工切换到模拟盘，再比较历史模拟与前瞻记录。当前版本的候选排序是可解释的行情规则，外部事件过滤在离线对照中检验。

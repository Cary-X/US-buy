"""Local, paper-only US equity research console. Python standard library."""

import csv
import io
import json
import math
import os
import re
import secrets
import threading
import time
from statistics import pstdev
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

from research import FEATURES, MODES, OPERATORS, SYMBOLS, candidates, demo, read_bars, replay, stress
from validation import seasonality, validate

ROOT = Path(__file__).resolve().parent
STATE = ROOT / "workspace.json"
ALPACA = "https://data.alpaca.markets"
TOKEN = secrets.token_urlsafe(24)
LOCK = threading.RLock()
CONFIG = dict(capital=100, exposure=33, max_positions=3, target=2, stop=3, days=5, cost=10, cooldown=0,
              threshold=.5, symbols=list(SYMBOLS[:-1]), mode="relative", strategy_map={}, rules=None)
local = dict(cfg=CONFIG, source="none", account=None, news=[], duplicates=0, alerts=[])
if STATE.exists():
    local.update(json.loads(STATE.read_text(encoding="utf-8")))
    saved_cfg = local["cfg"]
    local["cfg"] = {**CONFIG, "max_positions": 1, **saved_cfg}
bars = local.pop("bars", {})
default_key = os.environ.get("STOCK_PLAN_ALPACA_KEY", "")
default_secret = os.environ.get("STOCK_PLAN_ALPACA_SECRET", "")
connection = (dict(url=ALPACA, key=default_key, secret=default_secret, feed="iex")
              if default_key and default_secret else None)
quotes = {}
status = ""
destinations = {}
directory = []
directory_until = 0


def search_companies(query):
    global directory, directory_until
    query = query.strip().casefold()[:80]
    if not query:
        return []
    if time.monotonic() >= directory_until:
        listings = []
        venues = {"N": "NYSE", "A": "AMEX", "P": "AMEX", "Z": "CBOE", "V": "IEX"}
        failures = []
        for filename, field in (("nasdaqlisted", "Symbol"), ("otherlisted", "ACT Symbol")):
            try:
                url = f"https://www.nasdaqtrader.com/dynamic/symdir/{filename}.txt"
                with build_opener(NoRedirect()).open(url, timeout=6) as response:
                    rows = csv.DictReader(io.StringIO(response.read(4_000_000).decode("utf-8-sig", errors="replace")), delimiter="|")
                    for row in rows:
                        ticker = row[field]
                        if row.get("Test Issue") != "N" or not re.fullmatch(r"[A-Z][A-Z0-9.-]{0,9}", ticker):
                            continue
                        exchange = "NASDAQ" if field == "Symbol" else venues.get(row["Exchange"], row["Exchange"])
                        listings.append(dict(symbol=ticker, name=row["Security Name"], exchange=exchange))
            except OSError as error:
                failures.append(error)
        if listings:
            directory, directory_until = listings, time.monotonic() + (3600 if failures else 43200)
        elif not directory:
            raise ValueError("Company directory temporarily unavailable. You can still enter a ticker.")
    matches = [r for r in directory if query in r["symbol"].casefold() or query in r["name"].casefold()]
    matches.sort(key=lambda r: (r["symbol"].casefold() != query,
                                not r["symbol"].casefold().startswith(query),
                                not r["name"].casefold().startswith(query), r["symbol"]))
    return matches[:16]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def save():
    temp = STATE.with_suffix(".tmp")
    temp.write_text(json.dumps({**local, "bars": bars}, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    temp.replace(STATE)


def now():
    return datetime.now(timezone.utc)


def stamp(value):
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Timestamps must include a timezone")
    return parsed.astimezone(timezone.utc)


def request(conn, endpoint, **query):
    url = conn["url"].rstrip("/") + endpoint + "?" + urlencode(query)
    headers = {"Accept": "application/json"}
    if conn["key"]:
        headers.update({"APCA-API-KEY-ID": conn["key"], "APCA-API-SECRET-KEY": conn["secret"]})
    with build_opener(NoRedirect()).open(Request(url, headers=headers), timeout=8) as response:
        return json.loads(response.read(16_000_000))


def current_account():
    if local["account"] is None:
        local["account"] = dict(cash=local["cfg"]["capital"], positions={}, log=[], auto=False)
    account = local["account"]
    if "position" in account:
        old = account.pop("position")
        account["positions"] = {old["symbol"]: old} if old else {}
    account.setdefault("orders", [])
    return account


def market_quote(s):
    if connection:
        q = quotes.get(s)
        if not q or not -5 <= (now() - stamp(q["t"])).total_seconds() <= 60:
            raise ValueError("No executable quote newer than 60 seconds")
        bid, ask = float(q["bp"]), float(q["ap"])
        if not 0 < bid <= ask < math.inf:
            raise ValueError("Invalid bid/ask")
        return bid, ask
    if local["source"] != "demo":
        raise ValueError("Bind a quote API for paper orders using imported history")
    price = bars[s][max(bars[s])][3]
    return price, price


def notify_alert(alert_id, channel, condition_text, sent_at, dest):
    try:
        kind, url, target = dest
        message = f"US Equities Desk | {condition_text} | {sent_at}"
        payload = ({"content": message} if kind == "discord" else
                   {"chat_id": target, "text": message} if kind == "telegram" else
                   {"event": "price_alert", "id": alert_id, "message": message, "time": sent_at})
        req = Request(url, json.dumps(payload).encode(), {"Content-Type":"application/json"}, method="POST")
        with build_opener(NoRedirect()).open(req, timeout=8):
            delivery = "delivered"
    except (OSError, ValueError):
        delivery = "failed"
    with LOCK:
        for alert in local["alerts"]:
            if alert["id"] == alert_id and alert.get("channel") == channel:
                alert["delivery"] = delivery
                save()
                break


def alert_terms(alert):
    return alert.get("conditions") or [{k: alert[k] for k in ("symbol", "level", "direction")}]


def check_alerts():
    changed = False
    for alert in local["alerts"]:
        if alert["triggered"]:
            continue
        observations = []
        terms = alert_terms(alert)
        for term in terms:
            try:
                if not connection and term["symbol"] not in quotes:
                    continue
                q = quotes.get(term["symbol"])
                if not q or not -5 <= (now()-stamp(q["t"])).total_seconds() <= 60:
                    continue
                bid, ask = float(q["bp"]), float(q["ap"])
                if not 0 < bid <= ask < math.inf:
                    continue
                price = (bid + ask) / 2
                hit = price >= term["level"] if term["direction"] == "above" else price <= term["level"]
                observations.append((term, price, hit))
            except (ValueError, KeyError, TypeError):
                continue
        triggered = [obs for obs in observations if obs[2]]
        if triggered and (alert.get("combine") == "any" or len(triggered) == len(terms)):
            alert["triggered"] = now().isoformat()
            alert["price"] = triggered[0][1]
            channel = alert.get("channel", "local")
            if channel != "local":
                alert["delivery"] = "queued" if channel in destinations else "unavailable"
                if channel in destinations:
                    summary = ", ".join(f"{term['symbol']} mid {price:.2f}" for term, price, _ in triggered)
                    threading.Thread(target=notify_alert, daemon=True, args=(alert["id"], channel, summary,
                                     alert["triggered"], destinations[channel])).start()
            changed = True
    if changed:
        save()


def order(side, s, reason="manual", note="", requested=None, quote_price=None, persist=True):
    acc = current_account()
    positions = acc["positions"]
    pos = positions.get(s)
    cfg = local["cfg"]
    if side == "buy" and ((pos and requested is None) or (not pos and len(positions) >= cfg["max_positions"])
                           or s not in cfg["symbols"] or acc["cash"] <= 1e-9):
        raise ValueError("Buy requires cash, an available slot and a symbol without a position")
    if side == "sell" and not pos:
        raise ValueError("Select the open position to sell")
    bid, ask = market_quote(s)
    if side == "buy":
        cost = cfg["cost"] / 10000
        price = (quote_price if quote_price is not None else ask) * (1 + cost)
        equity = acc["cash"] + sum(market_quote(ticker)[0] * p["qty"] * (1 - p["cost"])
                                   for ticker, p in positions.items())
        invested = pos["qty"] * pos["entry"] if pos else 0
        budget = min(acc["cash"], equity * cfg["exposure"] / 100 - invested)
        qty = min(budget / price, requested) if requested is not None else budget / price
        if qty <= 1e-9:
            return 0
        budget = qty * price
        acc["cash"] -= budget
        total_qty = qty + (pos["qty"] if pos else 0)
        average = (budget + invested) / total_qty
        target_rate = pos["target"] / pos["entry"] if pos else 1 + cfg["target"] / 100
        stop_rate = pos["stop"] / pos["entry"] if pos else 1 - cfg["stop"] / 100
        positions[s] = dict(symbol=s, qty=total_qty, entry=average, cost=pos["cost"] if pos else cost,
                               target=average * target_rate,
                               stop=average * stop_rate,
                               pricing="api" if connection else "demo",
                               strategy=pos.get("strategy", cfg["mode"]) if pos else cfg["strategy_map"].get(s, cfg["mode"]))
        strategy = positions[s]["strategy"]
        realized = None
    else:
        if pos["pricing"] != ("api" if connection else "demo"):
            raise ValueError("Exit the position using its original quote mode")
        price = (quote_price if quote_price is not None else bid) * (1 - pos["cost"])
        qty = min(pos["qty"], requested) if requested is not None else pos["qty"]
        acc["cash"] += price * qty
        realized = (price - pos["entry"]) * qty
        strategy = pos.get("strategy", cfg["mode"])
        pos["qty"] -= qty
        if pos["qty"] < 1e-9:
            del positions[s]
    acc["log"].append(dict(time=now().isoformat(), side=side, symbol=s, price=price,
                           qty=qty, cash=acc["cash"], reason=reason, strategy=strategy, note=note,
                           realized=realized))
    if persist:
        save()
    return qty


def check_paper_orders():
    account = current_account()
    used = {}
    changed = False
    for pending in account["orders"]:
        if pending["status"] not in ("Working", "Partial"):
            continue
        s, side = pending["symbol"], pending["side"]
        quote = quotes.get(s)
        if not quote or quote["t"] == pending.get("last_quote"):
            continue
        if stamp(quote["t"]) <= stamp(pending["submitted"]):
            continue
        try:
            bid, ask = market_quote(s)
        except ValueError:
            continue
        price = ask if side == "buy" else bid
        if pending["kind"] == "limit":
            if (side == "buy" and price > pending["level"]) or (side == "sell" and price < pending["level"]):
                continue
        if pending["kind"] == "stop" and not pending.get("activated"):
            if (side == "buy" and price < pending["level"]) or (side == "sell" and price > pending["level"]):
                continue
            pending["activated"] = True
        pending["last_quote"] = quote["t"]
        changed = True
        if side == "sell" and s not in account["positions"]:
            pending["status"] = "Cancelled"
            continue
        key = (s, side)
        capacity = pending["cap"] - used.get(key, 0)
        if capacity <= 1e-9:
            continue
        try:
            filled = order(side, s, reason="queued", note=pending["note"],
                           requested=min(capacity, pending["remaining"]), quote_price=price, persist=False)
        except ValueError:
            continue
        pending["remaining"] -= filled
        used[key] = used.get(key, 0) + filled
        if filled:
            pending["status"] = "Filled" if pending["remaining"] < 1e-9 else "Partial"
    if changed:
        save()


def fetch_quotes(conn, symbols):
    return request(conn, "/v2/stocks/quotes/latest", symbols=",".join(symbols), feed=conn["feed"])["quotes"]


def refresh():
    global quotes, status
    news_connection = None
    next_news = 0
    while True:
        with LOCK:
            conn = connection
            symbols = list(local["cfg"]["symbols"])
            pending_alerts = (term["symbol"] for a in local["alerts"] if not a["triggered"] for term in alert_terms(a))
            symbols = list(dict.fromkeys([*symbols, *current_account()["positions"], *pending_alerts]))
        if conn:
            try:
                latest = fetch_quotes(conn, symbols)
                with LOCK:
                    if conn is connection:
                        quotes, status = latest, ""
                        check_alerts()
                        acc = current_account()
                        if acc["auto"]:
                            for s, pos in list(acc["positions"].items()):
                                try:
                                    bid, _ = market_quote(s)
                                    if bid <= pos["stop"] or bid >= pos["target"]:
                                        order("sell", s, "stop" if bid <= pos["stop"] else "target")
                                except ValueError as error:
                                    status = f"{s}: {error}"
                        check_paper_orders()
            except Exception as error:
                with LOCK:
                    if conn is connection:
                        status = str(error)
            if conn is not news_connection or time.monotonic() >= next_news:
                news_connection, next_news = conn, time.monotonic() + 300
                try:
                    items = request(conn, "/v1beta1/news", symbols=",".join(symbols), limit=50)["news"]
                    with LOCK:
                        if conn is connection:
                            merge_news(items)
                except (OSError, ValueError, KeyError):
                    # The explicit news refresh surfaces provider errors without blocking quotes.
                    pass
        time.sleep(5)


def clean_cfg(body):
    cfg = dict(CONFIG)
    for key, bounds in dict(capital=(1, 1e9), exposure=(1, 100), max_positions=(1, 30), target=(.01, 100),
                            stop=(.01, 99), days=(1, 252), cost=(0, 500),
                            cooldown=(0, 20), threshold=(0, 50)).items():
        n = float(body[key])
        if not bounds[0] <= n <= bounds[1]:
            raise ValueError(f"Invalid setting: {key}")
        if key in ("days", "cooldown", "max_positions"):
            if not n.is_integer():
                raise ValueError(f"Expected whole number: {key}")
            n = int(n)
        cfg[key] = n
    cfg["symbols"] = list(dict.fromkeys(s.strip().upper() for s in body["symbols"] if s.strip()))
    if not 1 <= len(cfg["symbols"]) <= 30 or not all(re.fullmatch(r"[A-Z][A-Z0-9.-]{0,9}", s) for s in cfg["symbols"]):
        raise ValueError("Enter 1–30 US stock symbols")
    modes = (*MODES[:5], "rules") if local["cfg"].get("rules") else MODES[:5]
    if body["mode"] not in modes:
        raise ValueError("Invalid signal")
    cfg["mode"] = body["mode"]
    mapping = body.get("strategy_map", {})
    if any(s not in cfg["symbols"] or mode not in modes for s, mode in mapping.items()):
        raise ValueError("Each strategy override must match a watchlist symbol and an available strategy")
    cfg["strategy_map"] = mapping
    cfg["rules"] = local["cfg"].get("rules")
    return cfg


def clean_rules(body):
    result = {}
    for side in ("entry", "exit"):
        combine, conditions = body[side]["combine"], body[side]["conditions"]
        if combine not in ("all", "any") or len(conditions) > 8 or (side == "entry" and not conditions):
            raise ValueError("Entry requires at least one rule. Each group supports up to eight rules.")
        cleaned = []
        for row in conditions:
            value = float(row["value"])
            if row["feature"] not in FEATURES or row["op"] not in OPERATORS or not -1000 <= value <= 1000:
                raise ValueError("Invalid rule")
            cleaned.append(dict(feature=row["feature"], op=row["op"], value=value))
        result[side] = dict(combine=combine, conditions=cleaned)
    return result


def merge_news(items, historical=False):
    seen = {e["fingerprint"] for e in local["news"]}
    received = now()
    pending = []
    duplicates = 0
    for e in items:
        headline = e["headline"].strip()
        if not headline:
            continue
        symbols = sorted(set(str(s).upper() for s in e["symbols"]))
        published = stamp(e["created_at"])
        updated = stamp(e.get("updated_at") or e["created_at"])
        available = stamp(e["available_at"]) if historical else received
        key = "|".join((published.date().isoformat(), re.sub(r"[^\w]+", "", headline.casefold())))
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        pending.append(dict(fingerprint=key, headline=headline, symbols=symbols, source=e.get("source", ""),
                            published=published.isoformat(), available=max(available, updated, published).isoformat(),
                            url=e.get("url", ""), historical=historical))
    if not pending and not duplicates:
        return
    local["news"].extend(pending)
    local["news"].sort(key=lambda e: e["available"], reverse=True)
    local["duplicates"] += duplicates
    save()


def run_research(body, dataset, cfg, events, source):
    first, last = date.fromisoformat(body["start"]), date.fromisoformat(body["end"])
    if first >= last:
        raise ValueError("Start must precede end")
    if any(not dataset.get(s) for s in [*cfg["symbols"], "SPY"]):
        raise ValueError("History is required for all selected symbols and SPY")
    active = {s: dataset[s] for s in {*cfg["symbols"], "SPY"}}
    days = sorted(d for d in active["SPY"] if str(first) <= d <= str(last))
    if len(days) < 60:
        raise ValueError("Select an interval with at least 60 SPY sessions")
    start = days[int(len(days) * .6)] if body.get("holdout") else days[0]
    news_days = set()
    for e in events:
        available = stamp(e["available"])
        # Use only dates after the UTC availability date, conservatively avoiding same-session look-ahead.
        next_day = next((d for d in days if d > available.date().isoformat()), None)
        if next_day:
            news_days.update((next_day, s) for s in e["symbols"])
    modes = [m for m in MODES if (m != "relative_news" or news_days and source != "demo")]
    if cfg["strategy_map"]:
        modes.insert(0, "mixed")
    if cfg.get("rules"):
        modes.insert(0, "rules")
    runs = [replay(active, cfg, m, start, days[-1], news_days) for m in modes]
    chosen = next((r for r in runs if r["mode"] == ("mixed" if cfg["strategy_map"] else cfg["mode"])), runs[0])
    years, floor, shock = int(body["years"]), float(body["floor"]), float(body["shock"])
    if not 1 <= years <= 10 or not 1 <= floor <= 100 or not 0 <= shock <= 95:
        raise ValueError("Invalid scenario settings")
    scenario = stress(chosen["curve"], cfg["capital"], 252 * years, floor, shock) if len(chosen["curve"]) >= 31 else None
    trials = int(body.get("trials", 8))
    if not 2 <= trials <= 100000:
        raise ValueError("Trial count must be between 2 and 100,000")
    diagnostic = validate(replay, active, cfg, modes, chosen["mode"], days, start, news_days, trials)
    return dict(runs=runs, start=start, end=days[-1], scenario=scenario, scenario_mode=chosen["mode"], diagnostic=diagnostic,
                news_days=sum(d >= start and s in cfg["symbols"] for d, s in news_days))


def snapshot():
    cfg = local["cfg"]
    watch = []
    histories = {}
    cutoff = (now() - timedelta(hours=5)).date().isoformat()
    for s, series in bars.items():
        sessions = [d for d in sorted(series) if d < cutoff]
        histories[s] = [series[d][3] for d in sessions]
    for s in cfg["symbols"]:
        closes = histories.get(s, [])
        q = quotes.get(s)
        window = closes[-21:]
        changes = [last / first - 1 for first, last in zip(window, window[1:])]
        spread = (float(q["ap"]) - float(q["bp"])) / ((float(q["ap"]) + float(q["bp"])) / 2) if q and float(q["bp"]) > 0 else None
        watch.append(dict(symbol=s, price=(float(q["bp"]) + float(q["ap"])) / 2 if q else closes[-1] if closes else None,
                          change=closes[-1] / closes[-2] - 1 if len(closes) > 1 else None,
                          month=closes[-1] / closes[-21] - 1 if len(closes) >= 21 else None,
                          volatility=pstdev(changes) * math.sqrt(252) if len(changes) == 20 else None,
                          spread=spread, quote=q))
    active = {s: cfg["strategy_map"].get(s, cfg["mode"]) for s in cfg["symbols"]}
    return dict(cfg=cfg, watch=watch, account=current_account(), source=local["source"], history_revision=id(bars),
                connected=bool(connection), feed=connection["feed"] if connection else None,
                status=status, news=local["news"][:100], duplicates=local["duplicates"],
                ranks=candidates(histories, cfg["symbols"], active if cfg["strategy_map"] else cfg["mode"], cfg["threshold"] / 100, cfg.get("rules")),
                symbols=sorted(bars), alerts=local["alerts"], destinations=sorted(destinations))


class Handler(BaseHTTPRequestHandler):
    def respond(self, payload, code=200, kind="application/json"):
        data = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode() if kind == "application/json" else payload
        self.send_response(code)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def valid_host(self):
        port = self.server.server_port
        return self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}")

    def do_GET(self):
        if not self.valid_host():
            return self.respond({"error": "Local access only"}, 403)
        if self.path == "/":
            return self.respond((ROOT / "index.html").read_bytes().replace(b"__TOKEN__", TOKEN.encode()), kind="text/html")
        parsed = urlparse(self.path)
        if parsed.path in ("/charts.js", "/locale.js", "/tools.js", "/workbench.js", "/indicators.js", "/button-help.js"):
            return self.respond((ROOT / parsed.path[1:]).read_bytes(), kind="text/javascript")
        if parsed.path == "/api/search":
            try:
                return self.respond(search_companies(parse_qs(parsed.query).get("q", [""])[0]))
            except ValueError as error:
                return self.respond({"error": str(error)}, 503)
        if parsed.path == "/api/state":
            with LOCK:
                return self.respond(snapshot())
        return self.respond({"error": "Not found"}, 404)

    def do_POST(self):
        global connection, quotes, bars, status
        if not self.valid_host() or self.headers.get("X-Workspace-Token") != TOKEN:
            return self.respond({"error": "Session token required"}, 403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 30_000_000:
                raise ValueError("Invalid request size")
            body = json.loads(self.rfile.read(size))
            action = self.path.removeprefix("/api/")
            if action == "chart":
                symbol = str(body["symbol"])
                if not re.fullmatch(r"[A-Z][A-Z0-9.-]{0,9}", symbol):
                    raise ValueError("Invalid ticker")
                with LOCK:
                    conn, series, source = connection, bars.get(symbol, {}), local["source"]
                if conn:
                    end = now()
                    start = (end.date() - timedelta(days=365 * 12)).isoformat()
                    params = dict(symbols=symbol, timeframe="1Day", start=start,
                                  end=(end - timedelta(minutes=16)).isoformat(), limit=10000,
                                  adjustment="split", feed=conn["feed"])
                    result = request(conn, "/v2/stocks/bars", **params)
                    series = {r["t"][:10]: [r["o"], r["h"], r["l"], r["c"], r["v"]]
                              for r in result.get("bars", {}).get(symbol, [])}
                    source = "api"
                return self.respond(dict(source=source, bars=[[d, *values] for d, values in sorted(series.items())],
                                         seasonal=seasonality(series)))
            if action == "dividends":
                symbol = str(body["symbol"])
                if not re.fullmatch(r"[A-Z][A-Z0-9.-]{0,9}", symbol):
                    raise ValueError("Invalid ticker")
                with LOCK:
                    conn = connection
                if not conn:
                    raise ValueError("Connect Alpaca Market Data to load corporate actions")
                params = dict(symbols=symbol, types="cash_dividend", limit=1000,
                              start=(now().date()-timedelta(days=3650)).isoformat(),
                              end=now().date().isoformat())
                rows = []
                for _ in range(10):
                    result = request(conn, "/v1/corporate-actions", **params)
                    rows.extend(result.get("corporate_actions", {}).get("cash_dividends", []))
                    page = result.get("next_page_token")
                    if not page:
                        return self.respond(sorted(rows, key=lambda row: row.get("ex_date") or "", reverse=True))
                    params["page_token"] = page
                raise ValueError("Dividend history pagination limit exceeded")
            if action == "earnings":
                symbol, key = str(body["symbol"]), str(body.get("key", "")).strip()
                if not re.fullmatch(r"[A-Z][A-Z0-9.-]{0,9}", symbol) or not key:
                    raise ValueError("Enter a ticker and an Alpha Vantage API key")
                url = "https://www.alphavantage.co/query?" + urlencode(dict(function="EARNINGS_CALENDAR",
                      symbol=symbol, horizon="12month", apikey=key))
                with build_opener(NoRedirect()).open(url, timeout=10) as response:
                    raw = response.read(2_000_000).decode("utf-8-sig")
                rows = csv.DictReader(io.StringIO(raw))
                if not rows.fieldnames or "reportDate" not in rows.fieldnames:
                    raise ValueError("Earnings provider returned a quota, authorization, or data error")
                return self.respond(list(rows))
            if action == "watch":
                with LOCK:
                    symbol = str(body["symbol"])
                    cfg = local["cfg"]
                    added = list(dict.fromkeys([*cfg["symbols"], symbol]))
                    local["cfg"] = clean_cfg({**cfg, "symbols": added})
                    save()
                    return self.respond(snapshot())
            if action == "research":
                with LOCK:
                    args = bars, local["cfg"], list(local["news"]), local["source"]
                return self.respond(run_research(body, *args))
            if action == "connect":
                conn = {k: str(body.get(k, "")).strip() for k in ("url", "key", "secret", "feed")}
                parsed = urlparse(conn["url"])
                if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.query or parsed.fragment:
                    raise ValueError("Use a trusted HTTPS API base URL")
                if conn["feed"] not in ("iex", "sip", "delayed_sip"):
                    raise ValueError("Invalid quote feed")
                if parsed.hostname == "data.alpaca.markets" and (not conn["key"] or not conn["secret"]):
                    raise ValueError("Alpaca Basic requires a Market Data key and secret")
                with LOCK:
                    symbols = local["cfg"]["symbols"]
                latest = fetch_quotes(conn, symbols)
                with LOCK:
                    positions = current_account()["positions"]
                    if positions and (connection or any(p["pricing"] != "api" for p in positions.values())):
                        raise ValueError("Close the paper position before changing quote source")
                    connection, quotes, status = conn, latest, ""
                    return self.respond(snapshot())
            if action in ("history", "news"):
                with LOCK:
                    conn, symbols = connection, list(local["cfg"]["symbols"])
                if not conn:
                    raise ValueError("Bind an API first")
                if action == "news":
                    items = request(conn, "/v1beta1/news", symbols=",".join(symbols), limit=50)["news"]
                    with LOCK:
                        merge_news(items)
                        return self.respond(snapshot())
                start, end = date.fromisoformat(body["start"]), date.fromisoformat(body["end"])
                if not 0 < (end - start).days <= 7500 or end >= now().date():
                    raise ValueError("Use a past range of up to 7,500 days")
                series = ["symbol,date,open,high,low,close,volume"]
                page = None
                for _ in range(50):
                    params = dict(symbols=",".join(dict.fromkeys([*symbols, "SPY"])), timeframe="1Day",
                                  start=str(start), end=str(end), limit=10000, adjustment="split",
                                  feed=conn["feed"])
                    if page:
                        params["page_token"] = page
                    response = request(conn, "/v2/stocks/bars", **params)
                    for s, group in response["bars"].items():
                        series.extend(f"{s},{r['t'][:10]},{r['o']},{r['h']},{r['l']},{r['c']},{r.get('v', '')}" for r in group)
                    page = response.get("next_page_token")
                    if not page:
                        break
                else:
                    raise ValueError("Historical API pagination limit exceeded")
                dataset = read_bars("\n".join(series))
                with LOCK:
                    bars, local["source"] = dataset, "api"
                    save()
                    return self.respond(snapshot())
            with LOCK:
                if action == "paper_submit":
                    account = current_account()
                    s, side, kind = body["symbol"], body["side"], body["kind"]
                    qty, cap = float(body["qty"]), float(body["cap"])
                    level = None if kind == "market" else float(body["level"])
                    if not connection or s not in local["cfg"]["symbols"]:
                        raise ValueError("Select a watchlist symbol and connect a quote API")
                    if side not in ("buy", "sell") or kind not in ("market", "limit", "stop") or not 0 < qty <= 1e7 or not 0 < cap <= 1e7 or (level is not None and not 0 < level <= 1e7):
                        raise ValueError("Invalid order type, quantity or price")
                    if side == "sell" and qty > account["positions"].get(s, {}).get("qty", 0) + 1e-9:
                        raise ValueError("Sell quantity exceeds the position")
                    if any(p["symbol"] == s and p["status"] in ("Working","Partial") for p in account["orders"]):
                        raise ValueError("Cancel the existing working order for this symbol first")
                    account["orders"].append(dict(id=secrets.token_hex(8), symbol=s, side=side, kind=kind,
                        remaining=qty, cap=cap, level=level, submitted=now().isoformat(), status="Working",
                        note=str(body.get("note", "")).strip()[:500]))
                elif action == "paper_cancel":
                    for pending in current_account()["orders"]:
                        if pending["id"] == body["id"] and pending["status"] in ("Working","Partial"):
                            pending["status"] = "Cancelled"
                            break
                elif action == "rules":
                    local["cfg"] = {**local["cfg"], "rules":clean_rules(body)}
                elif action == "destination":
                    kind = body["kind"]
                    if kind not in ("telegram", "discord", "webhook"):
                        raise ValueError("Invalid notification channel")
                    if body.get("remove"):
                        destinations.pop(kind, None)
                    else:
                        url, target = str(body["url"]).strip(), str(body.get("target", "")).strip()
                        if kind == "telegram":
                            if not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]+", url) or not re.fullmatch(r"-?[0-9]+|@[A-Za-z0-9_]+", target):
                                raise ValueError("Enter a Telegram bot token and chat ID")
                            url = f"https://api.telegram.org/bot{url}/sendMessage"
                        parsed = urlparse(url)
                        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.fragment:
                            raise ValueError("Use a trusted HTTPS notification destination")
                        if kind == "discord" and (parsed.hostname != "discord.com" or not parsed.path.startswith("/api/webhooks/")):
                            raise ValueError("Use an official Discord webhook URL")
                        destinations[kind] = (kind, url, target)
                elif action == "alert_add":
                    terms = []
                    for term in body.get("conditions") or [body]:
                        s, direction, level = str(term["symbol"]).strip().upper(), term["direction"], float(term["level"])
                        if not re.fullmatch(r"[A-Z][A-Z0-9.-]{0,9}", s) or direction not in ("above", "below") or not 0 < level <= 1e7:
                            raise ValueError("Enter a valid US ticker, threshold, and direction")
                        terms.append(dict(symbol=s, direction=direction, level=level))
                    combine, channel = body.get("combine", "all"), body.get("channel", "local")
                    if not 1 <= len(terms) <= 5 or combine not in ("all", "any"):
                        raise ValueError("An alert requires one to five conditions")
                    if channel != "local" and channel not in destinations:
                        raise ValueError("Configure the notification destination before arming the alert")
                    if len(local["alerts"]) >= 50:
                        raise ValueError("Remove an alert before creating another")
                    local["alerts"].append(dict(id=secrets.token_hex(8), **terms[0], conditions=terms,
                                                combine=combine, channel=channel, triggered=None, price=None))
                elif action == "alert_delete":
                    local["alerts"] = [a for a in local["alerts"] if a["id"] != body["id"]]
                elif action == "settings":
                    cfg = clean_cfg(body)
                    positions = current_account()["positions"]
                    if set(positions) - set(cfg["symbols"]):
                        raise ValueError("Keep the open position in the watchlist until it is sold")
                    if len(positions) > cfg["max_positions"]:
                        raise ValueError("Close positions before reducing the holding limit below current usage")
                    working = {p["symbol"] for p in current_account()["orders"] if p["status"] in ("Working","Partial")}
                    if working - set(cfg["symbols"]):
                        raise ValueError("Cancel working orders before removing their symbols")
                    local["cfg"] = cfg
                    if not current_account()["log"]:
                        current_account()["cash"] = local["cfg"]["capital"]
                elif action == "csv":
                    dataset = read_bars(body["data"])
                    if current_account()["positions"]:
                        raise ValueError("Close the paper position before changing data")
                    bars, local["source"] = dataset, "csv"
                elif action == "demo":
                    if current_account()["positions"]:
                        raise ValueError("Close the paper position before changing data")
                    bars, local["source"] = demo(), "demo"
                elif action == "disconnect":
                    if current_account()["positions"]:
                        raise ValueError("Close the paper position before disconnecting")
                    connection, quotes, status = None, {}, ""
                elif action == "events":
                    merge_news(json.loads(body["data"]), historical=True)
                elif action in ("buy", "sell"):
                    order(action, body["symbol"], note=str(body.get("note", "")).strip()[:500])
                elif action == "auto":
                    if body["enabled"] and not connection:
                        raise ValueError("Bind a quote API before enabling monitored paper exits")
                    current_account()["auto"] = bool(body["enabled"])
                else:
                    return self.respond({"error": "Not found"}, 404)
                save()
                return self.respond(snapshot())
        except Exception as error:
            return self.respond({"error": str(error)}, 400)


if __name__ == "__main__":
    threading.Thread(target=refresh, daemon=True).start()
    port = int(os.environ.get("STOCK_PLAN_PORT", "8877"))
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Stock Plan: http://127.0.0.1:{server.server_port}", flush=True)
    server.serve_forever()

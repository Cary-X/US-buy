"""Portfolio historical replay and block-bootstrap stress scenarios."""

import csv
import io
import math
import random
from datetime import date, timedelta
from statistics import mean, pstdev
from operator import ge, le, gt, lt


SYMBOLS = ("NVDA", "MSFT", "AAPL", "AMD", "AVGO", "SPY")
MODES = ("rotation", "momentum", "reversion", "relative", "relative_news", "cash", "hold")
FEATURES = ("return5", "return20", "relative5", "sma_gap", "volatility20")
OPERATORS = {">=": ge, "<=": le, ">": gt, "<": lt}


def rule_matches(histories, s, rule):
    values = histories.get(s, [])
    if len(values) < 21 or not rule["conditions"]:
        return False
    market = histories.get("SPY", [])
    ret5 = values[-1] / values[-6] - 1
    window = values[-21:]
    features = {
        "return5": ret5, "return20": values[-1] / values[-21] - 1,
        "relative5": ret5 - (market[-1] / market[-6] - 1) if len(market) >= 6 else None,
        "sma_gap": values[-1] / mean(values[-21:-1]) - 1,
        "volatility20": pstdev(b / a - 1 for a, b in zip(window, window[1:])) * math.sqrt(252),
    }
    matches = (features[r["feature"]] is not None
               and OPERATORS[r["op"]](features[r["feature"]] * 100, r["value"])
               for r in rule["conditions"])
    return all(matches) if rule["combine"] == "all" else any(matches)


def demo():
    rng = random.Random(37)
    result = {s: {} for s in SYMBOLS}
    day = date(2020, 1, 1)
    prices = dict(zip(SYMBOLS, (52, 150, 70, 42, 31, 320)))
    for i in range(1560):
        while day.weekday() >= 5:
            day += timedelta(days=1)
        market = rng.gauss((.0007, -.0008, .0002)[(i // 260) % 3], .011)
        for s, previous in prices.items():
            move = market + rng.gauss(0, .013 if s != "SPY" else .003)
            opening = previous * math.exp(move * .3 + rng.gauss(0, .003))
            close = previous * math.exp(move)
            high = max(opening, close) * (1 + abs(rng.gauss(.006, .004)))
            low = min(opening, close) / (1 + abs(rng.gauss(.006, .004)))
            result[s][day.isoformat()] = [opening, high, low, close]
            prices[s] = close
        day += timedelta(days=1)
    return result


def read_bars(content):
    data = {}
    for row in csv.DictReader(io.StringIO(content.lstrip("\ufeff"))):
        s = row["symbol"].strip().upper()
        day = date.fromisoformat(row["date"]).isoformat()
        o, h, l, c = (float(row[k]) for k in ("open", "high", "low", "close"))
        if not all(math.isfinite(v) and v > 0 for v in (o, h, l, c)) or not l <= min(o, c) <= max(o, c) <= h:
            raise ValueError(f"Invalid OHLC on {s} {day}")
        series = data.setdefault(s, {})
        if day in series:
            raise ValueError(f"Duplicate session: {s} {day}")
        volume = float(row["volume"]) if row.get("volume", "").strip() else None
        if volume is not None and (not math.isfinite(volume) or volume < 0):
            raise ValueError(f"Invalid volume on {s} {day}")
        series[day] = [o, h, l, c] if volume is None else [o, h, l, c, volume]
    if not data or any(len(series) < 26 for series in data.values()):
        raise ValueError("At least 26 daily bars per symbol are required")
    return data


def candidates(histories, symbols, mode, cutoff, rules=None):
    market = histories.get("SPY", [])
    benchmark = market[-1] / market[-6] - 1 if len(market) >= 6 else None
    ranked = []
    for s in symbols:
        strategy = mode.get(s, "relative") if isinstance(mode, dict) else mode
        bars = histories.get(s, [])
        if len(bars) < 21 or strategy.startswith("relative") and benchmark is None:
            continue
        if strategy == "rules":
            ranked.append(dict(symbol=s, strategy=strategy, score=None,
                               eligible=bool(rules and rule_matches(histories, s, rules["entry"]))))
            continue
        momentum = bars[-1] / bars[-6] - 1
        score = {
            "rotation": 0, "momentum": momentum,
            "reversion": 1 - bars[-1] / mean(bars[-21:-1]),
            "relative": momentum - (benchmark or 0),
            "relative_news": momentum - (benchmark or 0),
        }.get(strategy, 0)
        ranked.append(dict(symbol=s, strategy=strategy, score=score,
                           eligible=strategy == "rotation" or score >= cutoff))
    return ranked if isinstance(mode, dict) else sorted(ranked, key=lambda entry: -(entry["score"] or 0))


def replay(data, cfg, mode, start, end, news_days=None):
    capital, exposure, cost = cfg["capital"], cfg["exposure"] / 100, cfg["cost"] / 10000
    symbols = [s for s in cfg["symbols"] if s in data]
    sessions = sorted({d for s in symbols for d in data[s]} | set(data.get("SPY", {})))
    cash, positions, last, wait, cursor = capital, {}, {}, {}, 0
    curve, trades, histories = [], [], {s: [] for s in data}
    limit = cfg.get("max_positions", 1)
    active_mode = {s: cfg.get("strategy_map", {}).get(s, cfg["mode"]) for s in symbols} if mode == "mixed" else mode
    for index, day in enumerate(sessions):
        if day > end:
            break
        if day >= start:
            if len(positions) < limit and cash > 1e-9 and mode not in ("cash", "hold"):
                ordered = symbols[cursor:] + symbols[:cursor]
                prior_equity = cash + sum(p[3] * last[s] * (1 - cost) for s, p in positions.items())
                for pick in candidates(histories, ordered, active_mode, cfg["threshold"] / 100, cfg.get("rules")):
                    if len(positions) >= limit or cash <= 1e-9:
                        break
                    s = pick["symbol"]
                    cooldown_key = s if limit > 1 else "*"
                    if not pick["eligible"] or day not in data[s] or s in positions or index < wait.get(cooldown_key, 0):
                        continue
                    if pick["strategy"] == "relative_news" and (day, s) in (news_days or set()):
                        continue
                    price = data[s][day][0] * (1 + cost)
                    budget = min(cash, prior_equity * exposure)
                    positions[s] = (index, day, price, budget / price, budget, pick["strategy"])
                    cash -= budget
                    cursor = (symbols.index(s) + 1) % len(symbols)
                    last[s] = price
            if mode == "hold" and not positions and day in data.get("SPY", {}):
                price = data["SPY"][day][0] * (1 + cost)
                positions["SPY"] = (index, day, price, cash / price, cash, "hold")
                cash = 0
            for s, (bought, entered, entry, qty, budget, strategy) in list(positions.items()):
                if day in data[s]:
                    o, h, l, last[s] = data[s][day][:4]
                    target, stop = entry * (1 + cfg["target"] / 100), entry * (1 - cfg["stop"] / 100)
                    exit_at = None
                    if mode != "hold":
                        if o <= stop:
                            exit_at = (o, "gap")
                        elif o >= target:
                            exit_at = (target, "target")
                        elif strategy == "rules" and index > bought and rule_matches(histories, s, cfg["rules"]["exit"]):
                            exit_at = (o, "rule")
                        elif l <= stop:
                            exit_at = (stop, "both" if h >= target else "stop")
                        elif h >= target:
                            exit_at = (target, "target")
                        elif index - bought + 1 >= cfg["days"]:
                            exit_at = (last[s], "timeout")
                    if exit_at:
                        price, reason = exit_at
                        proceeds = price * (1 - cost) * qty
                        cash += proceeds
                        trades.append(dict(symbol=s, entered=entered, day=day, entry=entry,
                                           exit=price * (1 - cost), pnl=proceeds - budget, reason=reason,
                                           strategy=strategy))
                        del positions[s]
                        wait[s if limit > 1 else "*"] = index + 1 + cfg["cooldown"]
            equity = cash + sum(p[3] * last[s] * (1 - cost) for s, p in positions.items())
            curve.append([day, equity, bool(positions)])
        for s, series in data.items():
            if day in series:
                histories[s].append(series[day][3])
    return {"mode": mode, "curve": curve, "trades": trades,
            "stats": stats(capital, [row[1] for row in curve], trades, sum(row[2] for row in curve))}


def stats(initial, values, trades, invested):
    peak = initial
    drawdown = 0
    for value in values:
        peak = max(peak, value)
        drawdown = max(drawdown, 1 - value / peak)
    return dict(net=(values[-1] / initial - 1) if values else 0, drawdown=drawdown,
                trades=len(trades), exposure=invested / max(len(values), 1),
                mean_pnl=mean(t["pnl"] for t in trades) if trades else None)


def stress(curve, capital, horizon, floor, shock, seed=17):
    values = [row[1] for row in curve]
    returns = [b / a - 1 for a, b in zip(values, values[1:]) if a > 0]
    block = 10
    if len(returns) < 30:
        raise ValueError("Scenario simulation requires at least 31 account observations")
    rng = random.Random(seed)
    paths = []
    for _ in range(300):
        path = [capital]
        while len(path) <= horizon:
            i = rng.randrange(len(returns) - block + 1)
            for change in returns[i:i + block][:horizon + 1 - len(path)]:
                day = len(path)
                multiplier = (1 - shock / 100) if day == horizon // 2 else 1
                path.append(path[-1] * (1 + change) * multiplier)
        paths.append(path)
    points = sorted(set(range(0, horizon, max(1, horizon // 120))) | {horizon})
    bands = [[i, *[sorted(p[i] for p in paths)[int(299 * q)] for q in (.05, .5, .95)]]
             for i in points]
    return dict(bands=bands, breach=sum(min(p) < capital * floor / 100 for p in paths) / len(paths))

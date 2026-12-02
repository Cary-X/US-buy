"""Diagnostics for dated strategy return paths."""
from itertools import combinations
from math import e, sqrt, prod
from statistics import NormalDist, mean, pstdev


def returns(run, capital):
    values = [capital, *(r[1] for r in run["curve"])]
    return [b / a - 1 for a, b in zip(values, values[1:])]


def sharpe(path):
    deviation = pstdev(path) if len(path) > 1 else 0
    return mean(path) / deviation if deviation > 1e-12 else None


def deflated(path, trials, scores):
    sr = sharpe(path)
    valid = [s for s in scores if s is not None]
    if sr is None or len(path) < 30 or len(valid) < 2:
        return None
    normal = NormalDist()
    gamma = .5772156649
    dispersion = pstdev(valid)
    reference = dispersion * ((1 - gamma) * normal.inv_cdf(1 - 1 / trials)
                              + gamma * normal.inv_cdf(1 - 1 / (trials * e)))
    avg, sigma = mean(path), pstdev(path)
    skew = mean(((r - avg) / sigma) ** 3 for r in path)
    kurt = mean(((r - avg) / sigma) ** 4 for r in path)
    variance = 1 - skew * sr + (kurt - 1) * sr * sr / 4
    return normal.cdf((sr - reference) * sqrt((len(path) - 1) / variance)) if variance > 0 else None


def cscv(paths):
    if len(paths) < 2 or len(paths[0]) < 60 or len({len(r) for r in paths}) != 1:
        return None
    count = len(paths[0])
    blocks = [[p[i * count // 6:(i + 1) * count // 6] for i in range(6)] for p in paths]
    def score(chunks, indices):
        value = sharpe([r for i in indices for r in chunks[i]])
        return value if value is not None else float("-inf")
    below, total = 0, 0
    for selection in combinations(range(6), 3):
        test = [i for i in range(6) if i not in selection]
        train_scores = [score(p, selection) for p in blocks]
        winner = max(range(len(paths)), key=train_scores.__getitem__)
        test_scores = [score(p, test) for p in blocks]
        if train_scores[winner] == float("-inf") or test_scores[winner] == float("-inf"):
            continue
        if len(set(test_scores)) == 1:
            continue
        value = test_scores[winner]
        rank = sum(s < value for s in test_scores) + (sum(s == value for s in test_scores) + 1) / 2
        below += rank < (len(paths) + 1) / 2
        total += 1
    return dict(rate=below / total, splits=total) if total else None


def validate(replay, data, cfg, modes, chosen, dates, evaluation_start, news_days, trials):
    capital = cfg["capital"]
    candidates = [mode for mode in modes if mode not in ("cash", "hold")]
    base = [replay(data, cfg, mode, evaluation_start, dates[-1], news_days) for mode in candidates]
    paths = [returns(run, capital) for run in base]
    scores = [sharpe(path) for path in paths]
    path = paths[candidates.index(chosen)] if chosen in candidates else []
    dsr = deflated(path, max(trials, len(candidates), 2), scores) if path else None
    cost = [dict(bps=cfg["cost"] * multiple,
                 **replay(data, {**cfg, "cost":cfg["cost"] * multiple},
                          chosen, evaluation_start, dates[-1], news_days)["stats"])
            for multiple in (0, 1, 2, 3)]
    oos = []
    window = max(20, len(dates) // 8)
    for offset in range(2 * window, len(dates) - 9, window):
        train_start, train_end = dates[offset - 2 * window], dates[offset - 1]
        start, end = dates[offset], dates[min(offset + window - 1, len(dates) - 1)]
        if start < evaluation_start:
            continue
        def rank(mode):
            run = replay(data, cfg, mode, train_start, train_end, news_days)
            return (run["stats"]["net"], -run["stats"]["drawdown"])
        winner = max(candidates, key=rank)
        run = replay(data, cfg, winner, start, end, news_days)
        oos.append(dict(train_start=train_start, train_end=train_end, start=start, end=end,
                        mode=winner, **run["stats"]))
    return dict(dsr=dsr, trials=max(trials, len(candidates)), pbo=cscv(paths),
                cost=cost, walk=oos, walk_total=prod(1 + f["net"] for f in oos) - 1 if oos else None)


def seasonality(series):
    months = {}
    for day, ohlc in sorted(series.items()):
        months[day[:7]] = ohlc[3]
    keys = list(months)
    records = []
    for previous, current in zip(keys, keys[1:-1]):
        y, m = map(int, current.split("-"))
        expected = f"{y if m > 1 else y - 1:04}-{m - 1 if m > 1 else 12:02}"
        if previous == expected:
            records.append((m, months[current] / months[previous] - 1))
    return [dict(month=i, samples=len(group), mean=mean(group) if group else None,
                 positive=sum(r > 0 for r in group) / len(group) if group else None)
            for i in range(1, 13) for group in [[r for m, r in records if m == i]]]

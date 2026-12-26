import json
import random
from datetime import datetime, timedelta
from .ledger import canonical, checkpoints, equity

SECOND = 1_000_000
PRICES = {"RELIANCE": 145025, "TCS": 382050, "INFY": 162010,
          "HDFCBANK": 91540, "ICICIBANK": 124000}
STRATEGIES = ["Market Making", "Momentum", "Mean Reversion"]
SCENARIOS = ["reference", "baseline", "slow", "severe", "ack", "rejections",
             "feed", "duplicate", "mismatch", "loss", "volume"]


def generate(scenario, seed=42):
    reference = scenario == "reference"
    session = "SIM-01" if reference else scenario
    duration = 3600 if reference else 360
    start = datetime.fromisoformat("2026-12-24T10:00:00+05:30")
    if not reference:
        start += timedelta(minutes=31)
    rng = random.Random(seed)
    orders, events, raw, quotes = [], [], [], []
    marks = {}
    for second in range(duration):
        if scenario == "feed" and 60 <= second < 150:
            continue
        for symbol, base in PRICES.items():
            mark = base + ((second // 5) % 9 - 4) * 5
            if symbol == "RELIANCE":
                mark = base
                if scenario == "loss" and second >= 120:
                    mark -= 10000
            marks[symbol, second] = mark
            quotes.append([session, symbol, second * SECOND, mark])

    def submit(index, at):
        second = at // SECOND
        minute = second // 60
        featured = reference and index == 1042
        mismatch = reference and index == 7501
        symbol = list(PRICES)[index % 5]
        strategy = STRATEGIES[index % 3]
        side = "buy" if (index // 5) % 2 == 0 else "sell"
        size = rng.choice([20, 40, 60, 80, 100])
        if featured or mismatch or (scenario == "loss" and index == 1):
            symbol, side, size = "RELIANCE", "buy", 100
        if scenario == "loss" and index == 1:
            size = 2000
        quote_at = 59 if scenario == "feed" and 60 <= second < 150 else second
        mid = marks[symbol, quote_at]
        sign = 1 if side == "buy" else -1
        order = f"O-{index:04d}"
        orders.append([session, order, symbol, strategy, side, size, mid, mid + sign * 25, at])

        def event(kind, delay, reason=None):
            events.append([session, order, at + delay, kind, reason])

        event("submitted", 0)
        reject = index % 200 == 0
        if scenario == "rejections" and minute == 1:
            reject = index <= 162
        if reject:
            event("rejected", 1100, "risk_limit")
            return
        ack = 1200 if featured else rng.randint(300, 1200)
        if scenario == "ack" and 151 <= index <= 160:
            ack += 20 * SECOND
        event("acknowledged", ack)
        if index % 61 == 0:
            event("cancelled", ack + 4 * SECOND)
            return
        latency = ack + rng.randint(500, 2800)
        if (reference and 32 <= minute < 36) or (scenario == "severe" and 1 <= minute < 5):
            latency += 45000
        if scenario == "slow" and 1 <= minute < 3:
            latency += 15000
        split = index % 7 == 0 and not mismatch
        price = mid + sign * rng.choice([-5, 0, 5, 10])
        if featured:
            latency, split, price = 48600, True, 145020
        first = 40 if featured else size // 2 if split else size

        def fill(n, delay, qty, px, state):
            raw.append([session, f"E-{index:05d}-{n}", order, at + delay, qty, px, qty])
            event(state, delay)

        fill(1, latency, first, price, "partial" if split else "filled")
        if split:
            if index % 13 == 0 and not featured:
                event("cancelled", latency + SECOND)
            else:
                fill(2, 62000 if featured else latency + 5000, size - first,
                     price + sign * (10 if featured else 5), "filled")

    count = 10000 if reference else 900
    for i in range(1, count + 1):
        slot = i - 1
        if reference:
            slot = {1041: 5686, 5686: 1041}.get(slot, slot)
        at = slot * duration * SECOND // count
        if reference and i == 1042:
            at = 2047 * SECOND
        submit(i, at)
    if scenario == "volume":
        for i in range(900):
            submit(count + i + 1, 60 * SECOND + i * 200000 + 100000)

    orders.sort(key=lambda row: row[-1])
    events.sort(key=lambda row: row[2])
    raw.sort(key=lambda row: row[3])
    exchange = [row.copy() for row in raw]
    if reference:
        next(row for row in exchange if row[1] == "E-07501-1")[4] = 80
    if scenario == "duplicate":
        raw.insert(181, raw[180].copy())
    if scenario == "mismatch":
        exchange[180][4] -= 1
        exchange[181][5] += 5
        exchange[182][1] = "EXCHANGE-ONLY"
    accepted = canonical(raw)
    return {
        "sessions": [[session, scenario, seed, start.isoformat(), duration]],
        "orders": orders, "order_events": events, "market_prices": quotes,
        "raw_executions": raw, "exchange_executions": exchange,
        "equity_history": list(equity(orders, accepted, quotes)),
        "executions": accepted, "position_history": list(checkpoints(orders, accepted))
    }


if __name__ == "__main__":
    print(json.dumps([generate(s) for s in SCENARIOS], separators=(",", ":")))

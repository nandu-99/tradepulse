from collections import defaultdict
from decimal import Decimal


class Position:
    def __init__(self):
        self.quantity = 0
        self.average = Decimal(0)
        self.realized = Decimal(0)
        self.fees = 0

    def apply(self, delta, price, fee):
        current = self.quantity
        if current * delta >= 0:
            self.average = (current * self.average + delta * price) / (current + delta)
        else:
            closed = min(abs(current), abs(delta))
            self.realized += closed * (price - self.average) * (1 if current > 0 else -1)
            if abs(delta) >= abs(current):
                self.average = Decimal(price) if current + delta else Decimal(0)
        self.quantity += delta
        self.fees += fee


def canonical(raw):
    grouped = defaultdict(set)
    for row in raw:
        grouped[row[1]].add(tuple(row))
    return sorted((next(iter(rows)) for rows in grouped.values() if len(rows) == 1),
                  key=lambda row: (row[3], row[1]))


def checkpoints(orders, executions):
    terms = {row[1]: row[2:5] for row in orders}
    positions = defaultdict(Position)
    for session, execution, order, offset, quantity, price, fee in executions:
        symbol, strategy, side = terms[order]
        book = positions[symbol, strategy]
        book.apply(quantity if side == "buy" else -quantity, price, fee)
        yield [session, execution, symbol, strategy, offset, book.quantity,
               str(book.average), str(book.realized), book.fees]


def equity(orders, executions, quotes):
    terms = {row[1]: (row[2], 1 if row[4] == "buy" else -1) for row in orders}
    events = defaultdict(list)
    for session, symbol, offset, mid in quotes:
        events[offset].append((symbol, None, mid, 0))
    for session, _, order, offset, qty, price, fee in executions:
        symbol, sign = terms[order]
        events[offset].append((symbol, sign * qty, price, fee))
    marks, holdings = {}, defaultdict(int)
    cash = peak = drawdown = 0
    for offset in sorted(events):
        for symbol, delta, price, fee in events[offset]:
            if delta is None:
                marks[symbol] = price
            else:
                holdings[symbol] += delta
                cash -= delta * price + fee
        net = cash + sum(qty * marks[sym] for sym, qty in holdings.items())
        peak = max(peak, net)
        drawdown = max(drawdown, peak - net)
        yield [session, offset, net, drawdown]

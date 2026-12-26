import unittest
from decimal import Decimal

from simulator.generate import generate, SCENARIOS, SECOND
from simulator.ledger import Position, canonical


class LedgerTests(unittest.TestCase):
    def test_round_trip(self):
        p = Position()
        p.apply(100, 10000, 500)
        p.apply(-100, 10200, 500)
        self.assertEqual((p.quantity, p.average, p.realized - p.fees), (0, 0, 19000))

    def test_short_and_reversal(self):
        p = Position()
        p.apply(-10, 100, 10)
        p.apply(-30, 120, 30)
        self.assertEqual(p.average, Decimal(115))
        p.apply(50, 110, 50)
        self.assertEqual((p.quantity, p.average, p.realized, p.fees), (10, 110, 200, 90))
        p.apply(-20, 120, 20)
        self.assertEqual((p.quantity, p.average, p.realized), (-10, 120, 300))

    def test_conflicting_key_is_excluded(self):
        row = ["a", "key", "order", 10, 10, 100, 1]
        self.assertEqual(canonical([row, row]), [tuple(row)])
        self.assertEqual(canonical([row, row, row[:-1]+[2]]), [])


class FixtureTests(unittest.TestCase):
    def test_sessions(self):
        for scenario in SCENARIOS:
            data = generate(scenario)
            self.assertEqual(data, generate(scenario))
            duration = data["sessions"][0][-1] * SECOND
            orders = {o[1]: o for o in data["orders"]}
            rejected = {e[1] for e in data["order_events"] if e[3] == "rejected"}
            totals = {}
            for _, _, order, offset, qty, price, _ in data["executions"]:
                self.assertNotIn(order, rejected)
                self.assertTrue(orders[order][-1] < offset < duration)
                totals[order] = totals.get(order, 0) + qty
                self.assertLessEqual(totals[order], orders[order][5])
                limit = orders[order][7]
                self.assertTrue(price <= limit if orders[order][4] == "buy" else price >= limit)
            self.assertEqual(len(data["raw_executions"]) - len(data["executions"]), int(scenario == "duplicate"))

    def test_exchange_differences(self):
        data = generate("mismatch")
        left = {r[1]: r for r in data["executions"]}
        right = {r[1]: r for r in data["exchange_executions"]}
        self.assertEqual(len(left.keys() - right.keys()), 1)
        self.assertEqual(len(right.keys() - left.keys()), 1)
        for index in (4, 5):
            self.assertEqual(sum(left[k][index] != right[k][index] for k in left.keys() & right.keys()), 1)

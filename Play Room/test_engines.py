"""Opt in to run local binaries by launching this file directly with Python."""

from concurrent.futures import ThreadPoolExecutor
import threading
import time
import unittest

import chess

from engines import Cancelled, Engines, MAX_WORKERS


@unittest.skipUnless(__name__ == "__main__", "Run test_engines.py directly to exercise native engines")
class LocalEngineTests(unittest.TestCase):
    def setUp(self):
        self.engines = Engines()
        self.addCleanup(self.engines.close)

    def search(self, board, stockfish, depth, event=None):
        return self.engines.search(
            board, kernel="v3.0", workers=min(3, MAX_WORKERS), stockfish=stockfish,
            depth=depth, seconds=1, cancel=event or threading.Event(),
        )

    def test_cancel_and_restart_with_black_mate(self):
        board = chess.Board()
        for move in ("f2f3", "e7e5", "g2g4"):
            board.push_uci(move)
        with ThreadPoolExecutor(max_workers=1) as pool:
            for sf in (False, True):
                with self.subTest(stockfish=sf):
                    warmup = self.search(chess.Board(), sf, 2)
                    self.assertEqual(warmup["depth"], 2)
                    stop = threading.Event()
                    search = pool.submit(self.search, chess.Board(), sf, 30, stop)
                    time.sleep(.15)
                    stop.set()
                    with self.assertRaises(Cancelled):
                        search.result(timeout=3)
                    reply = self.search(board, sf, 4)
                    self.assertEqual((reply["move"], reply["mate"]), ("d8h4", -1))
                    self.assertIsNone(reply["cp"])

    def test_independent_previews_and_live_search(self):
        board = chess.Board()
        stop = threading.Event()
        with ThreadPoolExecutor(max_workers=3) as pool:
            previews = [pool.submit(self.engines.evaluate, board, kernel="v3.0",
                                    stockfish=sf, cancel=stop) for sf in (False, True)]
            move = pool.submit(self.search, board, False, None)
            for future, expected_source in zip(previews, ("kernel", "stockfish")):
                preview = future.result(timeout=15)
                self.assertEqual(preview["source"], expected_source)
                self.assertEqual(preview["workers"], 1)
            reply = move.result(timeout=15)
            self.assertIn(board.parse_uci(reply["move"]), board.legal_moves)
            self.assertEqual(reply["workers"], reply["answered"])
        changed = self.engines.evaluate(board, kernel="v3.2", stockfish=False, cancel=stop)
        self.assertEqual(changed["kernel"], "v3.2")
        self.assertEqual(changed["depth"], 2)
        self.assertFalse(board.move_stack)


if __name__ == "__main__":
    unittest.main(verbosity=2)

"""Clock and lifecycle checks. No real binaries or on-disk games are needed."""
import json
from queue import Queue
import threading
import unittest
from unittest.mock import Mock, patch

import chess

from engines import Engines, _move_budget, _stockfish
from game import Room
from storage import Store


class ProtocolTimingTests(unittest.TestCase):
    @patch("engines.time")
    def test_stockfish_clamps_after_ready_and_resets_on_game_change(self, clock):
        board = chess.Board()
        board.push_uci("e2e4")
        worker = Mock(threads=1, game_id=None)

        def play(game_id):
            clock.monotonic.return_value = 19
            lines = iter(("readyok", "info depth 7 score cp 23 nodes 120", "bestmove e7e5"))

            def receive(*args):
                # One second went into engine startup. Only 312.5 ms remain.
                clock.monotonic.return_value = 20
                return next(lines)

            worker.receive.side_effect = receive
            worker.send.reset_mock()
            result = _stockfish(worker, board, ["e2e4"], 1, 5, None, Mock(),
                                game_id=game_id, clock_deadline=20.3125)
            self.assertEqual(result["budget"], {"seconds": .250})
            return [call.args[0] for call in worker.send.call_args_list]

        commands = ["isready", "position startpos moves e2e4", "go movetime 250"]
        self.assertEqual(play(1), ["ucinewgame", *commands])
        self.assertEqual(play(1), commands)
        self.assertEqual(play(2), ["ucinewgame", *commands])

    @patch("engines.time")
    def test_native_emergency_sends_depth_two_and_keeps_requested_depth(self, clock):
        engine = Engines()
        self.addCleanup(engine.close)
        worker = Mock()
        worker.process.poll.return_value = 0
        worker.receive.side_effect = lambda *_: json.dumps(dict(
            id=wire["id"], type="result", status="ok", bestMove="e2e4",
            score=10, depth=wire["maxDepth"]))
        wire = {}
        worker.send.side_effect = lambda line: wire.update(json.loads(line))

        def prepare(*args):
            clock.monotonic.return_value = 10
            engine._playing.children = [worker]

        with patch.object(engine, "_binary"), patch.object(engine._playing, "prepare", prepare):
            for depth, expected in ((None, {"depth": 2, "emergency": True}), (6, {"depth": 6})):
                clock.monotonic.return_value = 8
                info = engine.search(chess.Board(), kernel="v3.0", workers=1, seconds=4,
                                     depth=depth, cancel=threading.Event(), clock_deadline=10.5)
                self.assertEqual(wire["maxDepth"], expected["depth"])
                self.assertEqual(info["budget"], expected)

    @patch("engines.time")
    def test_budget_ceiling_reserve_and_expiry(self, clock):
        clock.monotonic.return_value = 10
        self.assertEqual(_move_budget(5, None, None, stockfish=False), {"seconds": 5})
        self.assertEqual(_move_budget(1, None, 13, stockfish=True), {"seconds": 1})
        self.assertEqual(_move_budget(5, None, 13, stockfish=False), {"seconds": 2})
        with self.assertRaises(TimeoutError):
            _move_budget(5, None, 10, stockfish=True)


class RoomTimingTests(unittest.TestCase):
    def setUp(self):
        self.started = Queue()
        self.finish = threading.Event()
        engine = Mock()
        engine.evaluate.return_value = {"cp": 0}
        engine.search.side_effect = self.reply
        self.room = Room(Store(":memory:"), engine)
        self.addCleanup(self.room.close)
        self.addCleanup(self.finish.set)

    def reply(self, board, **options):
        self.started.put(options)
        self.finish.wait(3)
        # A late reply can still be buffered in the pipe after cancellation.
        return dict(move="e7e5", source="kernel", kernel=options["kernel"], depth=2, ms=20)

    def act(self, action, **fields):
        return self.room.action(dict(token=self.room.token, action=action, **fields))

    def test_cosmetic_changes_preserve_search_and_clock(self):
        self.act("move", uci="e2e4")
        first = self.started.get(timeout=2)
        for settings in ({"human_name": "Mira"}, {"seconds": 3}, {"manual": False}):
            self.act("settings", settings=settings)
            self.assertIs(self.room.search, first["cancel"])
            self.assertFalse(first["cancel"].is_set())
            self.assertFalse(self.room.game.get("changed_search"))
        self.act("settings", settings={"stockfish": True})
        second = self.started.get(timeout=2)
        self.assertTrue(first["cancel"].is_set())
        self.assertTrue(self.room.game["changed_search"])
        self.assertEqual(first["clock_deadline"], second["clock_deadline"])
        self.act("settings", settings={"kernel": "v3.1", "opening": 1})
        self.assertIs(self.room.search, second["cancel"])

    def test_pending_override_and_consumed_override_are_distinct(self):
        self.act("settings", settings={"seconds": 5}, override={"depth": 2})
        self.act("move", uci="e2e4")
        sent = self.started.get(timeout=2)
        self.assertFalse(self.room.game.get("changed_search"))
        self.act("settings", override={"depth": 2})
        self.assertIs(self.room.search, sent["cancel"])
        self.finish.set()
        with self.room.changed:
            self.assertTrue(self.room.changed.wait_for(lambda: self.room.board.ply() == 2, timeout=2))
        self.assertTrue(self.room.db.load()["changed_search"])
        self.assertFalse(self.act("new", settings={})["game"].get("changed_search"))

    def test_flag_fall_during_fixed_depth_rejects_late_move(self):
        self.act("settings", override={"depth": 30})
        self.act("move", uci="e2e4")
        sent = self.started.get(timeout=2)
        with self.room.changed:
            self.room.since -= 601
            self.assertTrue(self.room._flag())
        self.assertTrue(sent["cancel"].is_set())
        self.finish.set()
        self.room.executor.shutdown(wait=True)
        self.assertEqual(self.room.board.ply(), 1)
        self.assertEqual(self.room.db.load()["result"], "1-0")
        self.assertFalse(self.room.game.get("changed_search"))


if __name__ == "__main__":
    unittest.main(verbosity=2)

"""Regression tests for asynchronous replies and the persisted game journal."""
from io import StringIO
from pathlib import Path
from queue import Queue
from tempfile import TemporaryDirectory
from threading import Event
import unittest

import chess

from game import Room, StalePosition, pgn
from storage import Store


class ControlledEngine:
    """The first search can finish after it was cancelled, like a buffered pipe reply."""

    def __init__(self):
        self.started = Queue()
        self.release = Event()

    def evaluate(self, board, **settings):
        return {"cp": 0}

    def search(self, board, **settings):
        self.started.put(settings)
        if settings["depth"] is None:
            self.release.wait(3)
            move = "e7e5"
        else:
            move = "c7c5"
        return dict(move=move, source="kernel", kernel=settings["kernel"], depth=settings["depth"])

    def close(self):
        self.release.set()


class GameTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "games.sqlite"
        self.engine = ControlledEngine()
        self.room = Room(Store(self.path), self.engine)
        self.addCleanup(lambda: self.room.close())
        self.addCleanup(self.engine.release.set)

    def act(self, action, **fields):
        return self.room.action(dict(token=self.room.state()["token"], action=action, **fields))

    def test_undo_invalidates_buffered_reply_and_stale_client(self):
        pending = self.act("move", uci="e2e4")
        request = self.engine.started.get(timeout=2)
        self.act("undo")
        self.assertTrue(request["cancel"].is_set())
        self.engine.release.set()
        self.room.executor.shutdown(wait=True)
        self.assertEqual(self.room.state()["fen"], chess.STARTING_FEN)
        self.assertEqual(self.room.db.load()["moves"], [])
        with self.assertRaises(StalePosition):
            self.room.action(dict(action="move", uci="d2d4", token=pending["token"]))

    def test_depth_replaces_running_search_and_survives_undo_and_reopen(self):
        self.act("move", uci="e2e4")
        first = self.engine.started.get(timeout=2)
        self.act("settings", settings={"kernel": "v3.1"}, override={"depth": 4})
        second = self.engine.started.get(timeout=2)
        self.assertTrue(first["cancel"].is_set())
        self.assertEqual((second["kernel"], second["depth"]), ("v3.1", 4))
        self.engine.release.set()
        with self.room.changed:
            self.assertTrue(self.room.changed.wait_for(lambda: self.room.board.ply() == 2, timeout=2))
        saved = self.room.db.load()
        self.assertEqual(saved["override"], {"depth": 4})
        self.assertEqual([m["uci"] for m in saved["moves"]], ["e2e4", "c7c5"])
        self.assertEqual(saved["moves"][1]["budget"], {"depth": 4})
        restored = self.act("undo")
        self.assertTrue(restored["game"]["paused"])
        self.assertEqual(restored["clocks"], saved["moves"][0]["clocks"])
        self.room.close()
        self.room = Room(Store(self.path), self.engine)
        self.assertEqual(self.room.game["moves"], saved["moves"][:1])
        self.assertTrue(self.room.game["paused"])
        self.act("resume")
        self.assertEqual(self.engine.started.get(timeout=2)["depth"], 4)

    def test_only_explicit_time_switch_clears_depth_and_seconds_are_one_shot(self):
        budgets = []

        def reply(board, **options):
            budgets.append((options["depth"], options["seconds"]))
            return dict(move=("e7e5", "b8c6", "g8f6", "f8c5")[board.ply() // 2],
                        source="kernel", kernel=options["kernel"], depth=options["depth"] or 2)

        self.engine.search = reply
        self.act("settings", settings={"seconds": 5}, override={"depth": 4})
        for ply, move in enumerate(("e2e4", "g1f3", "b1c3", "f1c4"), 1):
            if ply == 2:
                self.act("settings", settings={"kernel": "v3.1"})
            elif ply == 3:
                self.act("settings", override=None)
                self.act("settings", override={"seconds": 1})
            self.act("move", uci=move)
            with self.room.changed:
                self.assertTrue(self.room.changed.wait_for(lambda: self.room.board.ply() == 2 * ply, timeout=2))
        self.assertEqual(budgets, [(4, 5), (4, 5), (None, 1), (None, 5)])
        self.assertEqual([m["budget"] for m in self.room.db.load()["moves"][1::2]],
                         [{"depth": 4}, {"depth": 4}, {"seconds": 1}, {"seconds": 5}])
        self.act("settings", override={"depth": 6})
        self.assertIsNone(self.act("new", settings={})["game"].get("override"))

    def test_stockfish_opening_then_kernel_and_branch(self):
        def scripted_reply(board, **options):
            opening = options["stockfish"]
            return dict(move="e7e5" if opening else "b8c6",
                        source="stockfish" if opening else "kernel",
                        kernel=options["kernel"], depth=4, ms=30, workers=2)

        def await_reply(ply):
            with self.room.changed:
                self.assertTrue(self.room.changed.wait_for(
                    lambda: self.room.board.ply() == ply, timeout=2))
                return self.room.db.load()

        self.engine.search = scripted_reply
        self.act("new", settings={"opening": 1, "human_name": "Guest"})
        self.act("move", uci="e2e4")
        opening = await_reply(2)
        self.assertIn('[Black "Stockfish"]', pgn(opening))
        self.assertIn('2 threads', pgn(opening))
        self.act("settings", override={"depth": 4})
        self.act("move", uci="g1f3")
        mixed = await_reply(4)
        self.assertIn('[Black "Mr. Bits + Stockfish"]', pgn(mixed))
        self.assertIn("2 workers | fixed depth 4", pgn(mixed))
        self.act("resign")
        archive = self.room.db.history(query="guest")
        self.assertEqual(archive["stats"]["wins"], 1)
        self.assertEqual(archive["games"][0]["kernel"], "mixed")
        branch = self.act("fork", id=mixed["id"], ply=2)["game"]
        self.assertNotEqual(branch["id"], mixed["id"])
        self.assertEqual(branch["override"], {"depth": 4})
        self.assertEqual(len(branch["moves"]), 2)
        self.assertIn('[Black "Stockfish"]', pgn(branch))
        copy = chess.pgn.read_game(StringIO(pgn(branch)))
        self.assertFalse(copy.errors)
        self.assertEqual(copy.headers["ParentGame"], mixed["name"])
        self.assertEqual(copy.headers["BranchPly"], "2")
        self.assertEqual(copy.headers["TimeControl"], "600+0")
        self.assertEqual([m.uci() for m in copy.mainline_moves()], ["e2e4", "e7e5"])
        self.assertEqual(len(self.room.db.load(mixed["id"])["moves"]), 4)
        self.assertEqual(self.room.db.history()["games"][0]["id"], branch["id"])

    def test_threefold_draw_and_undo(self):
        def repeat(board, **options):
            return dict(move="g8f6" if board.ply() % 4 == 1 else "f6g8",
                        source="kernel", kernel=options["kernel"], depth=2, ms=10)
        self.engine.search = repeat
        for number, uci in enumerate(("g1f3", "f3g1") * 2, 1):
            self.act("move", uci=uci)
            with self.room.changed:
                self.assertTrue(self.room.changed.wait_for(
                    lambda: self.room.board.ply() == number * 2, timeout=2))
        self.assertEqual(self.room.db.load()["reason"], "Threefold repetition")
        self.assertEqual(self.room.db.history()["stats"]["draws"], 1)
        restored = self.act("undo")
        self.assertEqual(restored["game"]["result"], "*")
        self.assertEqual(self.room.db.history()["stats"]["draws"], 0)
        self.assertEqual(restored["game"]["takebacks"], 1)
        self.assertEqual(self.room.db.history(scope="clean")["total"], 0)

    def test_flagged_engine_can_mate_in_practice_without_changing_winner(self):
        def reply(board, **options):
            self.engine.started.put(options)
            if board.ply() == 3 and options["clock_deadline"] is not None:
                self.engine.release.wait(3)
            return dict(move="e7e5" if board.ply() == 1 else "d8h4", depth=2, ms=10,
                        source="kernel", kernel=options["kernel"])

        def wait_for_ply(ply):
            with self.room.changed:
                self.assertTrue(self.room.changed.wait_for(lambda: self.room.board.ply() == ply, timeout=2))

        self.engine.search = reply
        self.act("move", uci="f2f3")
        self.engine.started.get(timeout=2)
        wait_for_ply(2)
        self.act("move", uci="g2g4")
        timed = self.engine.started.get(timeout=2)
        with self.room.changed:
            self.room.since -= 601
            self.assertTrue(self.room._flag())
        self.assertTrue(timed["cancel"].is_set())
        saved = self.room.db.load()
        self.assertEqual(saved["result"], "1-0")
        self.assertEqual(saved["clocks"]["black"], 0)
        self.act("new", settings={})
        self.act("continue_untimed", id=saved["id"])
        practice = self.engine.started.get(timeout=2)
        self.assertIsNone(practice["clock_deadline"])
        self.engine.release.set()
        wait_for_ply(4)
        played = self.room.db.load()
        self.assertEqual(played["id"], saved["id"])
        self.assertEqual(played["result"], "1-0")
        self.assertEqual(played["continuation"]["result"], "0-1")
        self.assertEqual(played["continuation"]["reason"], "Checkmate")
        self.assertEqual(played["moves"][-1]["san"], "Qh4#")
        export = chess.pgn.read_game(StringIO(pgn(played)))
        self.assertEqual(export.headers["Result"], "1-0")
        self.assertEqual(export.headers["Termination"], "time forfeit")
        self.assertEqual(len(list(export.mainline_moves())), 3)
        self.assertIn("Qh4#", export.end().comment)
        self.assertEqual(self.room.db.history()["stats"]["losses"], 1)
        self.assertEqual(self.room.db.history()["total"], 1)
        with self.assertRaises(ValueError):
            self.act("continue_untimed", id=saved["id"])
        self.assertEqual(self.act("undo")["clocks"], {"white": None, "black": None})
        with self.assertRaises(ValueError):
            self.act("undo")
        self.act("settings", settings={"kernel": "v3.2", "human_name": "Practice"})
        self.room.close()
        self.room = Room(Store(self.path), self.engine)
        self.assertTrue(self.room.game["paused"])
        self.assertEqual(self.room.line["result"], "*")
        self.act("resume")
        wait_for_ply(4)
        history = self.room.db.history(scope="clean")
        self.assertEqual(history["total"], 1)
        self.assertEqual(history["games"][0]["settings"]["human_name"], "You")
        self.assertEqual(history["games"][0]["kernel"], "v3.0")

    def test_continue_untimed_is_only_available_on_timeout(self):
        game_id = self.room.game["id"]
        with self.assertRaises(ValueError):
            self.act("continue_untimed", id=game_id)
        self.act("resign")
        with self.assertRaises(ValueError):
            self.act("continue_untimed", id=game_id)


if __name__ == "__main__":
    unittest.main()

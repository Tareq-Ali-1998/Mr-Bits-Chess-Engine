"""Local analytics and migration checks. All databases live in temporary directories."""
from pathlib import Path
import json
import sqlite3
from tempfile import TemporaryDirectory
import unittest

from storage import Store


WHITE = {"human_name": "Guest", "human_color": "white", "kernel": "v3.0"}
HUMAN = {"source": "human", "san": "e4"}
KERNEL = {"source": "kernel", "kernel": "v3.0", "san": "e5"}
FISH = {"source": "stockfish", "san": "c5"}


class HistoryTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "games.sqlite3"

    def open_store(self):
        db = Store(self.path)
        self.addCleanup(db.close)
        return db

    def test_scope_and_search_select_the_same_rows_and_totals(self):
        db = self.open_store()
        db.create(WHITE)  # The empty board should never affect totals.
        first = db.create(WHITE, moves=[HUMAN, KERNEL])
        parent = {"id": first["id"], "name": first["name"], "ply": 2}
        fork = db.create(WHITE, moves=[HUMAN, KERNEL], branch=parent)
        self.assertEqual(db.history(scope="branches")["games"][0]["branch"], parent)
        fork["moves"].extend([{"source": "human"}, {"source": "kernel", "kernel": "v3.2"}])
        fork["result"] = "1-0"
        db.save(fork)
        db.create(WHITE, moves=[HUMAN])
        db.create({**WHITE, "opening": 1}, moves=[HUMAN, FISH])
        db.create({**WHITE, "opening": 1}, moves=[HUMAN, FISH, HUMAN, KERNEL])
        for key, value in (("takebacks", 2), ("changed_search", True)):
            game = db.create(WHITE, moves=[HUMAN, KERNEL])
            game[key] = value
            db.save(game, tail_only=True)
        for scope, expected in (("all", 7), ("original", 6), ("branches", 1), ("clean", 1)):
            with self.subTest(scope=scope):
                result = db.history(scope=scope)
                self.assertEqual(result["total"], expected)
                self.assertEqual(len(result["games"]), expected)
                for grouping in ("by_kernel", "by_player"):
                    for count in ("games", "wins", "losses", "draws", "completed", "active"):
                        self.assertEqual(sum(g[count] for g in result["stats"][grouping]),
                                         result["stats"][count])
        self.assertEqual(db.history(scope="clean")["games"][0]["id"], first["id"])
        self.assertEqual(db.history()["games"][0]["changed_search"], True)
        self.assertEqual(db.history()["games"][1]["takebacks"], 2)
        branch = db.history(query="V3.2", scope="branches")
        self.assertEqual(branch["games"][0]["kernel"], "mixed")
        self.assertEqual(branch["stats"]["by_player"][0]["losses"], 1)
        self.assertEqual(db.history(query="v3.2", scope="original")["total"], 0)
        self.assertEqual(db.history(query="stockfish", scope="clean")["total"], 0)
        with self.assertRaises(ValueError):
            db.history(scope="unknown")

    def test_by_player_includes_both_colors_and_every_page(self):
        db = self.open_store()
        for name, side, result in (("Groß", "white", "0-1"), ("GROSS", "black", "0-1"),
                                   ("Groß", "black", "1/2-1/2"), ("Groß", "white", "*"),
                                   ("Alex", "black", "1-0")):
            game = db.create({**WHITE, "human_name": name, "human_color": side},
                             moves=[HUMAN, KERNEL] if side == "white" else [KERNEL])
            game["result"] = result
            db.save(game)
        page = db.history(limit=1, offset=1, scope="clean")
        self.assertEqual(len(page["games"]), 1)
        self.assertEqual(page["total"], 5)
        first, second = page["stats"]["by_player"]
        self.assertEqual(first["player"].casefold(), "gross")
        self.assertEqual({k: v for k, v in first.items() if k != "player"},
                         dict(games=4, wins=1, draws=1, losses=1, completed=3, active=1))
        self.assertEqual(second["player"], "Alex")
        self.assertEqual(db.history(query=" gRoSs ")["stats"]["by_player"], [first])
        self.assertEqual(db.history(query="missing")["stats"]["by_player"], [])

    def test_migrate_older_journal_preserves_current_board_and_moves(self):
        # First-release schema with no denormalized player or category columns.
        header = json.dumps({"settings": WHITE, "result": "*", "reason": "", "paused": True})
        legacy = sqlite3.connect(self.path)
        try:
            legacy.executescript("""
                CREATE TABLE games (id INTEGER PRIMARY KEY, started_us INTEGER, name TEXT,
                    header TEXT, plies INTEGER, last_move TEXT, kernel TEXT, outcome TEXT, search_text TEXT);
                CREATE TABLE moves (game_id INTEGER, ply INTEGER, detail TEXT, PRIMARY KEY (game_id, ply));
                CREATE TABLE current_game (slot INTEGER PRIMARY KEY, game_id INTEGER);
                INSERT INTO current_game VALUES (1, 7);
            """)
            for i in range(1, 131):
                # Cross the migration batch boundary. Only the last game has no reply.
                moves = [HUMAN, KERNEL] if i < 130 else [HUMAN]
                legacy.execute("INSERT INTO games VALUES (?, ?, ?, ?, ?, ?, 'v3.0', 'active', 'guest v3.0')",
                               (i, i, str(i), header, len(moves), moves[-1]["san"]))
                legacy.executemany("INSERT INTO moves VALUES (?, ?, ?)",
                                   [(i, ply, json.dumps(m)) for ply, m in enumerate(moves, 1)])
            legacy.commit()
        finally:
            legacy.close()
        db = self.open_store()
        self.assertEqual(db.load()["id"], 7)
        self.assertEqual(db.load()["moves"], [HUMAN, KERNEL])
        self.assertEqual(db.history(scope="clean")["total"], 129)
        self.assertEqual(db.history()["stats"]["by_player"][0]["games"], 130)
        self.assertEqual(db.history()["games"][0]["id"], 130)
        self.assertEqual(db.history(scope="branches")["total"], 0)
        existing = db.load(7)
        existing["takebacks"] = 1
        db.save(existing)
        reopened = self.open_store()
        self.assertEqual(reopened.history(scope="clean")["total"], 128)
        self.assertEqual(reopened.load(), existing)


if __name__ == "__main__":
    unittest.main()

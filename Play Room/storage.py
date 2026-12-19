"""Local game journal. A game header, its move list and the active pointer commit together."""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime
import json
from pathlib import Path
import sqlite3
from threading import Lock


SCHEMA = """
CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY,
    started_us INTEGER NOT NULL,
    name TEXT NOT NULL,
    header TEXT NOT NULL,
    plies INTEGER NOT NULL,
    last_move TEXT NOT NULL,
    kernel TEXT NOT NULL,
    outcome TEXT NOT NULL,
    search_text TEXT NOT NULL,
    player TEXT NOT NULL,
    player_key TEXT NOT NULL,
    category TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS games_by_date ON games(started_us DESC, id DESC);
CREATE TABLE IF NOT EXISTS moves (
    game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    ply INTEGER NOT NULL,
    detail TEXT NOT NULL,
    PRIMARY KEY (game_id, ply)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS current_game (
    slot INTEGER PRIMARY KEY CHECK (slot = 1),
    game_id INTEGER NOT NULL REFERENCES games(id)
);
"""

SCOPES = {
    "all": "1",
    "original": "category <> 'branch'",
    "branches": "category = 'branch'",
    "clean": "category = 'clean'",
}


def _encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def played_by(game):
    """Look at actual replies, even if the user changed settings after a move."""
    return {move["kernel"] if move["source"] == "kernel" else "stockfish"
            for move in game["moves"] if move.get("source") in ("kernel", "stockfish")}


def _history_fields(header, kernel, has_reply):
    player = header["settings"]["human_name"]
    category = "original"
    if header.get("branch") is not None:
        category = "branch"
    elif (has_reply and kernel not in ("mixed", "stockfish")
          and not header.get("takebacks") and not header.get("changed_search")):
        category = "clean"
    return player, player.casefold(), category


def _upgrade_history(db):
    """Backfill older journals once, without replaying games or changing the current board."""
    with db:
        db.execute("BEGIN IMMEDIATE")
        columns = {row["name"] for row in db.execute("PRAGMA table_info(games)")}
        missing = {"player", "player_key", "category"} - columns
        if missing:
            for field in sorted(missing):
                db.execute(f"ALTER TABLE games ADD COLUMN {field} TEXT NOT NULL DEFAULT ''")
            # The old kernel column already distinguishes mixed and Stockfish games.
            # Check for a real engine turn so that a resignation on move one cannot
            # qualify purely because a kernel was selected in settings.
            after = 0
            while True:
                rows = db.execute(
                    """SELECT g.id, g.header, g.kernel, first.detail AS first, second.detail AS second
                       FROM games AS g
                       LEFT JOIN moves AS first ON first.game_id=g.id AND first.ply=1
                       LEFT JOIN moves AS second ON second.game_id=g.id AND second.ply=2
                       WHERE g.id > ? ORDER BY g.id LIMIT 128""", (after,),
                ).fetchall()
                if not rows:
                    break
                batch = []
                for row in rows:
                    has_reply = any(row[k] and json.loads(row[k]).get("source") == "kernel"
                                    for k in ("first", "second"))
                    fields = _history_fields(json.loads(row["header"]), row["kernel"], has_reply)
                    batch.append((*fields, row["id"]))
                db.executemany("UPDATE games SET player=?, player_key=?, category=? WHERE id=?", batch)
                after = rows[-1]["id"]
        db.execute("CREATE INDEX IF NOT EXISTS games_by_category ON games(category, started_us DESC, id DESC)")


def scored_game(game):
    """A timeout fixes the result, players and search settings at that ply."""
    line = game.get("continuation")
    if not line:
        return game
    return {**game, **line["official"], "moves": game["moves"][:line["ply"]]}


def _summary(game):
    header = {k: v for k, v in game.items() if k not in ("id", "name", "moves")}
    game = scored_game(game)
    settings = game["settings"]
    moves = game["moves"]
    result = game["result"]
    if result == "*":
        outcome = "active"
    elif result == "1/2-1/2":
        outcome = "draw"
    elif result in ("1-0", "0-1"):
        human_white = settings["human_color"] == "white"
        outcome = "loss" if human_white == (result == "1-0") else "win"
    else:
        raise ValueError("Invalid game result")

    used = played_by(game)
    if used:
        kernel = next(iter(used)) if len(used) == 1 else "mixed"
    else:
        kernel = "stockfish" if settings.get("stockfish") or settings.get("opening") else settings.get("kernel", "")
    search = " ".join([game["name"], settings.get("human_name", ""), kernel, *sorted(used)])
    last_san = moves[-1].get("san", "") if moves else ""
    return (_encode(header), len(moves), last_san, kernel, outcome, search.casefold(),
            *_history_fields(game, kernel, bool(used)))


class Store:
    """One thread-safe connection per local room, with history queries independent of move count."""

    def __init__(self, path):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = Lock()
        self._db = sqlite3.connect(path, timeout=5, check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        self._db.execute("PRAGMA foreign_keys = ON")
        self._db.execute("PRAGMA journal_mode = WAL")
        self._db.executescript(SCHEMA)
        _upgrade_history(self._db)

    def close(self):
        with self._lock:
            self._db.close()

    def create(self, settings, *, moves=None, paused=False, branch=None):
        now = datetime.now().astimezone()
        game = {
            "name": now.isoformat(sep=" ", timespec="microseconds"),
            "settings": deepcopy(settings),
            "result": "*",
            "reason": "",
            "paused": bool(paused),
            "moves": deepcopy(moves) if moves else [],
        }
        if branch is not None:
            game["branch"] = deepcopy(branch)
        with self._lock, self._db as db:
            row = db.execute(
                """INSERT INTO games
                   (started_us, name, header, plies, last_move, kernel, outcome, search_text,
                    player, player_key, category)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (round(now.timestamp() * 1_000_000), game["name"], *_summary(game)),
            )
            game["id"] = row.lastrowid
            self._write_moves(game)
        return game

    def save(self, game, *, tail_only=False):
        """The live board only appends, removes or annotates the last ply."""
        with self._lock, self._db as db:
            row = db.execute(
                """UPDATE games SET header=?, plies=?, last_move=?, kernel=?, outcome=?, search_text=?,
                                    player=?, player_key=?, category=?
                   WHERE id=? AND name=?""",
                (*_summary(game), game["id"], game["name"]),
            )
            if row.rowcount != 1:
                raise KeyError("Unknown game")
            self._write_moves(game, tail_only)

    def _write_moves(self, game, tail_only=False):
        game_id = game["id"]
        moves = game["moves"]
        # Persist corrections to earlier evaluations, while leaving identical rows alone.
        self._db.execute("DELETE FROM moves WHERE game_id=? AND ply>?", (game_id, len(moves)))
        first = max(0, len(moves) - 1) if tail_only else 0
        self._db.executemany(
            """INSERT INTO moves(game_id, ply, detail) VALUES (?, ?, ?)
               ON CONFLICT(game_id, ply) DO UPDATE SET detail=excluded.detail
               WHERE moves.detail <> excluded.detail""",
            ((game_id, i + 1, _encode(moves[i])) for i in range(first, len(moves))),
        )
        self._db.execute(
            """INSERT INTO current_game VALUES (1, ?)
               ON CONFLICT(slot) DO UPDATE SET game_id=excluded.game_id
               WHERE current_game.game_id <> excluded.game_id""",
            (game_id,),
        )

    def load(self, game_id=None):
        """Read the active game or inspect a specific game without activating it."""
        with self._lock, self._db as db:
            db.execute("BEGIN")
            row = db.execute(
                """SELECT id, name, header FROM games
                   WHERE id=coalesce(?, (SELECT game_id FROM current_game WHERE slot=1))""",
                (game_id,),
            ).fetchone()
            if row is None:
                return None
            moves = db.execute("SELECT detail FROM moves WHERE game_id=? ORDER BY ply", (row["id"],))
            return {
                "id": row["id"], "name": row["name"], **json.loads(row["header"]),
                "moves": [json.loads(move["detail"]) for move in moves],
            }

    def history(self, limit=50, offset=0, query="", scope="all"):
        """Return one newest-first page and engine-side statistics across all matching games."""
        if scope not in SCOPES:
            raise ValueError("Unknown history scope.")
        where = f"(plies > 0 OR outcome <> 'active') AND {SCOPES[scope]}"
        args = ()
        if query.strip():
            where += " AND instr(search_text, ?) > 0"
            args = (query.strip().casefold(),)

        def group_by(label, key):
            return [dict(row) for row in db.execute(
                f"""SELECT {label}, count(*) AS games, sum(outcome <> 'active') AS completed,
                           sum(outcome='win') AS wins, sum(outcome='loss') AS losses,
                           sum(outcome='draw') AS draws, sum(outcome='active') AS active
                    FROM games WHERE {where} GROUP BY {key} ORDER BY games DESC, {key}""",
                args,
            )]

        with self._lock, self._db as db:
            db.execute("BEGIN")
            groups = group_by("kernel", "kernel")
            counts = ("games", "completed", "wins", "losses", "draws", "active")
            stats = {key: sum(group[key] for group in groups) for key in counts}
            stats["by_kernel"] = groups
            stats["by_player"] = group_by("min(player) AS player", "player_key")
            rows = db.execute(
                f"""SELECT id, name, header, plies, last_move, kernel FROM games WHERE {where}
                    ORDER BY started_us DESC, id DESC LIMIT ? OFFSET ?""",
                (*args, max(1, int(limit)), max(0, int(offset))),
            )
            games = []
            for row in rows:
                item = dict(row)
                header = json.loads(item.pop("header"))
                if "continuation" in header:
                    item["continued"] = True
                    header.update(header["continuation"]["official"])
                item.update({key: header[key] for key in ("settings", "result", "reason", "paused")})
                item.update(branch=header.get("branch"), takebacks=header.get("takebacks", 0),
                            changed_search=header.get("changed_search", False))
                games.append(item)
            return {"games": games, "total": stats["games"], "stats": stats}

"""One local board. All moves, flag falls and engine replies go through one lock."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import datetime
from time import monotonic
import secrets
import threading

import chess
import chess.pgn

from engines import MAX_WORKERS, Cancelled, Engines, versions
from storage import played_by, scored_game


DEFAULTS = dict(human_name="You", human_color="white", kernel="v3.0",
                workers=min(4, MAX_WORKERS), seconds=3, opening=0,
                human_time=600, engine_time=600, increment=0,
                stockfish=False, manual=False, hide_evals=False)
LIMITS = {"workers": (1, MAX_WORKERS), "seconds": (1, 3600), "opening": (0, 200),
          "human_time": (0, 86400), "engine_time": (0, 86400), "increment": (0, 600)}


def integer(value, low, high):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f"Enter a whole number from {low} to {high}.")
    return value


def settings_for(values, available, base=DEFAULTS):
    if not isinstance(values, dict) or values.keys() - DEFAULTS.keys():
        raise ValueError("Unknown game setting.")
    # Older games predate optional display switches.
    result = {**DEFAULTS, **base, **values}
    for name, bounds in LIMITS.items():
        integer(result[name], *bounds)
    if result["kernel"] not in available:
        raise ValueError("Select an installed kernel.")
    if result["human_color"] not in ("white", "black"):
        raise ValueError("Choose a side.")
    if not isinstance(result["human_name"], str):
        raise ValueError("Enter a player name.")
    name = result["human_name"].strip() or "You"
    if len(name) > 48 or not name.isprintable():
        raise ValueError("Use a player name of up to 48 printable characters.")
    result["human_name"] = name
    for key in ("stockfish", "manual", "hide_evals"):
        if type(result[key]) is not bool:
            raise ValueError("Invalid switch value.")
    return result


def starting_clocks(settings):
    return {side: settings["human_time" if settings["human_color"] == side else "engine_time"] or None
            for side in ("white", "black")}


def replay(moves):
    board = chess.Board()
    for item in moves:
        board.push_uci(item["uci"])
    return board


def finished(board):
    return board.is_game_over() or board.is_repetition(3) or board.is_fifty_moves()


def pgn(game):
    full_moves = game["moves"]
    game = scored_game(game)
    record = chess.pgn.Game()
    cfg = game["settings"]
    stamp = datetime.fromisoformat(game["name"])
    record.headers.update(Event="Mr. Bits Play Room", Site="Local",
                          Date=stamp.strftime("%Y.%m.%d"), Time=stamp.strftime("%H:%M:%S"),
                          Result=game["result"])
    def control(seconds):
        return f"{seconds}+{cfg['increment']}" if seconds else "-"

    if cfg["human_time"] == cfg["engine_time"]:
        record.headers["TimeControl"] = control(cfg["human_time"])
    else:
        record.headers["TimeControl"] = "?"
        for side in ("white", "black"):
            key = "human_time" if side == cfg["human_color"] else "engine_time"
            record.headers[side.title() + "TimeControl"] = control(cfg[key])
    if game.get("reason"):
        record.headers["Termination"] = "time forfeit" if game["reason"].startswith("Time expired") else "normal"
        record.headers["EndReason"] = game["reason"]
    if game.get("branch"):
        record.headers["ParentGame"] = game["branch"]["name"]
        record.headers["BranchPly"] = str(game["branch"]["ply"])
    if game.get("takebacks"):
        record.headers["Takebacks"] = str(game["takebacks"])
    players = played_by(game)
    if not players:
        players.add("stockfish" if cfg["stockfish"] or cfg["opening"] else cfg["kernel"])
    if players == {"stockfish"}:
        engine = "Stockfish"
    elif "stockfish" in players:
        engine = "Mr. Bits + Stockfish"
    else:
        engine = "Mr. Bits"
    for side in ("white", "black"):
        player = cfg["human_name"] if side == cfg["human_color"] else engine
        record.headers[side.title()] = player.replace('"', "'").replace("\\", "/")
    node = record
    for item in game["moves"]:
        node = node.add_variation(chess.Move.from_uci(item["uci"]))
        if item["source"] != "human":
            source = item["kernel"] if item["source"] == "kernel" else "Stockfish"
            details = [source, f"depth {item['depth']}", f"{item['ms']} ms"]
            if item.get("workers"):
                unit = "threads" if item["source"] == "stockfish" else "workers"
                details.append(f"{item['workers']} {unit}")
            budget = item.get("budget", {})
            if budget.get("emergency"):
                details.append("low clock fallback")
            elif "depth" in budget:
                details.append(f"fixed depth {budget['depth']}")
            elif "seconds" in budget:
                details.append(f"budget {budget['seconds']} s")
            node.comment = " | ".join(details)
        if item["clocks"][item["color"]] is not None:
            node.set_clock(item["clocks"][item["color"]])
    if len(full_moves) > len(game["moves"]):
        extra = []
        for index in range(len(game["moves"]), len(full_moves)):
            if index % 2 == 0 or index == len(game["moves"]):
                extra.append(str(index // 2 + 1) + ("..." if index % 2 else "."))
            extra.append(full_moves[index]["san"])
        node.comment = (node.comment + " Unscored continuation after timeout " + " ".join(extra)).strip()
    return str(record) + "\n"


class StalePosition(Exception):
    pass


class Room:
    def __init__(self, store, engines=None):
        self.db = store
        self.engines = engines or Engines()
        self.available = versions()
        self.changed = threading.Condition()
        self.executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="room")
        self.search = None
        self.evaluating = None
        self.reviewing = None
        self.closed = False
        self.error = ""
        self.revision = 0
        self.token = secrets.token_hex(12)
        self.game = store.load()
        if self.game is None:
            self.game = store.create(DEFAULTS.copy())
        elif self.line["result"] == "*" and (self.game["moves"] or self.game["settings"]["human_color"] == "black"):
            self.game["paused"] = True
            self.db.save(self.game)
        self.board = replay(self.game["moves"])
        self.since = monotonic()
        with self.changed:
            self._refresh()
        self.timer = threading.Thread(target=self._watch_clock, daemon=True)
        self.timer.start()

    @property
    def cfg(self):
        return self.game["settings"]

    @property
    def turn(self):
        return "white" if self.board.turn else "black"

    @property
    def line(self):
        """Only the unscored line can finish again after a timeout."""
        return self.game.get("continuation", self.game)

    @property
    def live(self):
        return self.line["result"] == "*" and not self.game["paused"]

    @property
    def engine_turn(self):
        return self.turn != self.cfg["human_color"]

    def _tick(self):
        # The human's first move starts a fresh game. An engine opening starts immediately.
        return self.live and (self.engine_turn or bool(self.game["moves"]))

    def _clocks(self):
        values = self.game.get("clocks", starting_clocks(self.cfg)).copy()
        if self._tick() and values[self.turn] is not None:
            values[self.turn] = max(0, values[self.turn] - (monotonic() - self.since))
        return values

    def _freeze(self):
        self.game["clocks"] = self._clocks()
        self.since = monotonic()

    def _notify(self):
        self.revision += 1
        self.changed.notify_all()

    def _watch_clock(self):
        with self.changed:
            while not self.closed:
                if self._flag():
                    continue
                remaining = self._clocks()[self.turn] if self._tick() else None
                self.changed.wait(remaining)

    def _flag(self):
        if not self._tick() or self._clocks()[self.turn] != 0:
            return False
        self._freeze()
        drawn = self.board.has_insufficient_material(not self.board.turn)
        result = "1/2-1/2" if drawn else ("0-1" if self.board.turn else "1-0")
        self.game.update(result=result, reason="Time expired · insufficient material" if drawn else "Time expired")
        self._refresh()
        return True

    def _stop_search(self):
        if self.search is not None:
            self.search.set()
            self.search = None

    def _search_key(self, cfg, override):
        """Only compare settings that affect the engine currently on move."""
        stockfish = cfg["stockfish"] or self.board.ply() // 2 < cfg["opening"]
        workers = cfg["workers"] if stockfish else min(cfg["workers"], self.board.legal_moves.count())
        return (None if stockfish else cfg["kernel"], workers, override or {"seconds": cfg["seconds"]})

    def _refresh(self, *, evaluate=True, keep_search=False):
        if not keep_search:
            self._stop_search()
        if self.reviewing is not None:
            self.reviewing.set()
        self.token = secrets.token_hex(12)
        if evaluate:
            self._start_evaluations()
        self.db.save(self.game, tail_only=True)
        if self.live and self.engine_turn and self.search is None:
            self.search = threading.Event()
            clock = self.game.get("clocks", starting_clocks(self.cfg))[self.turn]
            deadline = self.since + clock if clock is not None else None
            self.executor.submit(self._reply, self.search, self.board.copy(), self.cfg.copy(),
                                 self.game.get("override"), self.game["id"], deadline)
        self._notify()

    def _eval_row(self):
        return self.game["moves"][-1] if self.game["moves"] else self.game

    def _start_evaluations(self):
        if self.evaluating is not None:
            self.evaluating.set()
        self.evaluating = threading.Event()
        values = self._eval_row().setdefault("evaluations", {})
        self._eval_row()["eval_kernel"] = self.cfg["kernel"]
        terminal = finished(self.board)
        for key in ("kernel", "stockfish"):
            prior = values.get(key, {})
            variant = self.cfg["kernel"]
            if prior and not prior.get("error") and (key == "stockfish" or prior.get("kernel") == variant):
                continue
            values.pop(key, None)
            if terminal:
                mate = (-1 if self.board.turn else 1) if self.board.is_checkmate() else None
                values[key] = dict(cp=0, mate=mate, terminal=True, kernel=variant)
            else:
                self.executor.submit(self._evaluate, self.evaluating, self.board.copy(), key,
                                     variant, self.game["id"])

    def _preview(self, event, board, key, kernel, game_id):
        try:
            info = self.engines.evaluate(board, kernel=kernel, stockfish=key == "stockfish",
                                         cancel=event, game_id=game_id)
            score = {field: info.get(field) for field in ("cp", "mate", "depth", "ms", "move", "nodes")}
            score["kernel"] = kernel
        except Cancelled:
            return None
        except Exception as exc:
            return {"error": str(exc)[:500]}
        return score

    def _evaluate(self, event, board, key, kernel, game_id):
        if event.is_set():
            return
        score = self._preview(event, board, key, kernel, game_id)
        with self.changed:
            if score and not event.is_set() and self.evaluating is event:
                self._eval_row()["evaluations"][key] = score
                self.db.save(self.game, tail_only=True)
                self._notify()

    def review_scores(self, body):
        """A quick reply can interrupt a preview. Fill missing scores on demand."""
        with self.changed:
            if self.closed or body.get("token") != self.token:
                raise StalePosition("The board changed.")
            game = self.db.load(integer(body.get("id"), 1, 2**63 - 1))
            if not game:
                raise ValueError("Game not found.")
            ply = integer(body.get("ply"), 0, len(game["moves"]))
            if self.reviewing is not None:
                self.reviewing.set()
            self.reviewing = event = threading.Event()
        row = game["moves"][ply - 1] if ply else game
        scores = row.get("evaluations", {})
        variant = row.get("eval_kernel", game["settings"]["kernel"])
        board = replay(game["moves"][:ply])
        if not finished(board):
            for key in ("kernel", "stockfish"):
                if key not in scores and not event.is_set():
                    scores[key] = self._preview(event, board, key, variant, game["id"])
        return {} if event.is_set() else scores

    def _reply(self, event, board, cfg, override, game_id, deadline):
        if event.is_set():
            return
        use_sf = cfg["stockfish"] or board.ply() // 2 < cfg["opening"]
        budget = override or {}
        seconds = budget.get("seconds", cfg["seconds"])
        try:
            info = self.engines.search(board, kernel=cfg["kernel"], workers=cfg["workers"],
                                       seconds=seconds, depth=budget.get("depth"),
                                       stockfish=use_sf, cancel=event, game_id=game_id,
                                       clock_deadline=deadline)
            move = board.parse_uci(info["move"])
            if move not in board.legal_moves:
                raise ValueError("Engine returned an illegal move.")
        except Cancelled:
            return
        except Exception as exc:
            with self.changed:
                if event is self.search and not self._flag():
                    self._freeze()
                    self.error = str(exc)[:650] or "Search failed. Try a different kernel."
                    self.game["paused"] = True
                    self._refresh(evaluate=False)
            return
        with self.changed:
            if event is self.search and not self._flag():
                data = {key: info.get(key) for key in ("source", "kernel", "depth", "nodes", "ms",
                                                       "workers", "answered", "cp", "mate")}
                data["budget"] = info.get("budget") or budget or {"seconds": seconds}
                self._commit(move, data)

    def _clear_timed_override(self):
        # A seconds override belongs to one reply. Fixed depth belongs to the
        # game until the player explicitly switches back to Time.
        if "seconds" in (self.game.get("override") or {}):
            self.game.pop("override")

    def _commit(self, move, data):
        self._freeze()
        color = self.turn
        clock = self.game["clocks"][color]
        if clock is not None:
            self.game["clocks"][color] = clock + self.cfg["increment"]
        if self.engine_turn and self.game.get("override"):
            self.game["changed_search"] = True
            self._clear_timed_override()
        captured = self.board.piece_at(move.to_square)
        if self.board.is_en_passant(move):
            captured = chess.Piece(chess.PAWN, not self.board.turn)
        data.update(uci=move.uci(), san=self.board.san(move), color=color,
                    captured=captured.symbol() if captured else None, clocks=self.game["clocks"].copy())
        self.board.push(move)
        data["fen"] = self.board.fen()
        self.game["moves"].append(data)
        outcome = self.board.outcome()
        if outcome:
            self.line.update(result=outcome.result(), reason=outcome.termination.name.replace("_", " ").capitalize())
        elif self.board.is_repetition(3) or self.board.is_fifty_moves():
            self.line.update(result="1/2-1/2", reason="Fifty-move rule" if self.board.is_fifty_moves() else "Threefold repetition")
        elif self.engine_turn and self.cfg["manual"]:
            self.game["paused"] = True
        self._refresh()

    def _pause(self):
        self._freeze()
        self._stop_search()
        self.game["paused"] = True
        self.db.save(self.game, tail_only=True)

    def _restore(self):
        self.board = replay(self.game["moves"])
        self.since = monotonic()
        self._clear_timed_override()
        self.game["clocks"] = (self.game["moves"][-1]["clocks"].copy()
                               if self.game["moves"] else starting_clocks(self.cfg))
        if "continuation" in self.game:
            self.game["clocks"] = {"white": None, "black": None}
        self.line.update(result="*", reason="")
        self.game["paused"] = self.engine_turn

    def action(self, body):
        with self.changed:
            self._flag()
            if self.closed or body.get("token") != self.token:
                raise StalePosition("The board changed. Please try again.")
            op = body.get("action")
            if self.line["result"] != "*" and op not in ("new", "load", "fork", "undo", "continue_untimed"):
                raise ValueError("The game has ended.")
            self.error = ""
            evaluate = False
            keep_search = False
            if op == "move":
                if not self.live or self.engine_turn:
                    raise ValueError("Wait for your turn.")
                move = self.board.parse_uci(str(body.get("uci")))
                if move not in self.board.legal_moves:
                    raise ValueError("Illegal move.")
                self._commit(move, {"source": "human", "kernel": None})
                return self._state()
            if op == "new":
                cfg = settings_for(body.get("settings"), self.available)
                if self.live:
                    self._pause()
                self.game = self.db.create(cfg, paused=cfg["manual"] and cfg["human_color"] == "black")
                self.board = chess.Board()
                self.since = monotonic()
                evaluate = True
            elif op in ("load", "fork", "continue_untimed"):
                game = self.db.load(integer(body.get("id"), 1, 2**63 - 1))
                if game is None:
                    raise ValueError("Game not found.")
                if op == "load" and game.get("continuation", game)["result"] != "*":
                    raise ValueError("Play from an earlier position to continue this game.")
                if op == "continue_untimed":
                    if "continuation" in game or not game["reason"].startswith("Time expired"):
                        raise ValueError("Only a timed-out game can continue without clocks.")
                    if finished(replay(game["moves"])):
                        raise ValueError("This position has no further play.")
                if op == "fork":
                    ply = integer(body.get("ply"), 0, len(game["moves"]))
                    moves = game["moves"][:ply]
                    if finished(replay(moves)):
                        raise ValueError("Choose an earlier position.")
                if self.live:
                    self._pause()
                if op == "fork":
                    self.game = self.db.create(game["settings"], moves=moves, paused=True,
                                               branch={"id": game["id"], "name": game["name"], "ply": ply})
                    if "depth" in (game.get("override") or {}):
                        self.game["override"] = game["override"].copy()
                    self._restore()
                else:
                    self.game = game
                    self.board = replay(game["moves"])
                    self.game["paused"] = op == "load"
                    if op == "continue_untimed":
                        game["continuation"] = {
                            "ply": len(game["moves"]), "result": "*", "reason": "",
                            "official": {"settings": game["settings"].copy(), "clocks": game["clocks"].copy(),
                                         "takebacks": game.get("takebacks", 0),
                                         "changed_search": game.get("changed_search", False)},
                        }
                        game["clocks"] = {"white": None, "black": None}
                    self.since = monotonic()
                evaluate = True
            elif op == "undo":
                if not self.game["moves"]:
                    raise ValueError("There are no moves to undo.")
                if (self.game["reason"].startswith("Time expired") and
                        len(self.game["moves"]) <= self.line.get("ply", len(self.game["moves"]))):
                    raise ValueError("The timed result is saved. Use Play from here to try an earlier position.")
                self.game["moves"].pop()
                self.game["takebacks"] = self.game.get("takebacks", 0) + 1
                self._restore()
                evaluate = True
            elif op == "pause":
                self._pause()
            elif op == "resume":
                if not self.game["paused"]:
                    raise ValueError("The game is already live.")
                self.since = monotonic()
                self.game["paused"] = False
            elif op == "resign":
                self._freeze()
                self.line.update(result="0-1" if self.cfg["human_color"] == "white" else "1-0", reason="Resignation")
            elif op == "settings":
                updates = body.get("settings", {})
                if not isinstance(updates, dict) or updates.keys() & {"human_color", "human_time", "engine_time", "increment"}:
                    raise ValueError("Set side and clocks when starting a game.")
                cfg = settings_for(updates, self.available, self.cfg)
                budget = body.get("override", self.game.get("override"))
                if budget is not None:
                    if not isinstance(budget, dict) or set(budget) not in ({"seconds"}, {"depth"}):
                        raise ValueError("Choose either seconds or depth.")
                    if "depth" in budget:
                        if integer(budget["depth"], 2, 30) % 2:
                            raise ValueError("The kernel searches even depths only.")
                    else:
                        integer(budget["seconds"], 1, 3600)
                evaluate = cfg["kernel"] != self.cfg["kernel"]
                if cfg["manual"] and not self.cfg["manual"] and self.engine_turn:
                    self._freeze()
                    self.game["paused"] = True
                if self.search is not None and self.live:
                    keep_search = (self._search_key(self.cfg, self.game.get("override")) ==
                                   self._search_key(cfg, budget))
                search_fields = ("kernel", "workers", "seconds", "opening", "stockfish")
                if self.game["moves"] and any(cfg[key] != self.cfg[key] for key in search_fields):
                    self.game["changed_search"] = True
                self.game.update(settings=cfg, override=budget)
            else:
                raise ValueError("Unknown command.")
            self._refresh(evaluate=evaluate, keep_search=keep_search)
            return self._state()

    def _state(self):
        return dict(game=deepcopy(self.game), revision=self.revision, token=self.token,
                    turn=self.turn, fen=self.board.fen(), legal=[m.uci() for m in self.board.legal_moves],
                    thinking=self.search is not None, error=self.error, clocks=self._clocks(),
                    running=self.turn if self._tick() else None,
                    versions=self.available, max_workers=MAX_WORKERS, defaults=DEFAULTS)

    def state(self, after=-1):
        with self.changed:
            self.changed.wait_for(lambda: after != self.revision or self.closed, timeout=12)
            if after == self.revision:
                return None
            return self._state()

    def close(self):
        with self.changed:
            self.closed = True
            if self.live and (self.game["moves"] or self.engine_turn):
                self._pause()
            self._stop_search()
            if self.evaluating is not None:
                self.evaluating.set()
            if self.reviewing is not None:
                self.reviewing.set()
            self.changed.notify_all()
        self.executor.shutdown(wait=True, cancel_futures=True)
        self.timer.join()
        self.engines.close()
        self.db.close()

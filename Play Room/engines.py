"""Local chess workers. Each search owns a snapshot and a cancellation event."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import itertools
import json
import os
from pathlib import Path
import queue
import random
import shutil
import subprocess
import sys
import threading
import time

import chess
from worker_job import WorkerJob


HERE = Path(__file__).resolve().parent
ENGINE_DIR = HERE.parent / "lichess-bot-master" / "engines"
STOCKFISH = ENGINE_DIR / "stockfish" / "stockfish-windows-x86-64-avx2.exe"
MAX_WORKERS = min(64, getattr(os, "process_cpu_count", os.cpu_count)() or 1)
HIDDEN = getattr(subprocess, "CREATE_NO_WINDOW", 0)

# Share discovery, source dependency tracking and the native compiler recipe with
# the bot. Importing the launcher itself would also pull in its application setup.
sys.path.insert(0, str(ENGINE_DIR / "Kernels"))
try:
    import kernel_tools
finally:
    sys.path.pop(0)


class Cancelled(Exception):
    """The game moved on while a request was in flight."""


def versions() -> list[str]:
    return kernel_tools.versions()


def _kernel_binary(version: str) -> Path:
    if version not in versions():
        raise ValueError("Choose an installed Mr. Bits kernel.")
    kernel_tools.require_weights(version)
    source, binary = kernel_tools.paths(version)
    inputs = kernel_tools.inputs(source, ENGINE_DIR)
    receipt_path = binary.with_suffix(".build.json")
    if binary.is_file() and receipt_path.is_file():
        try:
            receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
            if kernel_tools.validate_receipt(
                receipt, inputs, kernel_tools.recipe(source, ENGINE_DIR), binary,
                source=source, engines=ENGINE_DIR,
            ):
                return binary
        except (ValueError, OSError, TypeError, AttributeError):
            pass

    # A stale shared binary might be in use by the online bot. Mirror only the
    # compiler's actual project inputs and let the normal builder cache our copy.
    private = HERE / "runtime" / "builds" / version
    for name, digest in inputs.items():
        target = private / name
        if not target.is_file() or kernel_tools.digest(target) != digest:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ENGINE_DIR / name, target)
    return kernel_tools.build_kernel(version, engines=private)


class _Job:
    def __init__(self, cancel: threading.Event, shutting_down: threading.Event):
        self.cancel = cancel
        self.shutting_down = shutting_down

    def check(self):
        if self.cancel.is_set() or self.shutting_down.is_set():
            raise Cancelled()


class _Child:
    """A single long-lived stdin/stdout connection, with one reader per child."""

    def __init__(self, executable: Path):
        env = os.environ.copy()
        env.setdefault("MRBITS_NEURAL_WEIGHTS_DIR", str(ENGINE_DIR / "Neural Networks"))
        compiler = shutil.which("g++")
        if compiler:
            env["PATH"] = str(Path(compiler).parent) + os.pathsep + env.get("PATH", "")
        self.name = executable.name
        self.lines = queue.SimpleQueue()
        self.threads = 1
        self.game_id = None
        try:
            self.process = subprocess.Popen(
                [str(executable)], cwd=ENGINE_DIR, env=env, creationflags=HIDDEN,
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                encoding="utf-8", errors="replace",
            )
        except OSError as exc:
            raise RuntimeError(f"Could not start {self.name}. {exc}") from exc
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()

    def _read(self):
        try:
            for line in self.process.stdout:
                self.lines.put(line.rstrip())
        finally:
            self.lines.put(None)

    def send(self, line: str):
        self.process.stdin.write(line + "\n")
        self.process.stdin.flush()

    def receive(self, job: _Job, deadline: float | None) -> str:
        while True:
            job.check()
            if deadline is not None and time.monotonic() >= deadline:
                raise TimeoutError(f"{self.name} exceeded its response time. Try a lighter kernel or a longer move.")
            try:
                line = self.lines.get(timeout=.02)
            except queue.Empty:
                continue
            if line is None:
                raise RuntimeError(f"{self.name} closed its output. Check its dependencies and Windows protection history.")
            return line

    def handshake(self, job: _Job, stockfish: bool):
        deadline = time.monotonic() + 10
        if stockfish:
            while self.receive(job, deadline) != "uciok":
                pass
        else:
            hello = json.loads(self.receive(job, deadline))
            if hello.get("type") != "ready" or hello.get("protocol") != 1:
                raise RuntimeError(f"{self.name} did not acknowledge the worker protocol.")

    def dispose(self):
        self.process.wait()
        self.reader.join()
        self.process.stdin.close()
        self.process.stdout.close()


class _Pool:
    """Only one request at a time can own a pool or consume its replies."""

    def __init__(self):
        self.lock = threading.Lock()
        self.job = WorkerJob()
        self.binary = None
        self.children: list[_Child] = []

    def discard(self, keep: int = 0):
        retired = self.children[keep:]
        del self.children[keep:]
        for child in retired:
            if child.process.poll() is None:
                child.process.kill()
        for child in retired:
            child.dispose()

    def prepare(self, binary: Path, count: int, job: _Job):
        if binary != self.binary or any(c.process.poll() is not None for c in self.children):
            self.discard()
            self.binary = binary
        self.discard(count)
        ready = len(self.children)
        while len(self.children) < count:
            job.check()
            child = _Child(binary)
            self.children.append(child)
            self.job.attach(child.process)
            child.send("uci" if binary == STOCKFISH else '{"type":"hello"}')
        for child in self.children[ready:]:
            child.handshake(job, binary == STOCKFISH)


def _move_budget(seconds: float, depth: int | None, clock_deadline: float | None,
                 *, stockfish: bool) -> dict:
    """Charge startup and worker queue time before allocating actual search time."""
    if depth is not None:
        return {"depth": depth}
    if clock_deadline is None:
        return {"seconds": seconds}
    left = clock_deadline - time.monotonic()
    if left <= 0:
        raise TimeoutError("The game clock expired before search could begin.")
    # Keep some time for pipe traffic and scheduling, even in the last second.
    usable = left - min(.120, left * .20)
    if seconds <= usable:
        return {"seconds": seconds}
    if stockfish:
        return {"seconds": max(1, int(usable * 1000)) / 1000}
    if usable < 1:
        # Native timed requests only accept whole seconds. Try the shallowest
        # real search. The room's clock can still cancel it on flag fall.
        return {"depth": 2, "emergency": True}
    return {"seconds": int(usable)}


def _stockfish(child: _Child, board: chess.Board, history: list[str], workers: int,
               seconds: float, depth: int | None, job: _Job, game_id: int | None = None,
               clock_deadline: float | None = None) -> dict:
    if workers != child.threads:
        child.send(f"setoption name Threads value {workers}")
        child.threads = workers
    # The first Stockfish turn of a game can be Black's reply or a takeover
    # many moves in. Reset the transposition table even with nonempty history.
    if game_id is None or game_id != child.game_id or not history:
        child.send("ucinewgame")
        child.game_id = game_id
    child.send("isready")
    deadline = time.monotonic() + 10
    while child.receive(job, deadline) != "readyok":
        pass
    child.send("position startpos" + (" moves " + " ".join(history) if history else ""))
    budget = _move_budget(seconds, depth, clock_deadline, stockfish=True)
    seconds = budget.get("seconds", seconds)
    child.send(f"go depth {depth}" if depth else f"go movetime {round(seconds * 1000)}")
    deadline = None if depth else time.monotonic() + seconds + 2
    score = None
    while True:
        words = child.receive(job, deadline).split()
        if words[:1] == ["bestmove"]:
            move = words[1]
            break
        if words[:2] != ["info", "depth"] or "score" not in words:
            continue
        index = words.index("score")
        kind = words[index + 1]
        if kind not in ("cp", "mate"):
            continue
        value = int(words[index + 2]) * (1 if board.turn else -1)
        score = {"cp": None, "mate": None, kind: value, "depth": int(words[2]),
                 "nodes": int(words[words.index("nodes") + 1]) if "nodes" in words else 0}
    if not score or move not in (m.uci() for m in board.legal_moves):
        raise RuntimeError("Stockfish returned no legal move and score for this position.")
    return dict(score, move=move, workers=workers, source="stockfish", budget=budget)


def _kernel(children: list[_Child], board: chess.Board, history: list[str], moves: list[str],
            seconds: int, depth: int | None, job: _Job, ids, preview_limit: float | None) -> dict:
    # Match ChessState::getEngineMoveWithThreading, including the one-slot offset.
    random.shuffle(moves)
    buckets = [[] for _ in children]
    for number, move in enumerate(moves, 1):
        buckets[number % len(children)].append(move)
    requests = []
    for child, roots in zip(children, buckets):
        job.check()
        request_id = next(ids)
        requests.append((child, roots, request_id))
        child.send(json.dumps({
            "type": "search", "id": request_id, "previousMoves": history,
            "engineColor": board.turn, "movesForThisThread": roots,
            "allowedEngineTimeInSeconds": seconds, "maxDepth": depth or 0,
            "bestMove": "", "bestMoveScore": 0, "report": "",
        }, separators=(",", ":")))

    deadline = None if depth else time.monotonic() + seconds + 2
    if preview_limit is not None:
        deadline = time.monotonic() + preview_limit
    replies = []
    nodes = 0
    for child, roots, request_id in requests:
        reply = json.loads(child.receive(job, deadline))
        if reply.get("id") != request_id or reply.get("type") != "result":
            raise RuntimeError(f"{child.name} rejected the search. {reply.get('message', 'Mismatched response.')}")
        nodes += reply.get("totalNodes", 0)
        if not depth and reply.get("status") == "no_completed_depth":
            continue
        if (reply.get("status") != "ok" or reply.get("bestMove") not in roots
                or type(reply.get("score")) is not int or (depth and reply["depth"] != depth)):
            raise RuntimeError(f"{child.name} returned an invalid or incomplete search result.")
        replies.append(reply)
    if not replies:
        raise RuntimeError("No worker completed its first depth. Increase the move time or choose a fixed depth.")
    best = max(replies, key=lambda r: (r["score"], r["bestMove"]))
    cp = best["score"] * (1 if board.turn else -1)
    mate = None
    # The legal-search family encodes distance in plies. Display signed moves.
    if 1_000_000 - 128 <= abs(cp) < 1_000_000:
        mate = ((1_000_000 - abs(cp) + 1) // 2) * (1 if cp > 0 else -1)
        cp = None
    return {"move": best["bestMove"], "cp": cp, "mate": mate, "depth": best["depth"],
            "workers": len(children), "answered": len(replies), "nodes": nodes, "source": "kernel"}


class Engines:
    """Game searches and position previews run independently, using White scores."""

    def __init__(self):
        self._stop = threading.Event()
        self._ids = itertools.count(1)
        # Only one side is automated. Handing it to Stockfish releases the
        # previous kernel's processes, including any large neural weights.
        self._playing = _Pool()
        self._previews = {False: _Pool(), True: _Pool()}
        self._build_lock = threading.Lock()
        self._builder = ThreadPoolExecutor(max_workers=2, thread_name_prefix="build")
        self._builds = {}

    def _binary(self, kernel: str, job: _Job) -> Path:
        # The preview and the move may request the same missing build together.
        # Let an in-flight compiler finish its atomic install even on takeback.
        # Neither a cancelled search nor a switch to another version waits on it.
        with self._build_lock:
            job.check()
            build = self._builds.get(kernel)
            if build is None or (build.done() and build.exception() is not None):
                build = self._builder.submit(_kernel_binary, kernel)
                self._builds[kernel] = build
        while not build.done():
            job.check()
            job.cancel.wait(.02)
        job.check()
        return build.result()

    def search(self, board: chess.Board, *, kernel: str, workers: int, seconds: int,
               cancel: threading.Event, depth: int | None = None, stockfish: bool = False,
               game_id: int | None = None, clock_deadline: float | None = None) -> dict:
        if type(seconds) is not int or not 1 <= seconds <= 3600:
            raise ValueError("Move time must be 1–3600 whole seconds.")
        if type(workers) is not int or not 1 <= workers <= MAX_WORKERS:
            raise ValueError(f"Choose between 1 and {MAX_WORKERS} workers.")
        if depth is not None and (type(depth) is not int or depth not in range(2, 31, 2)):
            raise ValueError("Fixed depth must be an even number from 2 through 30.")
        return self._run(board, kernel, workers, seconds, depth, stockfish, False, cancel,
                         game_id, clock_deadline)

    def evaluate(self, board: chess.Board, *, kernel: str, stockfish: bool,
                 cancel: threading.Event, game_id: int | None = None) -> dict:
        return self._run(board, kernel, 1, .15 if stockfish else 1, None if stockfish else 2,
                         stockfish, True, cancel, game_id, None)

    def _run(self, board, kernel, workers, seconds, depth, stockfish, preview, cancel,
             game_id, clock_deadline):
        job = _Job(cancel, self._stop)
        job.check()
        if board.chess960 or board.root().fen() != chess.STARTING_FEN:
            raise ValueError("This kernel requires a standard board and the complete move history.")
        moves = [m.uci() for m in board.legal_moves]
        if not moves:
            raise ValueError("There are no legal moves in the current position.")
        history = [m.uci() for m in board.move_stack]
        binary = STOCKFISH if stockfish else self._binary(kernel, job)
        pool = self._previews[stockfish] if preview else self._playing
        with pool.lock:
            job.check()
            start = time.monotonic()
            try:
                pool.prepare(binary, 1 if stockfish else min(len(moves), workers), job)
                if stockfish:
                    result = _stockfish(pool.children[0], board, history, workers, seconds, depth,
                                        job, game_id, clock_deadline)
                else:
                    # The two Large beam searches can take seconds even for a
                    # single depth-two preview. They still run off the UI thread.
                    preview_limit = 4 if kernel in ("v3.6", "v3.7") else 1.5
                    budget = _move_budget(seconds, depth, clock_deadline, stockfish=False)
                    result = _kernel(pool.children, board, history, moves,
                                     budget.get("seconds", seconds), budget.get("depth"), job,
                                     self._ids, preview_limit if preview else None)
                    result["budget"] = budget
            except Exception:
                # There is no stop command in the native protocol. Closing all
                # pipes for this lane also prevents late replies crossing turns.
                pool.discard()
                raise
            job.check()
            return dict(result, kernel=kernel, ms=round((time.monotonic() - start) * 1000))

    def close(self):
        self._stop.set()
        for pool in (self._playing, *self._previews.values()):
            with pool.lock:
                pool.discard()
                pool.job.close()
        self._builder.shutdown(wait=True, cancel_futures=True)

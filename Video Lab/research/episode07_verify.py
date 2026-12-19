"""Replay both search modes, a deterministic worker timeout and the admission examples."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

import chess

HERE = Path(__file__).resolve().parent
ENGINE = HERE.parents[1] / "lichess-bot-master" / "engines"
KERNEL = ENGINE / "Kernels/v3.0/Kernel-v3.0.cpp"
TRACE = HERE / "episode07_clock_trace.json"
HISTORY = "e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 b8c6 f3e5".split()


def run_harness(build, controlled, request):
    exe = build / ("controlled.exe" if controlled else "native.exe")
    command = ["g++", "-std=c++17", "-O2", "-static-libgcc", "-static-libstdc++",
               "-I", str(ENGINE), "-I", str(build)]
    if controlled:
        command.append("-DEPISODE07_TEST_CLOCK")
    subprocess.run([*command, str(HERE / "episode07_clock.cpp"), "-o", str(exe)], check=True)
    env = {**os.environ, "MRBITS_NEURAL_WEIGHTS_DIR": str(ENGINE / "Neural Networks")}
    return json.loads(subprocess.check_output([str(exe)], input=json.dumps(request).encode(), env=env, timeout=120))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="replace the retained episode fixture")
    args = parser.parse_args()
    board = chess.Board()
    for move in HISTORY:
        board.push(board.parse_uci(move))
    roots = [m.uci() for m in board.legal_moves]
    request = dict(type="search", id=7, engineColor=False, allowedEngineTimeInSeconds=1,
                   previousMoves=HISTORY, movesForThisThread=roots, report="", bestMove="", bestMoveScore=0)
    assert board.is_valid() and len(roots) == 41
    queen_line = board.copy()
    for san in ("Bxd1", "Bxf7+", "Ke7", "Nd5#"):
        queen_line.push_san(san)
    assert queen_line.is_checkmate()
    with tempfile.TemporaryDirectory() as scratch:
        build = Path(scratch)
        original = KERNEL.read_text(encoding="utf-8")
        where = "bool processTimeExceeded() const {"
        start = original.index(where)
        stop = original.index("\n    }", start)
        method = original[start:stop]
        tick = "chrono::high_resolution_clock::now()"
        assert method.count(tick) == 1
        controlled = original[:start] + method.replace(tick, "DeadlineReading(*this)") + original[stop:]
        (build / "episode07_clock_kernel.cpp").write_text(controlled, encoding="utf-8")
        with ThreadPoolExecutor(max_workers=2) as compilers:
            baseline, injected = compilers.map(lambda variant: run_harness(build, variant, request), (False, True))
    assert all(injected[key] == value for key, value in baseline.items())
    depth2, depth4 = baseline["fixed2"], baseline["fixed4"]
    assert [(p["depth"], p["bestMove"], p["score"]) for p in depth4["perDepth"]] == [
        (2, "g4d1", 363), (4, "c6e5", 141)]
    assert depth4["perDepth"][0] == depth2["perDepth"][0]
    assert [(p["nodes"], p["leafNodes"]) for p in depth4["perDepth"]] == [(489, 275), (15833, 10050)]
    bishop_at_four = next(row for row in depth4["rootScores"] if row["move"] == "g4d1")
    assert bishop_at_four["exact"] and bishop_at_four["score"] == -999996
    assert depth4["totalNodes"] == sum(p["nodes"] for p in depth4["perDepth"])
    interrupted = injected["interrupted"]
    assert [(p["depth"], p["completed"]) for p in interrupted["perDepth"]] == [(2, True), (4, False)]
    assert injected["partialRootRowsInMemory"] == 1
    assert interrupted["perDepth"][1]["nodes"] == 1749 and interrupted["totalNodes"] == 2238
    assert "bestMove" not in interrupted["perDepth"][1] and "score" not in interrupted["perDepth"][1]
    assert interrupted["totalNodes"] > interrupted["nodes"] and interrupted["totalNodes"] == sum(p["nodes"] for p in interrupted["perDepth"])
    for key in ["bestMove","score","depth","nodes","leafNodes","rootScores","searchPolicy"]:
        assert interrupted[key] == depth2[key], key
    empty = baseline["noCompletedDepth"]
    assert (empty["status"],empty["bestMove"],empty["score"],empty["depth"],empty["rootScores"]) == (
        "no_completed_depth",None,None,0,[])
    assert [r["start"] for r in baseline["admission"]] == [True,False,True,False,False,False,True]
    for result in (depth2,depth4,interrupted):
        assert set(roots) == {r["move"] for r in result["rootScores"]} and result["unsearchedRootMoves"] == []
    sources = ["Kernels/v3.0/Kernel-v3.0.cpp","Kernels/V7 Search.hpp","Kernels/V7 Position.hpp",
               "Neural Networks/Small/weights.bin"]
    report = dict(fen=board.fen(), history=HISTORY, legalRootsUci=roots,
                  sourceSha256={k: hashlib.sha256((ENGINE/k).read_bytes()).hexdigest() for k in sources},
                  recordedData="Wall times omitted. Only interrupted uses a controlled deadline clock.",
                  **injected)
    if args.write:
        TRACE.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    assert report == json.loads(TRACE.read_text(encoding="utf-8"))
    print("PASS: 41 legal roots, ordinary depths 2 and 4, seven admission cases, controlled incomplete fourth pass, and zero-budget response.")


if __name__ == "__main__":
    main()

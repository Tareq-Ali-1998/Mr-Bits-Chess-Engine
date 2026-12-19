"""Reproduce legal frontiers independently, then compare the selected v3.0 search runs."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess

import chess


LAB = Path(__file__).resolve().parents[1]
ENGINE = LAB.parent / "lichess-bot-master" / "engines"
RESEARCH = LAB / "research"
BLOCK = "R6k/6b1/6K1/8/8/8/8/8 b - - 0 1"
STALEMATE = "7k/5K2/6Q1/8/8/8/8/8 b - - 0 1"
QUEEN_MATE = "7k/5KQ1/8/8/8/8/8/8 b - - 0 1"


def legal_board(board):
    assert board.is_valid()
    moves = list(board.legal_moves)
    values = {move.uci(): board.san(move) for move in moves}
    tactical = sorted(m.uci() for m in moves if board.is_capture(m) or m.promotion)
    return {"fen": board.fen(), "turn": "white" if board.turn else "black",
            "inCheck": board.is_check(), "checkmate": board.is_checkmate(),
            "stalemate": board.is_stalemate(), "legalMoves": dict(sorted(values.items())),
            "tacticalMoves": tactical, "mateInOneMoves": sorted(m for m, san in values.items() if san.endswith("#"))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="write the independent rules report")
    parser.add_argument("--native-exe", type=Path, help="rerun and compare the recorded native results")
    args = parser.parse_args()
    native = json.loads((RESEARCH / "episode06_native_trace.json").read_text(encoding="utf-8"))
    if args.native_exe:
        env = {**os.environ, "MRBITS_NEURAL_WEIGHTS_DIR": str(ENGINE / "Neural Networks")}
        actual = json.loads(subprocess.check_output([str(args.native_exe.resolve())], env=env))
        assert actual == native, "The native results differ from the captured run"

    board = chess.Board()
    for move in native["historyToCheck"]:
        board.push_uci(move)
    states = {"checkedKing": legal_board(board)}
    board.push_uci("e8e7")
    states["afterEscape"] = legal_board(board)
    board.push_uci("c3d5")
    states["mate"] = legal_board(board)
    block = chess.Board(BLOCK)
    states["interposition"] = legal_board(block)
    states["stalemate"] = legal_board(chess.Board(STALEMATE))
    states["queenMate"] = legal_board(chess.Board(QUEEN_MATE))
    for name, state in states.items():
        assert set(state["legalMoves"]) == set(native[name]["legalMoves"])
        assert state["tacticalMoves"] == sorted(native[name]["tacticalMoves"])
        assert state["inCheck"] == native[name]["inCheck"]
    assert list(states["checkedKing"]["legalMoves"]) == ["e8e7"]
    assert len(states["afterEscape"]["legalMoves"]) == 39
    assert len(states["afterEscape"]["tacticalMoves"]) == 4
    assert states["afterEscape"]["mateInOneMoves"] == native["afterEscape"]["mateInOneMoves"] == ["c3d5"]
    assert "c3d5" not in states["afterEscape"]["tacticalMoves"]
    assert native["afterEscape"]["search0"]["scoreForBlack"] == 363
    assert native["afterEscape"]["search1"]["scoreForBlack"] == -999999
    assert native["checkedKing"]["qBudget0"]["stats"]["qCheckCapHits"] == 1
    assert native["checkedKing"]["qBudget1"]["stats"]["qNodes"] == 2
    for name, score in (("mate", -1000000), ("stalemate", 0), ("queenMate", -1000000)):
        assert native[name]["qBudget0"]["scoreForBlack"] == score
        assert native[name]["qBudget0"]["stats"]["staticEvaluations"] == 0
        assert native[name]["qBudget0"]["stats"]["qCapHits"] == 0
    assert list(states["interposition"]["legalMoves"]) == ["g7f8"]
    block.push_uci("g7f8")
    states["afterBlock"] = legal_board(block)
    block.push_uci("a8f8")
    assert block.is_checkmate()
    states["afterRookCapture"] = legal_board(block)
    files = ["Kernels/v3.0/Kernel-v3.0.cpp", "Kernels/V7 Search.hpp",
             "Kernels/V7 Position.hpp", "Neural Networks/Small/weights.bin"]
    sha = {name: hashlib.sha256((ENGINE / name).read_bytes()).hexdigest() for name in files}
    output = {"states": states, "nativeInputSha256": sha}
    rules = RESEARCH / "episode06_rules_trace.json"
    if args.write:
        rules.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    assert json.loads(rules.read_text(encoding="utf-8")) == output
    print("PASS: native legal and tactical lists agree with chess rules, the horizon misses the quiet mate, "
          "and terminal, budget and quiet-block fixtures agree.")


if __name__ == "__main__":
    main()

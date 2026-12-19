"""Check every measured root against chess rules and reproduce the episode's mating line."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import chess

LAB = Path(__file__).resolve().parents[1]
RESEARCH = LAB / "research"
NATIVE = RESEARCH / "episode05_native_trace.json"
RULES = RESEARCH / "episode05_legal_line.json"
KERNEL = LAB.parent / "lichess-bot-master" / "engines" / "Kernel.cpp"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="write the independent rules trace")
    parser.add_argument("--native-exe", type=Path, help="re-run the compiled C++ fixture and compare all fields")
    args = parser.parse_args()
    native = json.loads(NATIVE.read_text(encoding="utf-8"))
    if args.native_exe:
        fresh = json.loads(subprocess.check_output([str(args.native_exe.resolve())]))
        assert fresh == native, "Native trace differs from the retained report"
    assert native["kernelSha256"] == hashlib.sha256(KERNEL.read_bytes()).hexdigest()
    board = chess.Board()
    for uci in native["historyUci"]:
        board.push(board.parse_uci(uci))
    assert board.fen() == native["fen"]
    rows = native["rowsInCheapOrder"]
    legal = {move.uci() for move in board.legal_moves}
    assert native["legalRootCount"] == len(rows) == len(legal) == 41
    assert legal == {row["uci"] for row in rows}
    for rank, key in (("cheapRank", "cheapKey"), ("probe2Rank", "probe2Cp"), ("probe4Rank", "probe4Cp")):
        ordered = sorted(rows, key=lambda row: (row[key], row["packed"]), reverse=True)
        assert [row[rank] for row in ordered] == list(range(1, len(rows) + 1))

    for root, witness in native["twoPlyWhiteReplyWitnesses"].items():
        child = board.copy()
        child.push(child.parse_uci(root))
        legal_replies = {move.uci() for move in child.legal_moves}
        replies = witness["repliesInNativeOrder"]
        assert all(r["legal"] == (r["uci"] in legal_replies) for r in replies)
        assert min(r["scoreCp"] for r in replies) == witness["minimumCp"]
    root_names = {row["uci"]: board.san(board.parse_uci(row["uci"])) for row in rows}
    initial = board.fen()
    frames = []
    line = ("g4d1", "c4f7", "e8e7", "c3d5")
    for original, uci in zip(native["originalLineFrontiers"], line, strict=True):
        move = board.parse_uci(uci)
        san = board.san(move)
        board.push(move)
        replies = sorted(m.uci() for m in board.legal_moves)
        assert original["after"] == uci and original["legalCount"] == len(replies)
        frames.append({"uci": uci, "san": san, "fen": board.fen(), "inCheck": board.is_check(),
                       "checkmate": board.is_checkmate(), "legalReplyCount": len(replies),
                       "legalRepliesUci": replies})
    assert [s["san"] for s in frames] == ["Bxd1", "Bxf7+", "Ke7", "Nd5#"]
    assert frames[1]["legalRepliesUci"] == ["e8e7"]
    assert frames[-1]["checkmate"] and frames[-1]["legalReplyCount"] == 0
    output = {"initialFen": initial, "rootSanByUci": root_names, "line": frames}
    if args.write:
        RULES.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    assert json.loads(RULES.read_text(encoding="utf-8")) == output
    print("PASS: 41 legal roots, three native orderings, White reply witnesses and the forced mating continuation.")


if __name__ == "__main__":
    main()

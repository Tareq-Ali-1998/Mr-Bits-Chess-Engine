"""Build/check Episode 02 evidence without editing or running the engine.

The retained native trace was produced separately by the source-including C++
harness. This checker independently validates legal moves, every board cell,
masks, move counters, source-derived score totals, encodings and restoration.
Use global Python with python-chess installed. --build exclusively creates the
new fixture; the default verifies it and never overwrites an existing file.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re

import chess

LAB = Path(__file__).resolve().parents[1]
ROOT = LAB.parent
KERNEL = ROOT / "lichess-bot-master/engines/Kernel.cpp"
FIXTURE = LAB / "story/episode02_fixtures.json"
NATIVE = LAB / "research/episode02_native_trace.json"
HISTORY = ["e2e4", "e7e5", "g1f3", "d7d6", "f1c4", "c8g4", "b1c3", "b8c6", "f3e5"]
EXCERPTS = {"globals": (22, 34), "decode": (1531, 1538),
            "black_mask_and_score": (1570, 1585), "white_quiet_score": (1558, 1562),
            "ordinary_cells": (1589, 1593), "return_changes": (2071, 2085),
            "magic_entry_leaf": (2445, 2458), "save_make_call_restore": (2603, 2619),
            "back_up_and_cutoff": (2621, 2633)}


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def encode(uci: str) -> dict:
    a, z = uci[:2], uci[2:4]
    fr, fc, tr, tc = 8 - int(a[1]), ord(a[0]) - 97, 8 - int(z[1]), ord(z[0]) - 97
    value = fr | (fc << 3) | (tr << 6) | (tc << 9)
    return {"uci": uci, "from": a, "to": z, "tag": 0, "value": value, "hex": f"0x{value:04X}",
            "sourceRow": fr, "sourceCol": fc, "destinationRow": tr, "destinationCol": tc,
            "sourceBit": fr * 8 + fc, "destinationBit": tr * 8 + tc,
            "fieldsHighToLow": ["0000", f"{tc:03b}", f"{tr:03b}", f"{fc:03b}", f"{fr:03b}"],
            "bits": f"{value:016b}"}


def source_tables(source: str) -> dict:
    matches = re.findall(r"pieceSquaresTable\[piece\] = \{(.*?)\n\s+\};", source, re.S)
    tables = {0: [[0] * 8 for _ in range(8)], 8: [[0] * 8 for _ in range(8)]}
    assert len(matches) == 6, "source table layout changed; audit before regenerating"
    for kind, body in zip((1, 3, 4, 5, 6, 7), matches):
        rows = [[int(v) for v in re.findall(r"-?\d+", row)] for row in re.findall(r"\{([^{}]+)\}", body)]
        assert len(rows) == 8 and all(len(row) == 8 for row in rows)
        tables[kind | 8] = rows
        tables[kind] = rows[::-1]
    return tables


def expected_snapshot(board: chess.Board, counters: dict, tables: dict) -> dict:
    codes = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 4, chess.ROOK: 5, chess.QUEEN: 6, chess.KING: 7}
    values = [0, 100, 100, 300, 300, 500, 900, 10000000]
    grid = [[0] * 8 for _ in range(8)]
    counts = [[0] * 8 for _ in range(8)]
    totals = {True: 0, False: 0}
    masks = {True: 0, False: 0}
    for square, piece in board.piece_map().items():
        r, c = 7 - chess.square_rank(square), chess.square_file(square)
        code = codes[piece.piece_type] | (8 if piece.color else 0)
        grid[r][c] = code
        counts[r][c] = counters.get(chess.square_name(square), 0)
        totals[piece.color] += values[code & 7] + tables[code][r][c]
        masks[piece.color] |= 1 << (r * 8 + c)
    return {"board": grid, "counters": counts, "white_mask": f"0x{masks[True]:016X}",
            "black_mask": f"0x{masks[False]:016X}", "engine_score": totals[False],
            "opponent_score": totals[True], "static_engine_minus_opponent": totals[False] - totals[True]}


def advance(board: chess.Board, counters: dict, uci: str) -> tuple[chess.Board, dict]:
    move = chess.Move.from_uci(uci)
    assert move in board.legal_moves, f"illegal educational move {uci}"
    counts = dict(counters)
    counts[uci[2:4]] = counts.get(uci[:2], 0) + 1
    counts.pop(uci[:2], None)
    nxt = board.copy()
    nxt.push(move)
    return nxt, counts


def build() -> dict:
    source = KERNEL.read_text(encoding="utf-8")
    lines = source.splitlines()
    tables = source_tables(source)
    native = json.loads(NATIVE.read_text(encoding="utf-8"))
    assert native["status"] == "pass" and all(native["checks"].values())
    board, counters = chess.Board(), {}
    for uci in HISTORY:
        board, counters = advance(board, counters, uci)
    positions = {"root": (board, counters, "f3e5", "parent")}
    engine, ec = advance(board, counters, "c6e5")
    reply, rc = advance(engine, ec, "d2d4")
    sibling, sc = advance(board, counters, "d6e5")
    positions.update(engine=(engine, ec, "c6e5", "after_black_knight"),
                     reply=(reply, rc, "d2d4", "after_white_pawn"),
                     sibling=(sibling, sc, "d6e5", "after_black_pawn_sibling"))
    states = {}
    for name, (b, counter, previous, native_key) in positions.items():
        wanted = expected_snapshot(b, counter, tables)
        observed = native["states"][native_key]
        for field, value in wanted.items():
            assert observed[field] == value, (name, field, observed[field], value)
        cells = {}
        for r in range(8):
            for c in range(8):
                square = chr(c + 97) + str(8 - r)
                cells[square] = {"piece": wanted["board"][r][c], "counter": wanted["counters"][r][c]}
        states[name] = {"fen": b.fen(), "sideToMove": "white" if b.turn else "black", "turn": "White" if b.turn else "Black",
                        "turnIsEngine": b.turn == chess.BLACK, "previousMove": previous, "previousMoveValue": encode(previous)["value"],
                        "cells": cells, "board": wanted["board"], "counters": wanted["counters"],
                        "whiteMask": wanted["white_mask"], "blackMask": wanted["black_mask"],
                        "engineScore": wanted["engine_score"], "opponentScore": wanted["opponent_score"],
                        "engineDisplayScore": wanted["engine_score"] - 10000000,
                        "opponentDisplayScore": wanted["opponent_score"] - 10000000,
                        "evaluation": wanted["static_engine_minus_opponent"], "castlingRights": b.castling_xfen(),
                        "fenEnPassant": b.fen().split()[3], "gameHistoryValues": observed["game_history"]}
    for key, target in [("after_undo_white", "after_black_knight"), ("after_undo_black", "parent"), ("after_undo_sibling", "parent")]:
        assert native["states"][key] == native["states"][target], f"full state mismatch {key}"
    assert native["selected_leaf_score"] == states["reply"]["evaluation"] == 125
    excerpts = {name: {"startLine": a, "endLine": z, "code": "\n".join(lines[a - 1:z])}
                for name, (a, z) in EXCERPTS.items()}
    moves = {name: encode(uci) for name, uci in [("engine", "c6e5"), ("reply", "d2d4"), ("sibling", "d6e5"), ("previous", "f3e5")]}
    moves["engine"].update(movingPiece=3, capturedPiece=11, sourceCounterBefore=1, destinationCounterBefore=2,
                           movingPSTBefore=10, movingPSTAfter=20, engineDelta=10, opponentDelta=-320, evaluationDelta=330)
    moves["reply"].update(movingPiece=9, capturedPiece=0, sourceCounterBefore=0, destinationCounterBefore=0,
                          movingPSTBefore=-20, movingPSTAfter=20, engineDelta=0, opponentDelta=40, evaluationDelta=-40)
    moves["sibling"].update(movingPiece=1, capturedPiece=11, sourceCounterBefore=1, destinationCounterBefore=2,
                            movingPSTBefore=0, movingPSTAfter=20, engineDelta=20, opponentDelta=-320, evaluationDelta=340)
    return {"schema": "mrbits.episode02.fixtures.v1", "episodeTitle": "The Search That Comes Back",
            "source": {"path": KERNEL.relative_to(ROOT).as_posix(), "sha256": digest(KERNEL), "lineCount": len(lines),
                       "harness": "research/episode02_kernel_trace.cpp", "harnessSha256": digest(LAB / "research/episode02_kernel_trace.cpp"),
                       "nativeTrace": "research/episode02_native_trace.json", "nativeTraceSha256": digest(NATIVE),
                       "pythonChessVersion": chess.__version__},
            "engineColour": "Black", "ENGINE_COLOR": False,
            "turnSemantics": {"true": "engine / MAX (Black here)", "false": "opponent / MIN (White here)"},
            "setupHistoryUci": HISTORY, "states": states, "moves": moves,
            "trace": ["root", "engine", "reply", "engine", "root", "sibling", "root"],
            "frames": [{"name": "parent", "depth": 2, "turn": True, "previousMove": moves["previous"]["value"], "candidate": 2258},
                       {"name": "child", "depth": 1, "turn": False, "previousMove": 2258, "candidate": 1822},
                       {"name": "leaf", "depth": 0, "turn": True, "previousMove": 1822, "returnValue": 125, "candidateVectorConstructed": False}],
            "records": {"parent": {"takenPiece": 11, "takenCounter": 2, "whiteMask": states["root"]["whiteMask"],
                                    "blackMask": states["root"]["blackMask"], "engineScore": states["root"]["engineScore"], "opponentScore": states["root"]["opponentScore"]},
                        "child": {"takenPiece": 0, "takenCounter": 0, "whiteMask": states["engine"]["whiteMask"],
                                   "blackMask": states["engine"]["blackMask"], "engineScore": states["engine"]["engineScore"], "opponentScore": states["engine"]["opponentScore"]}},
            "sourceExcerpts": excerpts, "nativeChecks": native["checks"], "nativeSizes": native["sizeof"],
            "memory": {"fixedGridCounterMasksScorePayloadBytes": 216, "savedOrdinaryScalarPayloadBytes": 27,
                       "warning": "Raw field payloads are not frame size, RSS, total memory or a universal upper bound; vectors, tables, stack, allocator and ABI add storage."},
            "boundaries": ["Selected educational branch; 125 is this leaf, not the full depth-two search result or best move.",
                           "Actual separate Magic(2) returns 415 in the retained native audit; never call 125 its result.",
                           "Native node counter126 is cumulative across selected Magic(0) then Magic(2); it is not an isolated depth-two benchmark.",
                           "Ordinary move bodies and manual caller restoration are the focus; no general legality or special-move correctness claim.",
                           "One global board per process; suspended calls keep local scalar records and candidate vectors, not complete future boards.",
                           "The offline harness takes full snapshots for comparison; those snapshots are validation code, not production per-node allocation.",
                           "previousMoves remains the root game-history vector during the chosen recursion; previousMove parameters provide child context."]}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true")
    args = parser.parse_args()
    expected = build()
    if args.build:
        with FIXTURE.open("x", encoding="utf-8") as file:
            json.dump(expected, file, indent=2, ensure_ascii=True)
            file.write("\n")
    actual = json.loads(FIXTURE.read_text(encoding="utf-8"))
    assert actual == expected, "fixture or audited source changed; review the evidence rather than silently overwriting"
    print(json.dumps({"status": "pass", "states": len(actual["states"]), "full_state_restorations": 3,
                      "selected_leaf": actual["states"]["reply"]["evaluation"], "kernel_sha256": actual["source"]["sha256"]}, indent=2))


if __name__ == "__main__":
    main()

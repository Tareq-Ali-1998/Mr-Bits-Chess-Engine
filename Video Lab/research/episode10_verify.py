"""Verify the Episode 10 game against the engine log, bot log and dashboard queries."""
import argparse
import ast
import json
import sys
from pathlib import Path

import chess


LAB = Path(__file__).resolve().parents[1]
REPO = LAB.parent / "lichess-bot-master"
sys.path.insert(0, str(REPO))
from database.dashboard.server import game_detail, read_connection
from database.queries import move_detail

GAME = "Y1knwbM0"
ENGINE_LOG = "uci_20261108-230638_pid21544.log"


def collect():
    lines = (REPO / "engines/logs" / ENGINE_LOG).read_text(encoding="utf-8").splitlines()
    assert any("selected kernel version: v3.0" in line for line in lines)
    assert any("setoption name GameId value " + GAME in line for line in lines)
    position = [i for i, line in enumerate(lines) if ">> position startpos moves " in line][-1]
    history = lines[position].split(">> position startpos moves ")[1].split()
    go = lines[position + 1].split(">> ")[1]
    reply = lines[position + 2].split("<< bestmove ")[1]
    assert len(history) == 58 and go == "go wtime 1420 btime 27820 winc 1000 binc 1000"
    assert reply == "d6e7" and "(kernel, game '" + GAME + "')" in lines[position + 3]

    log = (REPO / "lichess_bot_auto_logs/recent.log").read_text(encoding="utf-8").splitlines()
    finish = next(ast.literal_eval(line.split("DEBUG Event: ", 1)[1])["game"] for line in log
                  if "'type': 'gameFinish'" in line and "'gameId': '" + GAME + "'" in line)
    assert finish["status"]["name"] == "mate" and finish["winner"] == finish["color"] == "white"
    assert finish["lastMove"] == reply and finish["opponent"]["id"] == "mochi_bot"
    assert any("/api/bot/game/" + GAME + "/move/" + reply + "?offeringDraw=false HTTP/1.1\" 200" in line for line in log)

    with read_connection(REPO / "database/mrbits.sqlite") as con:
        game = game_detail(con, GAME)
        detail = move_detail(GAME, 59, con=con)
    assert game["game"]["kernel_variant"] == "v3.0"
    assert game["game"]["our_color"] == "white"
    assert any(move["ply"] == 59 and move["engine"]["best_move"] == reply for move in game["moves"])
    move = detail["engine_move"]
    assert move["path"] == "kernel" and move["best_move"] == reply and move["workers"] == 28
    assert move["best_score"] == 999999 and abs(move["t_total_ms"] - 1004.4399) < .001
    workers = detail["workers"]
    assert len(workers) == 28 and all(w["status"] == "ok" for w in workers)
    board = chess.Board()
    frames = [{"fen": board.fen(), "san": "", "uci": ""}]
    for uci in history + [reply]:
        legal = [m.uci() for m in board.legal_moves]
        assert uci in legal
        move_san = board.san(board.parse_uci(uci))
        board.push_uci(uci)
        frames.append({"fen": board.fen(), "san": move_san, "uci": uci})
    roots = [uci for w in workers for uci in w["root_moves"]]
    assert len(set(roots)) == len(roots) == len(legal) == move["legal_moves"] == 51
    assert set(roots) == set(legal) and sum(len(w["root_moves"]) == 1 for w in workers) == 5
    assert board.fen() == finish["fen"] and board.is_checkmate() and frames[-1]["san"] == "Bxe7#"
    defenders = {square: sorted(chess.square_name(s) for s in board.attackers(chess.WHITE, chess.parse_square(square)))
                 for square in ("c7", "d7", "e7", "c8", "e8", "d8")}
    assert defenders == {"c7":["c6"], "d7":["c6"], "e7":["e1"], "c8":["c6"], "e8":["c6"], "d8":["e7"]}
    alternative = chess.Board(frames[-2]["fen"])
    for uci, san in (("d6b8","Bb8"), ("a8b8","Rxb8")):
        assert alternative.san(alternative.parse_uci(uci)) == san
        alternative.push_uci(uci)

    nine = next(w for w in workers if w["worker"] == 9)
    depths = [{k: row[k] for k in ("depth", "completed", "best_move", "score", "nodes")} for row in nine["depths"]]
    candidates = [{k: row[k] for k in ("move", "score", "exact", "depth")} for row in nine["candidates"]]
    assert nine["root_moves"] == ["d6b8", "d6e7"] and nine["total_nodes"] == 49506
    assert [d["depth"] for d in depths] == [2,4,6,8,10]
    assert all(d["completed"] == 1 and d["best_move"] == reply and d["score"] == 999999 for d in depths)
    assert [(c["move"], c["exact"], c["score"]) for c in candidates] == [("d6e7",1,999999),("d6b8",0,1375)]
    return {"game_id": GAME, "opponent": "mochi_bot", "route": "kernel", "version":"v3.0", "ply":59,
            "engine_log": ENGINE_LOG, "clock_request": go, "elapsed_ms": move["t_total_ms"],
            "workers": [{"id":w["worker"], "roots":w["root_moves"]} for w in workers],
            "worker_nine": {"depths":depths, "candidates":candidates, "total_nodes":nine["total_nodes"]},
            "replay_source":"Recorded UCI moves and bestmove, legally replayed from startpos",
            "result_source":"Lichess gameFinish in the bot log", "result":"1-0", "termination":"mate",
            "frames":frames, "final_square_coverage":defenders}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Create or update the two teaching fixtures")
    args = parser.parse_args()
    trace = collect()
    for path, data in [(LAB / "research/episode10_game_trace.json", json.dumps(trace, indent=2) + "\n"),
                       (LAB / "episode10/game.js", "window.E10Game = " + json.dumps(trace, separators=(",", ":")) + ";\n")]:
        if args.write:
            path.parent.mkdir(exist_ok=True)
            path.write_text(data, encoding="utf-8")
        else:
            assert path.read_text(encoding="utf-8") == data, path
    print("Verified 59 legal plies, 51 unique assigned roots, worker 9's full depth history and 30.Bxe7#.")

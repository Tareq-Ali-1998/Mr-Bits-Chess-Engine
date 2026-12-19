"""Re-read one Lichess record, validate the fixture, and run the exported C++ models."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import chess


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LAB = ROOT / "lichess-bot-master/Mr Bits Docs/ChatGPT Neural Network Lab"
RELEASE = "clean-10m-20261026T080646Z"
sys.path.insert(0, str(LAB))
from chesslab.prepare import inspect_record, open_records


def main():
    manifest = json.loads((LAB / "data" / RELEASE / "manifest.json").read_text())
    with open_records(LAB / "Chess Dataset/lichess_db_eval.jsonl.zst") as records:
        raw = next(records)
    result, reason = inspect_record(raw, manifest["quality"])
    assert reason == "accepted_candidate" and result[2:] == (69, 46, 4189972)
    data = json.loads(raw)
    assert data["fen"] == "7r/1p3k2/p1bPR3/5p2/2B2P1p/8/PP4P1/3K4 b - -"
    board = chess.Board(data["fen"] + " 0 1")
    assert len(board.piece_map()) == 15 and board.legal_moves.count() == 25
    first_two = [(pv["line"].split()[0], pv["cp"]) for pv in data["evals"][0]["pvs"][:2]]
    assert first_two == [("f7g7", 69), ("h8d8", 163)]
    assert [board.san(board.parse_uci(move)) for move, _ in first_two] == ["Kg7", "Rd8"]
    assert manifest["counts"] == {"test": 499321, "train": 9001091, "validation": 499588}
    for model, expected in (("small",117.47), ("large",90.82)):
        test = json.loads((LAB / "runs" / RELEASE / model / "test.json").read_text())
        assert test["data_fingerprint"] == manifest["fingerprint"] and test["split"] == "test"
        assert test["metrics"]["n"] == 499321 and round(test["metrics"]["mae_cp"], 2) == expected
    expected = {"root": (16,13.5330,166.6620), "f7g7": (17,69.3978,289.7034),
                "h8d8": (17,22.3734,88.8452)}
    with tempfile.TemporaryDirectory() as temp:
        exe = Path(temp) / "probe.exe"
        subprocess.run(["g++", "-O2", "-std=c++17", str(HERE / "episode09_probe.cpp"), "-o", str(exe)], check=True)
        lines = subprocess.check_output([str(exe)], cwd=ROOT, text=True).splitlines()
    assert len(lines) == len(expected) + 1
    for line in lines[1:]:
        pos, active, small, large = line.split()
        expected_active, expected_small, expected_large = expected.pop(pos)
        assert int(active) == expected_active
        assert abs(float(small) - expected_small) < .01 and abs(float(large) - expected_large) < .01
    assert not expected
    print("\n".join(lines))
    print("PASS: accepted source row, both moves, release splits, test MAEs and native predictions.")


if __name__ == "__main__":
    main()

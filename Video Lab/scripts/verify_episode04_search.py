"""Reproduce the Episode 04 teaching tree and compare it with exhaustive minimax."""
from itertools import permutations, product
from math import inf
import json


SCORES = {"A": (30, 50), "B": (10, -80), "C": (60, 45)}


def search(scores, order):
    alpha = -inf
    winner = None
    visits = []
    branches = []
    for name in order:
        beta = inf
        for reply, score in enumerate(scores[name], start=1):
            visits.append(f"{name}{reply}")
            beta = min(beta, score)
            if beta <= alpha:
                break
        if beta > alpha:
            alpha = beta
            winner = name
        branches.append({
            "option": name,
            "returned": beta,
            "replies_examined": reply,
            "unexamined": len(scores[name]) - reply,
            "alpha_after": alpha,
        })
    return {"order": list(order), "winner": winner, "score": alpha,
            "visits": visits, "leaves": len(visits), "branches": branches}


def main():
    exact = {name: min(replies) for name, replies in SCORES.items()}
    orders = list(permutations(SCORES))
    for reversals in product((False, True), repeat=len(SCORES)):
        scores = {name: pair[::-1] if reverse else pair
                  for (name, pair), reverse in zip(SCORES.items(), reversals)}
        for order in orders:
            result = search(scores, order)
            assert result["winner"] == "C" and result["score"] == max(exact.values())
            for branch in result["branches"]:
                truth = exact[branch["option"]]
                assert truth <= branch["returned"]
                if not branch["unexamined"]:
                    assert branch["returned"] == truth

    examples = [search(SCORES, order) for order in ("ABC", "CAB", "BAC")]
    assert [row["visits"] for row in examples] == [
        ["A1", "A2", "B1", "C1", "C2"],
        ["C1", "C2", "A1", "B1"],
        ["B1", "B2", "A1", "A2", "C1", "C2"],
    ]
    equality = search({"X": (30,), "Y": (30, -90)}, "XY")
    assert equality["winner"] == "X" and equality["visits"] == ["X1", "Y1"]
    print(json.dumps({"status": "pass", "score_unit": "illustrative centipawns, engine perspective",
                      "replies": SCORES, "exact_branch_values": exact,
                      "eight_reply_orders_times_six_root_orders": 48,
                      "teaching_examples": examples, "equality_example": equality},
                     indent=2))


if __name__ == "__main__":
    main()

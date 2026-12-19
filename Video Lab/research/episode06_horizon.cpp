// Inspect the shipped v3.0 search at one horizon. Build with the engines include path.
#define main Episode06KernelMain
#include "../../lichess-bot-master/engines/Kernels/v3.0/Kernel-v3.0.cpp"
#undef main

namespace search = mrbits::v7_search;
namespace position = mrbits::v7_position;

Json fingerprint() {
    return {{"board", board}, {"counters", numberOfMovesOfThePieceOnThisSquare},
            {"masks", {whitePieces, blackPieces}}, {"scores", {engineScore, opponentScore}},
            {"history", previousMoves}};
}

void prepare() {
    ResetGameState(false);  // Scores in every experiment are from Black's perspective.
    processHandler.setAllProcessStartTime();
    processHandler.setAllowedTimeInMilliSeconds(INT_MAX);
}

struct PlacedPiece { string square; int kind; bool white; };

void compose(initializer_list<PlacedPiece> pieces) {
    prepare();
    memset(board, 0, sizeof(board));
    memset(numberOfMovesOfThePieceOnThisSquare, 0, sizeof(numberOfMovesOfThePieceOnThisSquare));
    whitePieces = 0;
    blackPieces = 0;
    for (const auto& p : pieces) {
        const int r = '8' - p.square[1], c = p.square[0] - 'a';
        board[r][c] = p.kind | (p.white ? 8 : 0);
        numberOfMovesOfThePieceOnThisSquare[r][c] = 1;  // No castling rights.
        auto& mask = p.white ? whitePieces : blackPieces;
        mask |= static_cast<long long>(uint64_t{1} << getBitNumberFromItsRowAndColumn[r][c]);
    }
    InitializeEngineScore();
    InitializeOpponentScore();
}

Json inspect(bool white, bool compareOnePly = false) {
    Json results;
    const auto before = fingerprint();
    const int16_t previous = previousMoves.empty() ? 0 : previousMoves.back();
    const bool turn = (white == ENGINE_COLOR);
    const auto legal = position::LegalMoves(white, previous);
    const bool checked = position::InCheck(white);
    results["inCheck"] = checked;
    results["legalMoves"] = Json::array();
    results["tacticalMoves"] = Json::array();
    for (auto move : legal) {
        const string name = processHandler.convertMoveFromInt16_tToStandard(move);
        results["legalMoves"].push_back(name);
        if (position::IsTactical(move)) results["tacticalMoves"].push_back(name);
    }
    auto run = [&](const string& key, auto evaluate) {
        search::ResetStats();
        int result = evaluate();
        if (fingerprint() != before || search::stats.deadlineAborts != 0)
            throw runtime_error("Unexpected mutation or deadline in " + key);
        results[key] = {{"scoreForBlack", result}, {"stats", search::StatsJson()}};
    };
    run("qBudget0", [&] { return search::Quiescence(turn, previous, INT_MIN, INT_MAX, 0); });
    run("qBudget1", [&] { return search::Quiescence(turn, previous, INT_MIN, INT_MAX, 1); });
    run("search0", [&] { return search::Search(0, turn, previous, INT_MIN, INT_MAX); });
    if (compareOnePly) {
        run("search1", [&] { return search::Search(1, turn, previous, INT_MIN, INT_MAX); });
        results["mateInOneMoves"] = Json::array();
        for (const auto move : legal) {
            position::UndoMove child(move);
            if (position::InCheck(!white) && position::LegalMoves(!white, move).empty())
                results["mateInOneMoves"].push_back(processHandler.convertMoveFromInt16_tToStandard(move));
        }
        if (fingerprint() != before) throw runtime_error("Mate-in-one audit failed to restore");
    }
    return results;
}

int main() {
    try {
        BuildTheTablesOnce();
        prepare();
        const vector<string> history{"e2e4","e7e5","g1f3","d7d6","f1c4","c8g4","b1c3","b8c6",
                                     "f3e5","g4d1","c4f7"};
        ReplayMoves(history);
        Json out;
        out["historyToCheck"] = history;
        out["checkedKing"] = inspect(false);
        ReplayMoves({"e8e7"});
        out["afterEscape"] = inspect(true, true);
        ReplayMoves({"c3d5"});
        out["mate"] = inspect(false);
        compose({{"a8",5,true}, {"h8",7,false}, {"g7",4,false}, {"g6",7,true}});
        out["interposition"] = inspect(false);
        compose({{"h8",7,false}, {"f7",7,true}, {"g6",6,true}});
        out["stalemate"] = inspect(false);
        compose({{"h8",7,false}, {"f7",7,true}, {"g7",6,true}});
        out["queenMate"] = inspect(false);
        cout << out.dump(2) << '\n';
    } catch (const std::exception& e) {
        cerr << e.what() << '\n';
        return 1;
    }
}

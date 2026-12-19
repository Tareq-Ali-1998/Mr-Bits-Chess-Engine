// A local source-reading experiment. Compile on Windows with the project's MinGW toolchain.
#define main Episode04OriginalKernelMain
#include "../../lichess-bot-master/engines/Kernel.cpp"
#undef main
#include "../../lichess-bot-master/engines/Kernels/V7 Position.hpp"

// Compare every square, piece-movement counter, mask, score and game move after each search.
Json positionSnapshot() {
    return {{"board", board}, {"counters", numberOfMovesOfThePieceOnThisSquare},
            {"engineScore", engineScore}, {"opponentScore", opponentScore},
            {"whiteMask", whitePieces}, {"blackMask", blackPieces}, {"history", previousMoves}};
}

int16_t encode(const string& uci) {
    vector<vector<int8_t>> cells(8, vector<int8_t>(8));
    for (int row = 0; row < 8; ++row)
        copy(begin(board[row]), end(board[row]), cells[row].begin());
    return processHandler.convertMoveFromStandardToInt16_t(uci, cells);
}

Json runSearch(vector<int16_t> moves, const Json& before) {
    const auto result = GetBestMoveWithItsScore(2, true, moves);
    if (positionSnapshot() != before || processHandler.processTimeExceeded())
        throw runtime_error("Position restoration or clock check failed");
    Json rows = Json::array();
    for (const auto& row : rootMoveScoresOfTheLastSearch)
        rows.push_back({{"move", processHandler.convertMoveFromInt16_tToStandard(row.move)},
                        {"scoreCp", row.score}, {"exactFlag", row.exact}});
    return {{"moves", rows}, {"selected", processHandler.convertMoveFromInt16_tToStandard(result.first)},
            {"scoreCp", result.second}, {"leaves", processHandler.getTheNumberOfAllTheFinalStates()},
            {"countedStates", processHandler.getTheNumberOfAllTheInnerAndFinalStatesAs64Bit()},
            {"cutoffEvents", processHandler.getTheNumberOfAllTheBrunedBranchesAs64Bit()}};
}

int main() {
    try {
        const vector<string> history{"e2e4", "e7e5", "g1f3", "d7d6", "f1c4", "c8g4", "b1c3", "b8c6", "f3e5"};
        BuildTheTablesOnce();
        ResetGameState(false);
        ReplayMoves(history);
        processHandler.setAllProcessStartTime();
        processHandler.setAllowedTimeInMilliSeconds(INT_MAX);
        const auto before = positionSnapshot();
        const auto legal = mrbits::v7_position::LegalMoves(false, previousMoves.back());
        vector<int16_t> subset;
        map<int16_t,int> exactScores;
        Json reference = Json::array(), runs = Json::array();
        for (const string uci : {"c6e5", "d6e5", "g4d1"}) {
            const auto move = encode(uci);
            if (find(legal.begin(), legal.end(), move) == legal.end())
                throw runtime_error("A selected root move failed its legality check");
            subset.push_back(move);
            const auto single = runSearch({move}, before);
            exactScores[move] = single.at("scoreCp").get<int>();
            reference.push_back(single);
        }
        const int best = max_element(exactScores.begin(), exactScores.end(),
                                     [](const auto& a, const auto& b) { return a.second < b.second; })->second;
        sort(subset.begin(), subset.end());
        do {
            const auto result = runSearch(subset, before);
            if (result.at("scoreCp").get<int>() != best)
                throw runtime_error("Shared windows changed the best value for the selected roots");
            for (const auto& row : result["moves"]) {
                const int exact = exactScores.at(encode(row.at("move").get<string>()));
                const int observed = row.at("scoreCp").get<int>();
                if (row.at("exactFlag").get<bool>() ? observed != exact : observed < exact)
                    throw runtime_error("A root value disagreed with its full-window reference");
            }
            runs.push_back(result);
        } while (next_permutation(subset.begin(), subset.end()));
        Json report{{"historyUci", history}, {"engineColour", "black"}, {"depthPlies", 2},
                    {"scope", "Three selected legal root candidates with the original candidate generator underneath."},
                    {"singleCandidateFullWindows", reference}, {"sharedWindowOrders", runs},
                    {"status", "pass"}};
        cout << report.dump(2) << endl;
        return 0;
    } catch (const exception& error) {
        cerr << "Episode 04 trace failed: " << error.what() << endl;
        return 1;
    }
}

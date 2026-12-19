// Reproduce the ordering example with the original Kernel's own tables and searches.
#define main Episode05OriginalKernelMain
#include "../../lichess-bot-master/engines/Kernel.cpp"
#undef main
#include "../../lichess-bot-master/engines/Kernels/V7 Position.hpp"

Json snapshot() {
    return {{"board", board}, {"counters", numberOfMovesOfThePieceOnThisSquare},
            {"engineScore", engineScore}, {"opponentScore", opponentScore},
            {"whiteMask", whitePieces}, {"blackMask", blackPieces}, {"history", previousMoves}};
}

void check(bool condition, const string& message) {
    if (!condition) throw runtime_error(message);
}

string uci(int16_t move) {
    return processHandler.convertMoveFromInt16_tToStandard(move);
}

// All legal root moves in this particular position have the normal tag.
// The original sorter exposes the ordered vector, so expose its two key components here.
Json cheapTerms(int16_t move) {
    check(((move >> 12) & 7) == 0, "Fixture contains an unaccounted special move.");
    const int r = move & 7, c = (move >> 3) & 7;
    const int targetRow = (move >> 6) & 7, targetCol = (move >> 9) & 7;
    const int piece = board[r][c] & 15, victim = board[targetRow][targetCol] & 7;
    const int capture = victim ? 2 * (PIECE_VALUE[victim] - PIECE_VALUE[piece & 7]) : 0;
    const int sourceSquare = pieceSquaresTable[piece][r][c];
    const int destinationSquare = pieceSquaresTable[piece][targetRow][targetCol];
    return {{"captureTerm", capture}, {"sourceTable", sourceSquare},
            {"destinationTable", destinationSquare}, {"squareDelta", destinationSquare - sourceSquare},
            {"cheapKey", capture + destinationSquare - sourceSquare}};
}

// Invoke the identical child search and full integer window used by the native ordering
// function. Check its complete ordering and aggregate work independently below.
int probeOne(int16_t move, int depth, bool childIsEngine, const Json& original) {
    const int r = (move >> 6) & 7, c = (move >> 9) & 7;
    const auto taken = board[r][c];
    const auto moved = numberOfMovesOfThePieceOnThisSquare[r][c];
    const auto beforeWhite = whitePieces, beforeBlack = blackPieces;
    const int beforeEngine = engineScore, beforeOpponent = opponentScore;
    MakeChanges(move);
    const int value = MagicForIterativeDeepening(depth - 1, childIsEngine, move, INT_MIN, INT_MAX);
    whitePieces = beforeWhite;
    blackPieces = beforeBlack;
    engineScore = beforeEngine;
    opponentScore = beforeOpponent;
    ReturnChanges(move, taken, moved);
    check(snapshot() == original, "Child probe failed to restore the position.");
    check(!processHandler.processTimeExceeded(), "Probe exceeded its clock.");
    return value;
}

Json counters() {
    return {{"positions", processHandler.getTheNumberOfAllTheInnerAndFinalStatesAs64Bit()},
            {"leaves", processHandler.getTheNumberOfAllTheFinalStates()},
            {"cutoffs", processHandler.getTheNumberOfAllTheBrunedBranchesAs64Bit()}};
}

Json whiteReplyWitnesses(const vector<string>& history, const string& blackMove, int expectedMinimum) {
    ResetGameState(false);
    auto line = history;
    line.push_back(blackMove);
    ReplayMoves(line);
    const auto parent = snapshot();
    const auto legal = mrbits::v7_position::LegalMoves(true, previousMoves.back());
    auto mask = whitePieces;
    int minimum = INT_MAX;
    Json replies = Json::array();
    while (mask) {
        const auto bit = MSB(mask);
        mask ^= (1ll << bit);
        const auto r = getPieceRowFromBit[bit], c = getPieceColumnFromBit[bit];
        for (auto move : GetMovesForThisPiece(board[r][c], r, c, previousMoves.back())) {
            const int score = probeOne(move, 1, true, parent); // a static leaf after White's reply
            minimum = min(minimum, score);
            replies.push_back({{"uci", uci(move)}, {"scoreCp", score},
                               {"legal", find(legal.begin(), legal.end(), move) != legal.end()}});
        }
    }
    check(minimum == expectedMinimum, "Reply enumeration disagreed with native two-ply minimum.");
    return {{"minimumCp", minimum}, {"repliesInNativeOrder", replies}};
}

Json originalLineFrontiers(vector<string> history) {
    Json frontiers = Json::array();
    for (const string& move : {"g4d1", "c4f7", "e8e7", "c3d5"}) {
        history.push_back(move);
        ResetGameState(false);
        ReplayMoves(history);
        const auto parent = snapshot();
        const bool whiteToMove = history.size() % 2 == 0;
        const auto legal = mrbits::v7_position::LegalMoves(whiteToMove, previousMoves.back());
        auto mask = whiteToMove ? whitePieces : blackPieces;
        Json generated = Json::array();
        while (mask) {
            const auto bit = MSB(mask);
            mask ^= (1ll << bit);
            const auto r = getPieceRowFromBit[bit], c = getPieceColumnFromBit[bit];
            for (auto candidate : GetMovesForThisPiece(board[r][c], r, c, previousMoves.back()))
                generated.push_back(uci(candidate));
        }
        check(snapshot() == parent, "Generating original candidates changed the position.");
        frontiers.push_back({{"after", move}, {"nativeStaticScoreCp", engineScore - opponentScore},
                             {"originalGeneratedCandidates", generated}, {"legalCount", legal.size()}});
    }
    return frontiers;
}

int main() {
    try {
        const vector<string> history{"e2e4","e7e5","g1f3","d7d6","f1c4","c8g4","b1c3","b8c6","f3e5"};
        BuildTheTablesOnce();
        ResetGameState(false);
        ReplayMoves(history);
        processHandler.setAllProcessStartTime();
        processHandler.setAllowedTimeInMilliSeconds(INT_MAX);
        const auto original = snapshot();
        const auto legal = mrbits::v7_position::LegalMoves(false, previousMoves.back());
        check(legal.size() >= 5, "Fixture needs at least five legal root moves.");
        map<int16_t, Json> rows;
        for (auto move : legal) {
            rows[move] = cheapTerms(move);
            rows[move]["uci"] = uci(move);
            rows[move]["packed"] = move;
        }

        auto cheap = legal;
        SortTheMovesWithMySimpleHeuristic(cheap);
        auto expected = legal;
        sort(expected.begin(), expected.end(), [&](int16_t a, int16_t b) {
            return make_pair(rows.at(a).at("cheapKey").get<int>(), a)
                 > make_pair(rows.at(b).at("cheapKey").get<int>(), b);
        });
        check(cheap == expected && snapshot() == original, "Cheap key/sort or restoration mismatch.");
        for (size_t i = 0; i < cheap.size(); ++i)
            rows.at(cheap[i])["cheapRank"] = i + 1;

        Json work = Json::object();
        for (int depth : {2, 4}) {
            const string key = "probe" + to_string(depth);
            processHandler.resetObjectArraysAndFinalStates();
            for (auto move : cheap) {
                const auto beforeLeaves = processHandler.getTheNumberOfAllTheFinalStates();
                rows.at(move)[key + "Cp"] = probeOne(move, depth, false, original);
                rows.at(move)[key + "Leaves"] = processHandler.getTheNumberOfAllTheFinalStates() - beforeLeaves;
            }
            const auto measuredWork = counters();
            sort(expected.begin(), expected.end(), [&](int16_t a, int16_t b) {
                return make_pair(rows.at(a).at(key + "Cp").get<int>(), a)
                     > make_pair(rows.at(b).at(key + "Cp").get<int>(), b);
            });
            auto actual = legal;
            processHandler.resetObjectArraysAndFinalStates();
            SortTheMovesAccordingToIterativeDeepening(depth, true, actual);
            check(snapshot() == original && !processHandler.processTimeExceeded(), "Native sort restoration or timeout.");
            check(actual == expected && counters() == measuredWork, "Native ordering or work disagreed with isolated probes.");
            for (size_t i = 0; i < actual.size(); ++i)
                rows.at(actual[i])[key + "Rank"] = i + 1;
            work[key] = measuredWork;
        }
        Json orderedRows = Json::array();
        for (auto move : cheap) orderedRows.push_back(rows.at(move));
        Json witnesses = Json::object();
        for (const auto& row : orderedRows) {
            const auto name = row.at("uci").get<string>();
            if (name == "g4d1" || name == "d6e5" || name == "c6e5")
                witnesses[name] = whiteReplyWitnesses(history, name, row.at("probe2Cp").get<int>());
        }
        Json report{{"historyUci", history}, {"engineColour", "black"}, {"sideToMove", "black"},
            {"fen", "r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5"},
            {"legalRootCount", legal.size()}, {"rowsInCheapOrder", orderedRows}, {"orderingWork", work},
            {"twoPlyWhiteReplyWitnesses", witnesses},
            {"originalLineFrontiers", originalLineFrontiers(history)},
            {"scope", "All legal Black root moves in one list. Original candidate generator inside each ordering probe."},
            {"kernelSha256","79afa02d4216712b5d53327c21c54e0756c4519bd8757be64a158c2e6e1b2a5a"},
            {"status","pass"}};
        cout << report.dump(2) << endl;
        return 0;
    } catch (const exception& error) {
        cerr << "Episode 05 audit failed: " << error.what() << endl;
        return 1;
    }
}

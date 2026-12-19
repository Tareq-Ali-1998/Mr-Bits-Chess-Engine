// Offline evidence harness for Episode 02. It includes the real source unchanged.
// The film follows selected moves, not a claim that these are the search's best moves.
#define main MrBitsOriginalMainForEpisode02
#include "../../lichess-bot-master/engines/Kernel.cpp"
#undef main

Json CaptureEpisode02State() {
    Json value;
    value["board"] = Json::array();
    value["counters"] = Json::array();
    for (int r = 0; r < 8; ++r) {
        Json cells = Json::array(), counters = Json::array();
        for (int c = 0; c < 8; ++c) {
            cells.push_back((int)board[r][c]);
            counters.push_back((int)numberOfMovesOfThePieceOnThisSquare[r][c]);
        }
        value["board"].push_back(cells);
        value["counters"].push_back(counters);
    }
    auto hex64 = [](long long mask) {
        ostringstream text;
        text << "0x" << uppercase << hex << setw(16) << setfill('0') << (uint64_t)mask;
        return text.str();
    };
    value["white_mask"] = hex64(whitePieces);
    value["black_mask"] = hex64(blackPieces);
    value["engine_score"] = engineScore;
    value["opponent_score"] = opponentScore;
    value["static_engine_minus_opponent"] = engineScore - opponentScore;
    value["engine_colour"] = ENGINE_COLOR ? "white" : "black";
    value["game_history"] = previousMoves;
    return value;
}

struct Episode02ReturnRecord {
    int8_t capturedPiece;
    int16_t capturedCounter;
    long long whiteMask;
    long long blackMask;
    int engineTotal;
    int opponentTotal;
};

Episode02ReturnRecord SaveEpisode02Record(int16_t move) {
    int r = (move >> 6) & 7, c = (move >> 9) & 7;
    return {board[r][c], numberOfMovesOfThePieceOnThisSquare[r][c],
            whitePieces, blackPieces, engineScore, opponentScore};
}

void RestoreEpisode02Record(int16_t move, const Episode02ReturnRecord& record) {
    // This is the actual caller's order in Magic, not an invented ReturnChanges effect.
    whitePieces = record.whiteMask;
    blackPieces = record.blackMask;
    engineScore = record.engineTotal;
    opponentScore = record.opponentTotal;
    ReturnChanges(move, record.capturedPiece, record.capturedCounter);
}

int16_t EncodeEpisode02Move(const string& move) {
    vector<vector<int8_t>> cells(8, vector<int8_t>(8));
    for (int r = 0; r < 8; ++r)
        for (int c = 0; c < 8; ++c) cells[r][c] = board[r][c];
    return processHandler.convertMoveFromStandardToInt16_t(move, cells);
}

void RequireEpisode02(bool condition, const char* reason) {
    if (!condition) throw runtime_error(reason);
}

int main() {
    try {
        BuildTheTablesOnce();
        ResetGameState(false);
        ReplayMoves({"e2e4", "e7e5", "g1f3", "d7d6", "f1c4", "c8g4", "b1c3", "b8c6", "f3e5"});
        processHandler.setAllowedTimeInMilliSeconds(INT_MAX);
        Json report;
        report["scope"] = "Real Kernel.cpp MakeChanges, ReturnChanges and Magic called offline; selected trace is not a complete search result.";
        Json parent = CaptureEpisode02State();
        report["states"]["parent"] = parent;
        const int16_t blackMove = EncodeEpisode02Move("c6e5");
        RequireEpisode02(blackMove == 2258, "unexpected knight move encoding");
        vector<int16_t> rootKnightMoves = GetMovesForThisPiece(board[2][2], 2, 2, previousMoves.back());
        RequireEpisode02(find(rootKnightMoves.begin(), rootKnightMoves.end(), blackMove) != rootKnightMoves.end(), "knight capture missing from original generator");
        auto parentRecord = SaveEpisode02Record(blackMove);
        report["return_records"]["parent"] = {{"captured_piece", (int)parentRecord.capturedPiece}, {"captured_counter", (int)parentRecord.capturedCounter}};
        MakeChanges(blackMove);
        Json child = CaptureEpisode02State();
        report["states"]["after_black_knight"] = child;
        const int16_t whiteMove = EncodeEpisode02Move("d2d4");
        RequireEpisode02(whiteMove == 1822, "unexpected quiet pawn move encoding");
        vector<int16_t> whitePawnMoves = GetMovesForThisPiece(board[6][3], 6, 3, blackMove);
        RequireEpisode02(find(whitePawnMoves.begin(), whitePawnMoves.end(), whiteMove) != whitePawnMoves.end(), "white quiet move missing from original generator");
        auto childRecord = SaveEpisode02Record(whiteMove);
        report["return_records"]["child"] = {{"captured_piece", (int)childRecord.capturedPiece}, {"captured_counter", (int)childRecord.capturedCounter}};
        MakeChanges(whiteMove);
        report["states"]["after_white_pawn"] = CaptureEpisode02State();
        report["selected_leaf_score"] = Magic(0, true, whiteMove, INT_MIN, INT_MAX);
        RequireEpisode02(report["selected_leaf_score"] == 125, "unexpected actual Magic leaf score");
        RestoreEpisode02Record(whiteMove, childRecord);
        report["states"]["after_undo_white"] = CaptureEpisode02State();
        RequireEpisode02(CaptureEpisode02State() == child, "white undo did not restore full child state");
        RestoreEpisode02Record(blackMove, parentRecord);
        report["states"]["after_undo_black"] = CaptureEpisode02State();
        RequireEpisode02(CaptureEpisode02State() == parent, "black undo did not restore full parent state");
        const int16_t sibling = EncodeEpisode02Move("d6e5");
        RequireEpisode02(sibling == 2266, "unexpected sibling move encoding");
        auto siblingRecord = SaveEpisode02Record(sibling);
        MakeChanges(sibling);
        report["states"]["after_black_pawn_sibling"] = CaptureEpisode02State();
        RestoreEpisode02Record(sibling, siblingRecord);
        RequireEpisode02(CaptureEpisode02State() == parent, "sibling undo did not restore parent state");
        report["states"]["after_undo_sibling"] = CaptureEpisode02State();
        // A real depth-two call may visit other candidates; only its restoration is a fixture claim.
        report["real_magic_depth_two_score"] = Magic(2, true, previousMoves.back(), INT_MIN, INT_MAX);
        report["real_magic_depth_two_nodes"] = processHandler.getTheNumberOfAllTheInnerAndFinalStatesAs64Bit();
        RequireEpisode02(CaptureEpisode02State() == parent, "real Magic(2) failed to restore parent state");
        report["checks"] = {{"real_magic_restores_parent", true}, {"selected_leaf_is_actual_magic", true},
                            {"all_selected_undos_restore_arrays_masks_scores_history", true},
                            {"ordinary_moves_present_in_original_generator", true}};
        report["sizeof"] = {{"int8", sizeof(int8_t)}, {"int16", sizeof(int16_t)}, {"long_long", sizeof(long long)},
                            {"int", sizeof(int)}, {"grid_payload", sizeof(board)}, {"counter_payload", sizeof(numberOfMovesOfThePieceOnThisSquare)},
                            {"vector_int16_object", sizeof(vector<int16_t>)}, {"lab_grouped_return_record", sizeof(Episode02ReturnRecord)}};
        report["status"] = "pass";
        cout << report.dump(2) << endl;
        return 0;
    }
    catch (const exception& error) {
        cerr << "Episode02 source harness failed: " << error.what() << endl;
        return 1;
    }
}

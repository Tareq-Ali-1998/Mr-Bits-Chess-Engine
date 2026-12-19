// Offline Episode 03 evidence. The engine and later legal-move source are unchanged.
#define main MrBitsOriginalMainForEpisode03
#include "../../lichess-bot-master/engines/Kernel.cpp"
#undef main
#include "../../lichess-bot-master/engines/Kernels/V7 Position.hpp"

Json Snapshot03() {
    Json s;
    s["board"] = Json::array(); s["counters"] = Json::array();
    for (int r=0;r<8;++r) {
        Json row=Json::array(), counts=Json::array();
        for(int c=0;c<8;++c){row.push_back((int)board[r][c]);counts.push_back((int)numberOfMovesOfThePieceOnThisSquare[r][c]);}
        s["board"].push_back(row);s["counters"].push_back(counts);
    }
    auto hex64=[](long long v){ostringstream x;x<<"0x"<<uppercase<<hex<<setw(16)<<setfill('0')<<(uint64_t)v;return x.str();};
    s["white_mask"]=hex64(whitePieces);s["black_mask"]=hex64(blackPieces);
    s["engine_score"]=engineScore;s["opponent_score"]=opponentScore;
    s["static_engine_minus_opponent"]=engineScore-opponentScore;
    s["game_history"]=previousMoves;return s;
}

void Setup03(const Json& f) {
    ResetGameState(false);
    for(int r=0;r<8;++r)for(int c=0;c<8;++c){board[r][c]=f["before"]["board"][r][c].get<int>();numberOfMovesOfThePieceOnThisSquare[r][c]=f["before"]["counters"][r][c].get<int>();}
    whitePieces=(long long)stoull(f["before"]["white_mask"].get<string>().substr(2),nullptr,16);
    blackPieces=(long long)stoull(f["before"]["black_mask"].get<string>().substr(2),nullptr,16);
    previousMoves=f["history_encoded"].get<vector<int16_t>>();
    InitializeEngineScore();InitializeOpponentScore();
}

int main(int argc,char**argv){
 try{
    if(argc!=2)throw runtime_error("Expected fixture input path");
    ifstream in(argv[1]);Json input;in>>input;BuildTheTablesOnce();Json report;
    size_t entries=0,inners=0,capacity=0,byType[8]{};
    for(int p=0;p<8;++p)for(int r=0;r<8;++r)for(int c=0;c<8;++c)for(int color=0;color<2;++color){
        const auto& directions=preCalculatedMoves[p][r][c][color];inners+=directions.size();
        for(const auto& ray:directions){entries+=ray.size();capacity+=ray.capacity();byType[p]+=ray.size();}
    }
    report["tables"]={{"entries",entries},{"payload_bytes",entries*sizeof(int16_t)},{"inner_vectors",inners},{"move_capacity_bytes",capacity*sizeof(int16_t)},{"outer_array_bytes",sizeof(preCalculatedMoves)},{"outer_vector_objects",sizeof(preCalculatedMoves)/sizeof(preCalculatedMoves[0][0][0][0])},{"vector_int16_object_bytes",sizeof(vector<int16_t>)}};
    report["tables"]["by_piece_type"]=Json::array();for(size_t v:byType)report["tables"]["by_piece_type"].push_back(v);
    report["cases"]=Json::array();
    for(const auto& f:input["cases"]){
        Setup03(f);Json out;out["id"]=f["id"];out["before"]=Snapshot03();
        const int16_t move=f["move"]["value"].get<int>();const int16_t previous=f["previous_move"].get<int>();
        const int sr=move&7,sc=(move>>3)&7,dr=(move>>6)&7,dc=(move>>9)&7;
        const auto pseudo=GetMovesForThisPiece(board[sr][sc],sr,sc,previous);
        out["original_candidate"]=find(pseudo.begin(),pseudo.end(),move)!=pseudo.end();
        const auto legal=mrbits::v7_position::LegalMoves(f["white_to_move"].get<bool>(),previous);
        out["later_legal_candidate"]=find(legal.begin(),legal.end(),move)!=legal.end();
        out["later_generator_restored"]=Snapshot03()==out["before"];
        const int8_t captured=board[dr][dc];const int16_t capturedCount=numberOfMovesOfThePieceOnThisSquare[dr][dc];
        const auto wm=whitePieces,bm=blackPieces;const int es=engineScore,os=opponentScore;
        MakeChanges(move);out["after"]=Snapshot03();out["mover_king_attacked_after"]=mrbits::v7_position::InCheck(f["white_to_move"].get<bool>());
        whitePieces=wm;blackPieces=bm;engineScore=es;opponentScore=os;ReturnChanges(move,captured,capturedCount);
        out["after_manual_undo"]=Snapshot03();out["manual_restored"]=out["after_manual_undo"]==out["before"];
        {const mrbits::v7_position::UndoMove undo(move);out["later_guard_after"]=Snapshot03();}
        out["later_guard_restored"]=Snapshot03()==out["before"];
        report["cases"].push_back(out);
    }
    report["status"]="complete";cout<<report.dump(2)<<endl;return 0;
 }catch(const exception& e){cerr<<"Episode03 source harness: "<<e.what()<<endl;return 1;}
}

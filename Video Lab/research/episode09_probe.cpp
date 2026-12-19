// Run from the workspace root. The positions come from the first raw Lichess row.
#include "../../lichess-bot-master/engines/Neural Networks/Small/Small.hpp"
#include "../../lichess-bot-master/engines/Neural Networks/Large/Large.hpp"
#include <iomanip>
#include <iostream>

int main() {
    using namespace mrbits::nn;
    const auto small = Small::load("lichess-bot-master/engines/Neural Networks/Small/weights.bin");
    const auto large = Large::load("lichess-bot-master/engines/Neural Networks/Large/weights.bin");
    Small::Workspace sw;
    Large::Workspace lw;
    // a8 is top left. FEN: 7r/1p3k2/p1bPR3/5p2/2B2P1p/8/PP4P1/3K4 b - -
    std::int8_t board[8][8] = {
        {0,0,0,0,0,0,0,5}, {0,1,0,0,0,7,0,0}, {1,0,4,9,13,0,0,0}, {0,0,0,0,0,1,0,0},
        {0,0,12,0,0,9,0,1}, {0,0,0,0,0,0,0,0}, {9,9,0,0,0,0,9,0}, {0,0,0,15,0,0,0,0}
    };
    auto score = [&](const char* position, bool white_to_move) {
        const State state{white_to_move, 0, -1};
        std::cout << position << ' ' << from_kernel(board, state).size << ' '
                  << small.evaluate(board, state, sw) * 100.0f << ' '
                  << large.evaluate(board, state, lw) * 100.0f << '\n';
    };
    std::cout << "position active_features small_cp large_cp\n" << std::fixed << std::setprecision(4);
    score("root", false);
    std::swap(board[1][5], board[1][6]);
    score("f7g7", true);
    std::swap(board[1][5], board[1][6]);
    std::swap(board[0][7], board[0][3]);
    score("h8d8", true);
}

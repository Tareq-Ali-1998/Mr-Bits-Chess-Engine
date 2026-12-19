// Build via episode07_verify.py, which also prepares an isolated deadline test.
#include <chrono>
#include <iostream>

#ifdef EPISODE07_TEST_CLOCK
class ProcessHandler;
static std::chrono::high_resolution_clock::time_point DeadlineReading(const ProcessHandler&);
#define main OriginalWorkerMain
#include "episode07_clock_kernel.cpp"
#undef main

static bool interruptFourth = false;
static bool clockFired = false;

static std::chrono::high_resolution_clock::time_point DeadlineReading(const ProcessHandler& handler) {
    if (interruptFourth && handler.getEngineDepth() == 4 && rootMoveScoresOfTheLastSearch.size() == 1) {
        clockFired = true;
        return handler.getAllProcessStartTime() + std::chrono::milliseconds(handler.getProcessAllowedTimeInMilliSeconds());
    }
    return std::chrono::high_resolution_clock::now();
}
#else
#define main OriginalWorkerMain
#include "../../lichess-bot-master/engines/Kernels/v3.0/Kernel-v3.0.cpp"
#undef main
#endif

Json stableResponse(Json answer) {
    answer.erase("setupMs");
    answer.erase("searchMs");
    for (auto& iteration : answer.at("perDepth")) iteration.erase("ms");
    return answer;
}

int main() {
    try {
        BuildTheTablesOnce();
        Json request;
        std::cin >> request;
        Json report;
        request["maxDepth"] = 2;
        report["fixed2"] = stableResponse(AnswerSearchRequest(request));
        request["maxDepth"] = 4;
        report["fixed4"] = stableResponse(AnswerSearchRequest(request));
        request["maxDepth"] = 0;
        request["allowedEngineTimeInSeconds"] = 0;
        report["noCompletedDepth"] = stableResponse(AnswerSearchRequest(request));
        for (const auto& [budget, elapsed, last, previous] : std::vector<std::array<double,4>>{
                {1000,500,80,20}, {1000,600,80,20}, {1000,595,80,20}, {1000,596,80,20},
                {1000,800,1,1}, {100,59,2,0}, {100,55,2,0}}) {
            report["admission"].push_back({{"budgetMs",budget},{"elapsedMs",elapsed},{"lastMs",last},
                {"previousMs",previous},{"start",mrbits::v7_search::ShouldStartNextIteration(budget,elapsed,last,previous)}});
        }
#ifdef EPISODE07_TEST_CLOCK
        request["allowedEngineTimeInSeconds"] = 10000;
        interruptFourth = true;
        report["interrupted"] = stableResponse(AnswerSearchRequest(request));
        if (!clockFired || rootMoveScoresOfTheLastSearch.size() != 1)
            throw std::runtime_error("The controlled deadline did not fire after exactly one root");
        report["partialRootRowsInMemory"] = rootMoveScoresOfTheLastSearch.size();
#endif
        std::cout << report.dump() << '\n';
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}

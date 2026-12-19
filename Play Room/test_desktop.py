"""Optional desktop smoke test. Needs Microsoft Edge, Playwright and the real engines."""
from pathlib import Path
from secrets import token_urlsafe
from tempfile import TemporaryDirectory
from threading import Thread
from time import monotonic
import os
import unittest

from game import Room
from server import Handler, ThreadingHTTPServer
from storage import Store


@unittest.skipUnless(__name__ == "__main__", "Run directly for the Edge smoke test")
class DesktopTests(unittest.TestCase):
    def setUp(self):
        from playwright.sync_api import sync_playwright

        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.addCleanup(server.server_close)
        server.room = Room(Store(Path(folder.name) / "room.sqlite3"))
        self.room = server.room
        self.addCleanup(server.room.close)
        server.last_visit = monotonic()
        server.key = token_urlsafe()
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        api = sync_playwright().start()
        self.addCleanup(api.stop)
        browser = api.chromium.launch(channel="msedge", headless=True)
        self.addCleanup(browser.close)
        self.page = browser.new_page(viewport={"width": 1440, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.set_default_timeout(10000)
        self.page.goto(f"http://127.0.0.1:{server.server_port}/")
        self.page.wait_for_selector(".square")
        self.page.evaluate("document.fonts.ready")

    def shot(self, name):
        if os.environ.get("PLAY_ROOM_SCREENSHOTS") == "1":
            target = Path(__file__).parent / "runtime" / "qa" / (name + ".png")
            self.page.screenshot(path=str(target), full_page=True)

    def game(self):
        return self.page.evaluate("async () => (await (await fetch('/api/state')).json()).game")

    def test_board_controls_and_history(self):
        p = self.page
        p.wait_for_function("() => [...document.querySelectorAll('.eval-row b')].every(b => !['…','—'].includes(b.textContent))")
        self.shot("ready")
        p.set_viewport_size({"width": 1280, "height": 720})
        p.click("#newGame")
        self.shot("short-settings")
        self.assertTrue(p.eval_on_selector("#modal", "d => d.scrollHeight <= d.clientHeight + 1"))
        p.fill('[name="human_name"]', "Guest")
        p.check('[name="manual"]')
        p.check('[name="hide_evals"]')
        p.click("#form .primary")
        p.wait_for_selector("#blind")
        p.set_viewport_size({"width": 1440, "height": 900})
        self.assertEqual(p.locator('.square[tabindex="0"]').count(), 1)
        p.focus('[data-square="e2"]')
        for key in ("Space", "ArrowUp", "ArrowUp", "Enter"):
            p.keyboard.press(key)
        p.wait_for_selector("#gameStatus button")
        self.assertEqual(self.game()["moves"][0]["uci"], "e2e4")
        p.click("#mode [value=depth]")
        p.wait_for_selector('#mode [value=depth][aria-pressed=true]')
        p.fill("#limitValue", "2")
        p.click("#gameStatus button")
        p.wait_for_selector('.move[data-ply="2"]')
        reply = self.game()["moves"][-1]
        self.assertEqual((reply["kernel"], reply["budget"]), ("v3.0", {"depth": 2}))
        self.assertFalse(p.is_visible("#scores"))
        self.assertTrue(p.is_hidden("#resetLimit"))
        p.click('.move[data-ply="2"]')
        self.assertFalse(p.is_visible("#chart"))
        p.click("#exitReview")
        p.click("#undo")
        p.wait_for_selector("#gameStatus button")
        p.check("#takeover")
        p.click("#gameStatus button")
        p.wait_for_selector('.move[data-ply="2"]')
        self.assertEqual(self.game()["moves"][-1]["source"], "stockfish")
        p.click("#resign")
        p.click("#form .primary")
        p.wait_for_selector("#outcome:not([hidden])")
        self.assertIn("Stockfish", p.inner_text("#outcomeTitle"))
        self.assertTrue(p.is_visible("#scores"))
        p.click("#reviewGame")
        p.hover("#chart")
        p.wait_for_selector("#hoverScore")
        self.shot("game-review")
        p.click("#exitReview")
        p.click("#rematch")
        p.wait_for_selector("#gameStatus button")
        rematch = self.game()
        self.assertEqual(rematch["settings"]["human_color"], "black")
        self.assertTrue(rematch["settings"]["manual"])
        self.assertTrue(rematch["settings"]["hide_evals"])
        self.assertEqual(rematch["moves"], [])
        p.click("#historyTab")
        p.click(".result-row[data-id]")
        p.click("#previous")
        p.click("#fork")
        p.wait_for_selector("#gameStatus button")
        self.assertEqual(self.game()["branch"]["ply"], 1)
        p.click("#historyTab")
        p.wait_for_selector(".result-row[data-id]")
        p.select_option("#scope", "branches")
        p.wait_for_function("() => document.querySelectorAll('.result-row[data-id]').length===1")
        self.assertIn("Branch", p.inner_text("#results"))
        p.select_option("#scope", "clean")
        p.wait_for_selector(".no-games")
        p.select_option("#scope", "all")
        p.click('[value="players"]')
        p.wait_for_selector(".by-kernel .name")
        self.assertEqual(p.inner_text(".by-kernel .name"), "Guest")
        self.shot("players")
        p.set_viewport_size({"width": 390, "height": 844})
        self.shot("narrow-history")
        self.assertTrue(p.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        self.assertTrue(p.eval_on_selector("#results", "e => e.scrollWidth <= e.clientWidth"))
        p.click('[value="games"]')
        p.wait_for_selector(".result-row[data-id]")
        self.shot("narrow-games")
        self.assertTrue(p.eval_on_selector("#results", "e => e.scrollWidth <= e.clientWidth"))
        self.assertTrue(p.is_visible("#volume"))
        self.assertEqual(self.errors, [])

    def test_fixed_depth_stays_selected_until_time(self):
        p = self.page
        p.click("#newGame")
        p.check('[name="human_color"][value="black"]')
        p.select_option('[name="kernel"]', "v3.0")
        p.fill('[name="seconds"]', "1")
        p.check('[name="manual"]')
        p.click("#form .primary")
        p.wait_for_selector("#gameStatus button")
        p.click("#mode [value=depth]")
        p.wait_for_selector('#mode [value=depth][aria-pressed=true]')
        self.assertEqual(p.input_value("#limitValue"), "4")

        for ply in (1, 3):
            p.click("#gameStatus button")
            p.wait_for_selector(f'.move[data-ply="{ply}"]')
            reply = self.game()["moves"][-1]
            self.assertEqual((reply["kernel"], reply["budget"], reply["depth"]),
                             ("v3.0", {"depth": 4}, 4))
            self.assertEqual(p.get_attribute("#mode [value=depth]", "aria-pressed"), "true")
            self.assertEqual(p.input_value("#limitValue"), "4")
            # Vary the human reply with the position, since search can break ties differently.
            legal = p.evaluate("async () => (await (await fetch('/api/state')).json()).legal")
            move = next(m for m in legal if len(m) == 4)
            p.click(f'[data-square="{move[:2]}"]')
            p.click(f'[data-square="{move[2:]}"]')
            p.wait_for_selector("#gameStatus button")

        p.reload()
        p.wait_for_selector("#gameStatus button")
        self.assertEqual(p.get_attribute("#mode [value=depth]", "aria-pressed"), "true")
        self.assertEqual(p.input_value("#limitValue"), "4")
        p.click("#mode [value=seconds]")
        p.wait_for_selector('#mode [value=seconds][aria-pressed=true]')
        self.assertEqual(p.input_value("#limitValue"), "1")
        p.click("#gameStatus button")
        p.wait_for_selector('.move[data-ply="5"]')
        self.assertEqual(self.game()["moves"][-1]["budget"], {"seconds": 1})
        self.assertEqual(self.errors, [])

    def test_continue_after_timeout_preserves_the_scored_win(self):
        p = self.page
        p.click("#newGame")
        p.check('[name="manual"]')
        p.fill('[name="seconds"]', '1')
        p.click("#form .primary")
        p.click("[data-square=e2]")
        p.click("[data-square=e4]")
        p.click("#gameStatus button")
        p.wait_for_selector('.move[data-ply="2"]')
        original = self.game()
        self.assertEqual(original["moves"][-1]["kernel"], "v3.0")
        # Advance White's clock without waiting for the full game limit.
        with self.room.changed:
            self.assertEqual(self.room.turn, "white")
            self.room.since -= 601
            self.assertTrue(self.room._flag())
        p.wait_for_selector("#continueUntimed")
        self.assertEqual(self.game()["result"], "0-1")
        self.shot("time-expired")
        p.click("#continueUntimed")
        p.wait_for_selector("#outcome", state="hidden")
        game = self.game()
        self.assertEqual(game["id"], original["id"])
        self.assertEqual(game["clocks"], {"white": None, "black": None})
        self.assertEqual(game["continuation"]["ply"], 2)
        self.assertEqual(game["continuation"]["result"], "*")
        self.shot("untimed-play")
        p.click("[data-square=g1]")
        p.click("[data-square=f3]")
        p.wait_for_selector('.move[data-ply="3"]')
        continued = self.game()
        self.assertEqual(continued["moves"][-1]["uci"], "g1f3")
        self.assertEqual(continued["result"], "0-1")
        p.click("#historyTab")
        p.wait_for_selector(f'.result-row[data-id="{original["id"]}"]')
        self.assertEqual(p.locator(".result-row[data-id]").count(), 1)
        self.assertIn("Engine win", p.inner_text("#results"))
        self.assertEqual(self.errors, [])

    def test_typed_time_drag_and_clean_game(self):
        p = self.page
        p.fill("#limitValue", "1")
        p.drag_and_drop('[data-square="d2"]', '[data-square="d4"]')
        p.wait_for_selector('.move[data-ply="2"]')
        game = self.game()
        self.assertEqual(game["moves"][0]["uci"], "d2d4")
        self.assertEqual(game["moves"][1]["budget"], {"seconds": 1})
        self.assertTrue(game["changed_search"])
        p.click("#newGame")
        p.fill('[name="seconds"]', '1')
        p.click("#form .primary")
        p.click("[data-square=e2]")
        p.click("[data-square=e4]")
        p.wait_for_selector('.move[data-ply="2"]')
        self.assertFalse(self.game().get("changed_search"))
        p.click("#historyTab")
        p.select_option("#scope", "clean")
        p.wait_for_function("() => document.querySelectorAll('.result-row[data-id]').length===1")
        self.assertIn("v3.0", p.inner_text("#results"))
        self.assertEqual(self.errors, [])


if __name__ == "__main__":
    unittest.main(verbosity=2)

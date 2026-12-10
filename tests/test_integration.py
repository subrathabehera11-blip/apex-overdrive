import json
import re
import tempfile
import threading
import time
import unittest
from pathlib import Path

from app import create_app

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "static"


class IntegrationAndFrontendIntegrityTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "integration.db"
        self.app = create_app(self.db_path)
        self.client = self.app.test_client()

    def tearDown(self) -> None:
        self.app.config["APEX_DB"].close()
        self.tmp.cleanup()

    def test_index_display_and_all_assets_served(self) -> None:
        for route in ("/", "/display", "/website", "/showcase"):
            res = self.client.get(route)
            self.assertEqual(res.status_code, 200, f"Route failed: {route}")
            html = res.get_data(as_text=True)
            res.close()

            assets = re.findall(r'(?:href|src)="(/static/[^"]+)"', html)
            self.assertGreaterEqual(len(assets), 3)
            for asset in assets:
                r = self.client.get(asset)
                self.assertEqual(r.status_code, 200, f"Asset failed to load: {asset}")
                self.assertGreater(len(r.data), 100, f"Asset empty: {asset}")
                r.close()

        for car_img in ("/static/img/cars/chiron.jpg", "/static/img/cars/revuelto.jpg", "/static/img/cars/senna.jpg"):
            ir = self.client.get(car_img)
            self.assertEqual(ir.status_code, 200, f"Car photo failed to load: {car_img}")
            self.assertGreater(len(ir.data), 10000)
            ir.close()

        self.assertTrue((ROOT / "START_APEX_OVERDRIVE.bat").is_file())
        self.assertTrue((ROOT / "APEX_OVERDRIVE_PORTAL.html").is_file())

    def test_all_dom_ids_wired_between_html_and_main_js(self) -> None:
        html = (STATIC / "index.html").read_text(encoding="utf-8")
        main_js = (STATIC / "js" / "main.js").read_text(encoding="utf-8")

        html_ids = set(re.findall(r'id="([^"]+)"', html))
        js_ids = set(re.findall(r'\$\("([^"]+)"\)', main_js))
        js_ids |= set(re.findall(r'getElementById\("([^"]+)"\)', main_js))

        missing = sorted(js_ids - html_ids)
        self.assertEqual(missing, [], f"IDs referenced in main.js missing from index.html: {missing}")

        # Verify all 7 main menu buttons exist
        for btn_id in (
            "menu-btn-play",
            "menu-btn-garage",
            "menu-btn-tracks",
            "menu-btn-difficulty",
            "menu-btn-leaderboard",
            "menu-btn-settings",
            "menu-btn-howto",
        ):
            self.assertIn(btn_id, html_ids)

        # Verify display.html inline script references only existing DOM IDs
        disp_html = (STATIC / "display.html").read_text(encoding="utf-8")
        disp_ids = set(re.findall(r'id="([^"]+)"', disp_html))
        disp_refs = set(re.findall(r'\$\("([^"]+)"\)', disp_html))
        self.assertEqual(sorted(disp_refs - disp_ids), [])

    def test_school_event_api_preferences_and_sse_broadcast(self) -> None:
        # Health check
        health = self.client.get("/api/health").get_json()
        self.assertEqual(health["status"], "ok")
        self.assertEqual(health["mode"], "shared-server")

        # Register player
        reg = self.client.post("/api/players/register", json={"username": "Kiran_6C"}).get_json()
        self.assertTrue(reg["isNew"])

        # Update preferences (verifies legacy alias mapping + new car IDs + underglow)
        pref = self.client.patch(
            "/api/players/kiran_6c/preferences",
            json={
                "difficultyLevel": 3,
                "selectedCar": "titan",
                "selectedPaint": "#ff2a85",
                "selectedUnderglow": "#fbbf24",
                "selectedTrack": "cyberpunk",
            },
        )
        self.assertEqual(pref.status_code, 200)
        p = pref.get_json()["player"]
        self.assertEqual(p["difficultyLevel"], 3)
        self.assertEqual(p["selectedCar"], "senna")
        self.assertEqual(p["selectedUnderglow"], "#fbbf24")
        self.assertEqual(p["selectedTrack"], "cyberpunk")

        # Verify GLTF availability discovery & Draco decoder serving
        cars_avail = self.client.get("/api/cars/available")
        self.assertEqual(cars_avail.status_code, 200)
        self.assertIn("chiron", cars_avail.get_json()["models"])

        draco_r = self.client.get("/static/vendor/draco/draco_decoder.wasm")
        self.assertEqual(draco_r.status_code, 200)
        self.assertGreater(len(draco_r.data), 10000)
        draco_r.close()

        # Verify XSS & 2-18 char username sanitization
        short_reg = self.client.post("/api/players/register", json={"username": "A"})
        self.assertEqual(short_reg.status_code, 400)
        xss_reg = self.client.post("/api/players/register", json={"username": "<script>AaravLongName12345</script>"}).get_json()
        self.assertNotIn("<", xss_reg["player"]["username"])
        self.assertNotIn(">", xss_reg["player"]["username"])
        self.assertLessEqual(len(xss_reg["player"]["username"]), 18)
        self.assertGreaterEqual(len(xss_reg["player"]["username"]), 2)

        # Subscribe to broadcaster queue to simulate second connected school computer
        broadcaster = self.app.config["BROADCASTER"]
        q = broadcaster.subscribe()
        try:
            sub = self.client.post(
                "/api/races",
                json={
                    "username": "KIRAN_6C",
                    "trackId": "cyberpunk",
                    "carId": "senna",
                    "paint": "#ff2a85",
                    "underglow": "#fbbf24",
                    "difficultyLevel": 3,
                    "position": 1,
                    "mathPoints": 525,
                    "racingPoints": 420,
                    "starPoints": 160,
                    "starsCollected": 6,
                    "raceTime": 74.2,
                    "bestLapTime": 36.4,
                    "maxSpeed": 304,
                    "speedTrapKmh": 292,
                    "ghostSamples": [
                        {"t": 0.0, "s": 0.0, "l": 0.0, "spd": 20},
                        {"t": 10.0, "s": 0.14, "l": -1.2, "spd": 65},
                        {"t": 40.0, "s": 0.55, "l": 0.8, "spd": 70},
                        {"t": 74.2, "s": 0.99, "l": 0.5, "spd": 72},
                    ],
                    "correctAnswers": 3,
                    "incorrectAnswers": 0,
                    "avgAnswerTime": 2.9,
                },
            )
            self.assertEqual(sub.status_code, 200)
            data = sub.get_json()
            self.assertEqual(data["player"]["totalEventPoints"], 1105)
            self.assertEqual(data["player"]["totalStars"], 6)
            self.assertEqual(data["newRank"], 1)
            self.assertTrue(data["isNewLeader"])

            # Verify SSE broadcast & tickerEvents were pushed to second client
            sse_msg = q.get(timeout=1.0)
            self.assertIn("event: leaderboard", sse_msg)
            self.assertIn("Kiran_6C", sse_msg)
            self.assertIn("eventStats", sse_msg)
            self.assertIn("tickerEvents", sse_msg)

            stats_res = self.client.get("/api/stats")
            self.assertEqual(stats_res.status_code, 200)
            stats = stats_res.get_json()["stats"]
            self.assertEqual(stats["totalPlayers"], 1)
            self.assertEqual(stats["totalRaces"], 1)
            self.assertEqual(stats["totalQuestionsAnswered"], 3)
            self.assertEqual(stats["totalStarsCollected"], 6)
            self.assertEqual(stats["overallAccuracy"], 100.0)
            self.assertEqual(stats["topSpeedOverall"], 304)
        finally:
            broadcaster.unsubscribe(q)

        # Verify server-side anti-exploit ceiling enforcement (math<=750, racing<=450, star<=350 -> total<=1550)
        clamped = self.client.post(
            "/api/races",
            json={
                "username": "HackerTest",
                "mathPoints": 999999,
                "racingPoints": 999999,
                "starPoints": 999999,
                "starsCollected": 999,
                "raceTime": 50.0,
                "correctAnswers": 10,
            },
        ).get_json()
        self.assertLessEqual(clamped["player"]["totalEventPoints"], 1550)
        self.assertLessEqual(clamped["player"]["totalStars"], 40)
        self.assertEqual(clamped["player"]["correctAnswers"], 3)

        # Verify Ghost API retrieval & faster-only overwrite per track
        ghost_res = self.client.get("/api/ghosts/cyberpunk")
        self.assertEqual(ghost_res.status_code, 200)
        ghost = ghost_res.get_json()["ghost"]
        self.assertIsNotNone(ghost)
        self.assertEqual(ghost["username"], "Kiran_6C")
        self.assertEqual(len(ghost["samples"]), 4)

        # Slower run must not replace existing #1 ghost
        self.client.post(
            "/api/races",
            json={
                "username": "SlowGhost",
                "trackId": "cyberpunk",
                "mathPoints": 400,
                "racingPoints": 300,
                "raceTime": 110.5,
                "ghostSamples": [
                    {"t": 0, "s": 0, "l": 0},
                    {"t": 35, "s": 0.3, "l": 0},
                    {"t": 70, "s": 0.6, "l": 0},
                    {"t": 110.5, "s": 0.99, "l": 0},
                ],
            },
        )
        self.assertEqual(self.client.get("/api/ghosts/cyberpunk").get_json()["ghost"]["username"], "Kiran_6C")

        # Faster run updates track #1 ghost
        self.client.post(
            "/api/races",
            json={
                "username": "FastGhost",
                "trackId": "cyberpunk",
                "mathPoints": 500,
                "racingPoints": 400,
                "raceTime": 62.4,
                "ghostSamples": [
                    {"t": 0, "s": 0, "l": 0},
                    {"t": 20, "s": 0.33, "l": 0},
                    {"t": 42, "s": 0.66, "l": 0},
                    {"t": 62.4, "s": 0.99, "l": 0},
                ],
            },
        )
        self.assertEqual(self.client.get("/api/ghosts/cyberpunk").get_json()["ghost"]["username"], "FastGhost")

        # Verify SQLite WAL mode & busy timeout pragmas
        conn = self.app.config["APEX_DB"]._conn
        self.assertEqual(conn.execute("PRAGMA journal_mode;").fetchone()[0].lower(), "wal")
        self.assertEqual(conn.execute("PRAGMA busy_timeout;").fetchone()[0], 5000)

        # Verify PIN-locked CSV Export endpoint
        self.assertEqual(self.client.get("/api/export.csv").status_code, 403)
        self.assertEqual(self.client.get("/api/export.csv?pin=wrong").status_code, 403)
        csv_ok = self.client.get("/api/export.csv", headers={"X-Admin-Pin": "2026"})
        self.assertEqual(csv_ok.status_code, 200)
        csv_text = csv_ok.get_data(as_text=True)
        self.assertIn("Username,Qualifying Score,Math Points,Racing Points,Star Points", csv_text)
        self.assertIn("Kiran_6C", csv_text)
        csv_ok.close()

    def test_legacy_schema_auto_migration(self) -> None:
        import sqlite3

        # Simulate a legacy database file created before star/underglow columns existed
        legacy_path = Path(self.tmp.name) / "legacy.db"
        app_init = create_app(legacy_path)
        client_init = app_init.test_client()
        client_init.post("/api/races", json={"username": "LegacyRacer", "mathPoints": 300, "racingPoints": 300, "raceTime": 85.0})
        app_init.config["APEX_DB"].close()

        conn = sqlite3.connect(legacy_path)
        for stmt in (
            "ALTER TABLE players DROP COLUMN selected_underglow",
            "ALTER TABLE players DROP COLUMN total_stars",
            "ALTER TABLE race_history DROP COLUMN star_points",
            "ALTER TABLE race_history DROP COLUMN stars_collected",
        ):
            conn.execute(stmt)
        conn.commit()
        conn.close()

        # Re-open with current create_app() and verify seamless migration + queries
        migrated_app = create_app(legacy_path)
        try:
            mc = migrated_app.test_client()
            lb = mc.get("/api/leaderboard").get_json()["entries"]
            self.assertEqual(len(lb), 1)
            self.assertEqual(lb[0]["selectedUnderglow"], "#00f0ff")
            self.assertEqual(lb[0]["totalStars"], 0)
            res = mc.post(
                "/api/races",
                json={
                    "username": "LegacyRacer",
                    "mathPoints": 450,
                    "racingPoints": 400,
                    "starPoints": 125,
                    "starsCollected": 5,
                    "raceTime": 78.0,
                },
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.get_json()["player"]["totalStars"], 5)
        finally:
            migrated_app.config["APEX_DB"].close()

    def test_leaderboard_remove_player_and_sse_broadcast(self) -> None:
        self.client.post("/api/races", json={"username": "RacerAlice", "mathPoints": 450, "racingPoints": 450, "raceTime": 70.0})
        self.client.post("/api/races", json={"username": "RacerBob", "mathPoints": 400, "racingPoints": 400, "raceTime": 75.0})

        # Verify unauthorized delete without or with wrong PIN is blocked (403)
        unauth = self.client.delete("/api/players/raceralice")
        self.assertEqual(unauth.status_code, 403)
        wrong_pin = self.client.delete("/api/players/raceralice", headers={"X-Admin-Pin": "0000"})
        self.assertEqual(wrong_pin.status_code, 403)

        bad_ver = self.client.post("/api/organizer/verify", json={"pin": "0000"})
        self.assertEqual(bad_ver.status_code, 403)
        good_ver = self.client.post("/api/organizer/verify", json={"pin": "2026"})
        self.assertEqual(good_ver.status_code, 200)
        self.assertTrue(good_ver.get_json()["authorized"])

        broadcaster = self.app.config["BROADCASTER"]
        q = broadcaster.subscribe()
        try:
            del_res = self.client.delete("/api/players/raceralice", headers={"X-Admin-Pin": "2026"})
            self.assertEqual(del_res.status_code, 200)
            data = del_res.get_json()
            self.assertTrue(data["removed"])
            self.assertEqual(data["username"], "RacerAlice")
            self.assertEqual([e["username"] for e in data["leaderboard"]], ["RacerBob"])
            self.assertEqual(data["leaderboard"][0]["rank"], 1)

            sse_msg = q.get(timeout=1.0)
            self.assertIn("lastRemoved", sse_msg)
            self.assertIn("RacerAlice", sse_msg)

            not_found = self.client.delete("/api/players/raceralice", headers={"X-Admin-Pin": "2026"})
            self.assertEqual(not_found.status_code, 404)
        finally:
            broadcaster.unsubscribe(q)


if __name__ == "__main__":
    unittest.main()

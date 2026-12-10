import tempfile
import unittest
from pathlib import Path

from app import create_app


class BackendTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "test.db"
        self.app = create_app(self.db_path)
        self.client = self.app.test_client()

    def tearDown(self) -> None:
        self.app.config["APEX_DB"].close()
        self.tmp.cleanup()

    def test_case_insensitive_registration(self) -> None:
        r1 = self.client.post("/api/players/register", json={"username": "Aarav"})
        self.assertEqual(r1.status_code, 200)
        d1 = r1.get_json()
        self.assertTrue(d1["isNew"])
        self.assertEqual(d1["player"]["username"], "Aarav")

        r2 = self.client.post("/api/players/register", json={"username": "  aaRaV  "})
        self.assertEqual(r2.status_code, 200)
        d2 = r2.get_json()
        self.assertFalse(d2["isNew"])
        self.assertEqual(d2["player"]["id"], d1["player"]["id"])

    def test_qualifying_score_and_tiebreaker(self) -> None:
        # Player A scores 900 in 80s
        res_a1 = self.client.post(
            "/api/races",
            json={
                "username": "Alice",
                "mathPoints": 500,
                "racingPoints": 400,
                "raceTime": 80.0,
                "bestLapTime": 39.0,
                "maxSpeed": 310,
                "correctAnswers": 3,
                "incorrectAnswers": 0,
                "avgAnswerTime": 3.2,
                "difficultyLevel": 2,
            },
        ).get_json()
        self.assertEqual(res_a1["player"]["totalEventPoints"], 900)
        self.assertEqual(res_a1["newRank"], 1)

        # Worse subsequent attempt (600 pts in 95s) must NOT overwrite qualifying 900 pts
        res_a2 = self.client.post(
            "/api/races",
            json={
                "username": "alice",
                "mathPoints": 300,
                "racingPoints": 300,
                "raceTime": 95.0,
                "bestLapTime": 45.0,
                "maxSpeed": 280,
                "correctAnswers": 2,
                "incorrectAnswers": 1,
                "avgAnswerTime": 5.0,
                "difficultyLevel": 2,
            },
        ).get_json()
        self.assertFalse(res_a2["improvedQualifying"])
        self.assertEqual(res_a2["player"]["totalEventPoints"], 900)
        self.assertEqual(res_a2["player"]["qualifyingTime"], 80.0)
        self.assertEqual(res_a2["player"]["racesPlayed"], 2)

        # Player B also scores 900, but faster (72s) -> takes Rank 1!
        res_b = self.client.post(
            "/api/races",
            json={
                "username": "Bob",
                "mathPoints": 500,
                "racingPoints": 400,
                "raceTime": 72.0,
                "bestLapTime": 35.0,
                "maxSpeed": 325,
                "correctAnswers": 3,
                "incorrectAnswers": 0,
                "avgAnswerTime": 2.5,
                "difficultyLevel": 2,
            },
        ).get_json()
        self.assertEqual(res_b["newRank"], 1)
        self.assertTrue(res_b["isNewLeader"])
        lb = res_b["leaderboard"]
        self.assertEqual([e["username"] for e in lb], ["Bob", "Alice"])

    def test_top_15_keeps_displaced_profiles(self) -> None:
        for i in range(17):
            self.client.post(
                "/api/races",
                json={
                    "username": f"Racer_{i:02d}",
                    "mathPoints": 300 + i * 20,
                    "racingPoints": 300,
                    "raceTime": 85.0 - i * 0.5,
                    "bestLapTime": 40.0,
                    "maxSpeed": 300,
                    "correctAnswers": 2,
                    "incorrectAnswers": 1,
                    "avgAnswerTime": 4.0,
                    "difficultyLevel": 1,
                },
            )
        lb = self.client.get("/api/leaderboard").get_json()
        self.assertEqual(len(lb["entries"]), 15)
        self.assertEqual(lb["totalRankedPlayers"], 17)
        self.assertEqual(lb["entries"][0]["username"], "Racer_16")

        # Displaced player still retains full profile!
        p0 = self.client.get("/api/players/Racer_00").get_json()["player"]
        self.assertEqual(p0["racesPlayed"], 1)
        self.assertEqual(p0["rank"], 17)


if __name__ == "__main__":
    unittest.main()

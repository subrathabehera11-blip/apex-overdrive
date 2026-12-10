import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


class Database:
    """Thread-safe SQLite storage for APEX OVERDRIVE player profiles, races, and leaderboard."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = str(db_path)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        with self._lock:
            self._conn.execute("PRAGMA journal_mode=WAL;")
            self._conn.execute("PRAGMA synchronous=NORMAL;")
            self._conn.execute("PRAGMA busy_timeout=5000;")
            self._conn.execute("PRAGMA foreign_keys=ON;")
            self._init_schema()

    def _init_schema(self) -> None:
        self._conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS players (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                username_lower TEXT NOT NULL UNIQUE,
                races_played INTEGER NOT NULL DEFAULT 0,
                qualifying_points INTEGER NOT NULL DEFAULT 0,
                qualifying_time REAL,
                cumulative_points INTEGER NOT NULL DEFAULT 0,
                highest_race_score INTEGER NOT NULL DEFAULT 0,
                best_race_time REAL,
                best_lap_time REAL,
                total_correct INTEGER NOT NULL DEFAULT 0,
                total_incorrect INTEGER NOT NULL DEFAULT 0,
                total_answer_time REAL NOT NULL DEFAULT 0.0,
                total_questions INTEGER NOT NULL DEFAULT 0,
                difficulty_level INTEGER NOT NULL DEFAULT 1,
                selected_car TEXT NOT NULL DEFAULT 'chiron',
                selected_paint TEXT NOT NULL DEFAULT '#1d4ed8',
                selected_track TEXT NOT NULL DEFAULT 'circuit',
                last_played_date TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_players_leaderboard
            ON players (qualifying_points DESC, qualifying_time ASC);

            CREATE TABLE IF NOT EXISTS race_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
                track_id TEXT NOT NULL,
                car_id TEXT NOT NULL,
                difficulty_level INTEGER NOT NULL,
                position INTEGER NOT NULL,
                total_score INTEGER NOT NULL,
                math_points INTEGER NOT NULL,
                racing_points INTEGER NOT NULL,
                star_points INTEGER NOT NULL DEFAULT 0,
                stars_collected INTEGER NOT NULL DEFAULT 0,
                race_time REAL NOT NULL,
                best_lap_time REAL NOT NULL,
                max_speed REAL NOT NULL,
                correct_answers INTEGER NOT NULL,
                incorrect_answers INTEGER NOT NULL,
                avg_answer_time REAL NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        # Safe additive migrations for existing event databases
        p_cols = {r["name"] for r in self._conn.execute("PRAGMA table_info(players)").fetchall()}
        if "selected_underglow" not in p_cols:
            self._conn.execute("ALTER TABLE players ADD COLUMN selected_underglow TEXT NOT NULL DEFAULT '#00f0ff'")
        if "total_stars" not in p_cols:
            self._conn.execute("ALTER TABLE players ADD COLUMN total_stars INTEGER NOT NULL DEFAULT 0")
        if "peak_speed_trap" not in p_cols:
            self._conn.execute("ALTER TABLE players ADD COLUMN peak_speed_trap REAL NOT NULL DEFAULT 0.0")
        if "qualifying_math_points" not in p_cols:
            self._conn.execute("ALTER TABLE players ADD COLUMN qualifying_math_points INTEGER NOT NULL DEFAULT 0")
        if "qualifying_racing_points" not in p_cols:
            self._conn.execute("ALTER TABLE players ADD COLUMN qualifying_racing_points INTEGER NOT NULL DEFAULT 0")
        if "qualifying_star_points" not in p_cols:
            self._conn.execute("ALTER TABLE players ADD COLUMN qualifying_star_points INTEGER NOT NULL DEFAULT 0")

        h_cols = {r["name"] for r in self._conn.execute("PRAGMA table_info(race_history)").fetchall()}
        if "star_points" not in h_cols:
            self._conn.execute("ALTER TABLE race_history ADD COLUMN star_points INTEGER NOT NULL DEFAULT 0")
        if "stars_collected" not in h_cols:
            self._conn.execute("ALTER TABLE race_history ADD COLUMN stars_collected INTEGER NOT NULL DEFAULT 0")
        if "speed_trap" not in h_cols:
            self._conn.execute("ALTER TABLE race_history ADD COLUMN speed_trap REAL NOT NULL DEFAULT 0.0")

        self._conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ghost_records (
                track_id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                car_id TEXT NOT NULL,
                paint TEXT NOT NULL,
                race_time REAL NOT NULL,
                total_score INTEGER NOT NULL,
                samples_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )
        self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    VALID_CARS = ("chiron", "revuelto", "senna", "vortex", "aether", "titan")
    LEGACY_CAR_MAP = {"vortex": "chiron", "aether": "revuelto", "titan": "senna"}

    @staticmethod
    def _clean_username(raw_username: str) -> str:
        # Strip unsafe HTML & control chars while enforcing 2-18 char event policy
        cleaned = "".join(ch for ch in raw_username if ord(ch) >= 32 and ch not in "<>&\"'`")
        cleaned = " ".join(cleaned.strip().split())
        if len(cleaned) > 18:
            cleaned = cleaned[:18].strip()
        return cleaned

    @staticmethod
    def _now_iso() -> str:
        return datetime.now(timezone.utc).isoformat()

    @classmethod
    def _serialize_player(cls, row: sqlite3.Row, rank: Optional[int] = None) -> Dict[str, Any]:
        total_q = row["total_questions"] or 0
        total_correct = row["total_correct"] or 0
        accuracy = round((total_correct / total_q) * 100.0, 1) if total_q > 0 else 0.0
        avg_ans = round((row["total_answer_time"] / total_q), 2) if total_q > 0 else 0.0
        raw_car = row["selected_car"]
        sel_car = cls.LEGACY_CAR_MAP.get(raw_car, raw_car)
        if sel_car not in ("chiron", "revuelto", "senna"):
            sel_car = "chiron"
        data = {
            "id": row["id"],
            "username": row["username"],
            "racesPlayed": row["races_played"],
            "totalEventPoints": row["qualifying_points"],
            "qualifyingTime": row["qualifying_time"],
            "cumulativePoints": row["cumulative_points"],
            "highestRaceScore": row["highest_race_score"],
            "bestRaceTime": row["best_race_time"],
            "bestLapTime": row["best_lap_time"],
            "mathAccuracy": accuracy,
            "correctAnswers": total_correct,
            "incorrectAnswers": row["total_incorrect"],
            "avgAnswerTime": avg_ans,
            "difficultyLevel": row["difficulty_level"],
            "selectedCar": sel_car,
            "selectedPaint": row["selected_paint"],
            "selectedUnderglow": row["selected_underglow"] if "selected_underglow" in row.keys() else "#00f0ff",
            "selectedTrack": row["selected_track"],
            "totalStars": row["total_stars"] if "total_stars" in row.keys() else 0,
            "peakSpeedTrap": round(float(row["peak_speed_trap"])) if "peak_speed_trap" in row.keys() else 0,
            "qualifyingMathPoints": row["qualifying_math_points"] if "qualifying_math_points" in row.keys() else 0,
            "qualifyingRacingPoints": row["qualifying_racing_points"] if "qualifying_racing_points" in row.keys() else 0,
            "qualifyingStarPoints": row["qualifying_star_points"] if "qualifying_star_points" in row.keys() else 0,
            "lastPlayedDate": row["last_played_date"],
            "createdAt": row["created_at"],
        }
        if rank is not None:
            data["rank"] = rank
        return data

    def _compute_rank(self, username_lower: str) -> Optional[int]:
        row = self._conn.execute(
            "SELECT races_played, qualifying_points, qualifying_time, id FROM players WHERE username_lower = ?",
            (username_lower,),
        ).fetchone()
        if not row or row["races_played"] <= 0:
            return None
        q_pts = row["qualifying_points"]
        q_time = row["qualifying_time"] if row["qualifying_time"] is not None else 9999999.0
        pid = row["id"]
        better = self._conn.execute(
            """
            SELECT COUNT(*) AS cnt FROM players
            WHERE races_played > 0 AND (
                qualifying_points > ?
                OR (qualifying_points = ? AND COALESCE(qualifying_time, 9999999.0) < ?)
                OR (qualifying_points = ? AND COALESCE(qualifying_time, 9999999.0) = ? AND id < ?)
            )
            """,
            (q_pts, q_pts, q_time, q_pts, q_time, pid),
        ).fetchone()["cnt"]
        return int(better) + 1

    def register_or_load_player(self, raw_username: str) -> Dict[str, Any]:
        username = self._clean_username(raw_username)
        if len(username) < 2:
            raise ValueError("Username must be 2 to 18 characters.")
        key = username.lower()

        with self._lock:
            existing = self._conn.execute(
                "SELECT * FROM players WHERE username_lower = ?", (key,)
            ).fetchone()
            if existing:
                rank = self._compute_rank(key)
                return {
                    "isNew": False,
                    "player": self._serialize_player(existing, rank=rank),
                }

            now = self._now_iso()
            self._conn.execute(
                """
                INSERT INTO players (username, username_lower, selected_paint, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (username, key, "#0e1118", now),
            )
            self._conn.commit()
            created = self._conn.execute(
                "SELECT * FROM players WHERE username_lower = ?", (key,)
            ).fetchone()
            return {
                "isNew": True,
                "player": self._serialize_player(created, rank=None),
            }

    def get_player(self, raw_username: str) -> Optional[Dict[str, Any]]:
        key = " ".join(raw_username.strip().split()).lower()
        if not key:
            return None
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM players WHERE username_lower = ?", (key,)
            ).fetchone()
            if not row:
                return None
            return self._serialize_player(row, rank=self._compute_rank(key))

    def update_preferences(
        self,
        raw_username: str,
        difficulty_level: Optional[int] = None,
        selected_car: Optional[str] = None,
        selected_paint: Optional[str] = None,
        selected_underglow: Optional[str] = None,
        selected_track: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        key = " ".join(raw_username.strip().split()).lower()
        if not key:
            return None
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM players WHERE username_lower = ?", (key,)
            ).fetchone()
            if not row:
                return None

            new_diff = int(difficulty_level) if difficulty_level in (1, 2, 3, 4) else row["difficulty_level"]
            if selected_car in self.VALID_CARS:
                new_car = self.LEGACY_CAR_MAP.get(selected_car, selected_car)
            else:
                new_car = row["selected_car"]
            new_paint = selected_paint if (isinstance(selected_paint, str) and selected_paint.startswith("#") and len(selected_paint) <= 9) else row["selected_paint"]
            new_underglow = selected_underglow if (isinstance(selected_underglow, str) and selected_underglow.startswith("#") and len(selected_underglow) <= 9) else row["selected_underglow"]
            new_track = selected_track if selected_track in ("circuit", "cyberpunk") else row["selected_track"]

            self._conn.execute(
                """
                UPDATE players
                SET difficulty_level = ?, selected_car = ?, selected_paint = ?, selected_underglow = ?, selected_track = ?
                WHERE id = ?
                """,
                (new_diff, new_car, new_paint, new_underglow, new_track, row["id"]),
            )
            self._conn.commit()
            updated = self._conn.execute("SELECT * FROM players WHERE id = ?", (row["id"],)).fetchone()
            return self._serialize_player(updated, rank=self._compute_rank(key))

    def get_leaderboard(self, limit: int = 15) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT * FROM players
                WHERE races_played > 0
                ORDER BY qualifying_points DESC, COALESCE(qualifying_time, 9999999.0) ASC, id ASC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
            return [self._serialize_player(r, rank=idx + 1) for idx, r in enumerate(rows)]

    def get_total_ranked_players(self) -> int:
        with self._lock:
            return int(
                self._conn.execute(
                    "SELECT COUNT(*) AS cnt FROM players WHERE races_played > 0"
                ).fetchone()["cnt"]
            )

    def remove_player(self, raw_username: str) -> Optional[Dict[str, Any]]:
        key = " ".join(raw_username.strip().split()).lower()
        if not key:
            return None
        with self._lock:
            existing = self._conn.execute(
                "SELECT id, username FROM players WHERE username_lower = ?", (key,)
            ).fetchone()
            if not existing:
                return None
            self._conn.execute("DELETE FROM players WHERE id = ?", (existing["id"],))
            self._conn.commit()
            return {
                "removed": True,
                "username": existing["username"],
                "leaderboard": self.get_leaderboard(15),
                "totalRankedPlayers": self.get_total_ranked_players(),
                "eventStats": self.get_event_stats(),
            }

    def submit_race(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        import json as _json

        clean_name = self._clean_username(str(payload.get("username", "")))
        if len(clean_name) < 2:
            raise ValueError("Username must be 2 to 18 characters.")
        key = clean_name.lower()

        track_id = str(payload.get("trackId", "circuit"))
        if track_id not in ("circuit", "cyberpunk"):
            track_id = "circuit"
        raw_car = str(payload.get("carId", "chiron"))
        car_id = self.LEGACY_CAR_MAP.get(raw_car, raw_car)
        if car_id not in ("chiron", "revuelto", "senna"):
            car_id = "chiron"
        paint = str(payload.get("paint", "#0e1118"))
        underglow = str(payload.get("underglow", "#00f0ff"))
        if not (underglow.startswith("#") and len(underglow) <= 9):
            underglow = "#00f0ff"
        difficulty = max(1, min(4, int(payload.get("difficultyLevel", 1))))
        position = max(1, min(4, int(payload.get("position", 1))))
        # Section 7 Anti-Exploit Scoring Economy Ceilings
        math_points = max(0, min(750, int(payload.get("mathPoints", 0))))
        racing_points = max(0, min(450, int(payload.get("racingPoints", 0))))
        star_points = max(0, min(350, int(payload.get("starPoints", 0))))
        stars_collected = max(0, min(40, int(payload.get("starsCollected", 0))))
        total_score = math_points + racing_points + star_points
        race_time = max(5.0, float(payload.get("raceTime", 60.0)))
        best_lap_time = max(2.5, float(payload.get("bestLapTime", race_time)))
        max_speed = max(0.0, min(520.0, float(payload.get("maxSpeed", 0.0))))
        speed_trap = max(0.0, min(520.0, float(payload.get("speedTrapKmh", 0.0))))
        correct_answers = max(0, min(3, int(payload.get("correctAnswers", 0))))
        incorrect_answers = max(0, min(3, int(payload.get("incorrectAnswers", 0))))
        avg_answer_time = max(0.0, min(60.0, float(payload.get("avgAnswerTime", 0.0))))
        questions_count = correct_answers + incorrect_answers

        raw_ghost = payload.get("ghostSamples")
        ghost_samples = None
        if isinstance(raw_ghost, list) and 4 <= len(raw_ghost) <= 1500:
            cleaned_pts = []
            for pt in raw_ghost:
                if isinstance(pt, dict) and "t" in pt and "s" in pt:
                    cleaned_pts.append(
                        {
                            "t": round(max(0.0, float(pt["t"])), 2),
                            "s": round(float(pt["s"]) % 1.0, 5),
                            "l": round(max(-15.0, min(15.0, float(pt.get("l", 0.0)))), 2),
                        }
                    )
            if len(cleaned_pts) >= 4:
                ghost_samples = cleaned_pts

        with self._lock:
            # Ensure player exists
            player = self._conn.execute(
                "SELECT * FROM players WHERE username_lower = ?", (key,)
            ).fetchone()
            if not player:
                self.register_or_load_player(clean_name)
                player = self._conn.execute(
                    "SELECT * FROM players WHERE username_lower = ?", (key,)
                ).fetchone()

            prev_rank = self._compute_rank(key)
            prev_leader_row = self._conn.execute(
                """
                SELECT username_lower FROM players
                WHERE races_played > 0
                ORDER BY qualifying_points DESC, COALESCE(qualifying_time, 9999999.0) ASC, id ASC
                LIMIT 1
                """
            ).fetchone()
            prev_leader = prev_leader_row["username_lower"] if prev_leader_row else None

            now = self._now_iso()
            self._conn.execute(
                """
                INSERT INTO race_history (
                    player_id, track_id, car_id, difficulty_level, position,
                    total_score, math_points, racing_points, star_points, stars_collected,
                    race_time, best_lap_time, max_speed, speed_trap, correct_answers, incorrect_answers,
                    avg_answer_time, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    player["id"], track_id, car_id, difficulty, position,
                    total_score, math_points, racing_points, star_points, stars_collected,
                    race_time, best_lap_time, max_speed, speed_trap, correct_answers, incorrect_answers,
                    avg_answer_time, now,
                ),
            )

            # Determine qualifying performance (never let worse attempt overwrite better qualifying performance)
            is_first_race = player["races_played"] == 0 or player["qualifying_time"] is None
            curr_q_pts = player["qualifying_points"]
            curr_q_time = player["qualifying_time"] if player["qualifying_time"] is not None else 9999999.0
            improved_qualifying = (
                is_first_race
                or total_score > curr_q_pts
                or (total_score == curr_q_pts and race_time < curr_q_time)
            )

            new_q_pts = total_score if improved_qualifying else curr_q_pts
            new_q_time = race_time if improved_qualifying else player["qualifying_time"]
            new_q_math = math_points if improved_qualifying else (player["qualifying_math_points"] if "qualifying_math_points" in player.keys() else 0)
            new_q_race = racing_points if improved_qualifying else (player["qualifying_racing_points"] if "qualifying_racing_points" in player.keys() else 0)
            new_q_star = star_points if improved_qualifying else (player["qualifying_star_points"] if "qualifying_star_points" in player.keys() else 0)

            new_highest = max(player["highest_race_score"], total_score)
            new_best_race = (
                race_time
                if player["best_race_time"] is None
                else min(player["best_race_time"], race_time)
            )
            new_best_lap = (
                best_lap_time
                if player["best_lap_time"] is None
                else min(player["best_lap_time"], best_lap_time)
            )
            curr_trap = float(player["peak_speed_trap"]) if "peak_speed_trap" in player.keys() and player["peak_speed_trap"] is not None else 0.0
            new_peak_trap = max(curr_trap, speed_trap)

            self._conn.execute(
                """
                UPDATE players SET
                    races_played = races_played + 1,
                    qualifying_points = ?,
                    qualifying_time = ?,
                    qualifying_math_points = ?,
                    qualifying_racing_points = ?,
                    qualifying_star_points = ?,
                    cumulative_points = cumulative_points + ?,
                    highest_race_score = ?,
                    best_race_time = ?,
                    best_lap_time = ?,
                    peak_speed_trap = ?,
                    total_correct = total_correct + ?,
                    total_incorrect = total_incorrect + ?,
                    total_answer_time = total_answer_time + ?,
                    total_questions = total_questions + ?,
                    total_stars = total_stars + ?,
                    difficulty_level = ?,
                    selected_car = ?,
                    selected_paint = ?,
                    selected_underglow = ?,
                    selected_track = ?,
                    last_played_date = ?
                WHERE id = ?
                """,
                (
                    new_q_pts,
                    new_q_time,
                    new_q_math,
                    new_q_race,
                    new_q_star,
                    total_score,
                    new_highest,
                    new_best_race,
                    new_best_lap,
                    new_peak_trap,
                    correct_answers,
                    incorrect_answers,
                    avg_answer_time * questions_count,
                    questions_count,
                    stars_collected,
                    difficulty,
                    car_id,
                    paint,
                    underglow,
                    track_id if track_id in ("circuit", "cyberpunk") else player["selected_track"],
                    now,
                    player["id"],
                ),
            )

            # Save #1 Active-Time Ghost Record per track if fastest clean time on this track
            new_track_ghost = False
            if ghost_samples is not None:
                existing_ghost = self._conn.execute(
                    "SELECT race_time, total_score FROM ghost_records WHERE track_id = ?", (track_id,)
                ).fetchone()
                should_replace = (
                    existing_ghost is None
                    or race_time < float(existing_ghost["race_time"])
                    or (abs(race_time - float(existing_ghost["race_time"])) < 0.05 and total_score > int(existing_ghost["total_score"]))
                )
                if should_replace:
                    self._conn.execute(
                        """
                        INSERT INTO ghost_records (track_id, username, car_id, paint, race_time, total_score, samples_json, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(track_id) DO UPDATE SET
                            username = excluded.username,
                            car_id = excluded.car_id,
                            paint = excluded.paint,
                            race_time = excluded.race_time,
                            total_score = excluded.total_score,
                            samples_json = excluded.samples_json,
                            updated_at = excluded.updated_at
                        """,
                        (track_id, player["username"], car_id, paint, race_time, total_score, _json.dumps(ghost_samples, separators=(",", ":")), now),
                    )
                    new_track_ghost = True

            self._conn.commit()

            new_rank = self._compute_rank(key)
            updated_player = self._conn.execute(
                "SELECT * FROM players WHERE id = ?", (player["id"],)
            ).fetchone()
            leaderboard = self.get_leaderboard(15)
            new_leader = leaderboard[0]["username"].lower() if leaderboard else None

            is_new_leader = (
                new_leader == key and prev_leader != key
            )
            rank_improved = (
                new_rank is not None and (prev_rank is None or new_rank < prev_rank)
            )

            return {
                "player": self._serialize_player(updated_player, rank=new_rank),
                "previousRank": prev_rank,
                "newRank": new_rank,
                "rankImproved": rank_improved,
                "isNewLeader": is_new_leader,
                "newTrackGhost": new_track_ghost,
                "improvedQualifying": improved_qualifying,
                "speedTrapKmh": round(speed_trap),
                "leaderboard": leaderboard,
                "totalRankedPlayers": self.get_total_ranked_players(),
                "eventStats": self.get_event_stats(),
            }

    def get_ghost(self, track_id: str) -> Optional[Dict[str, Any]]:
        import json as _json

        tid = track_id if track_id in ("circuit", "cyberpunk") else "circuit"
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM ghost_records WHERE track_id = ?", (tid,)
            ).fetchone()
            if not row:
                return None
            try:
                samples = _json.loads(row["samples_json"])
            except Exception:
                samples = []
            return {
                "trackId": row["track_id"],
                "username": row["username"],
                "carId": row["car_id"],
                "paint": row["paint"],
                "raceTime": row["race_time"],
                "totalScore": row["total_score"],
                "samples": samples,
                "updatedAt": row["updated_at"],
            }

    def get_export_rows(self) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT * FROM players
                WHERE races_played > 0
                ORDER BY qualifying_points DESC, COALESCE(qualifying_time, 9999999.0) ASC, id ASC
                """
            ).fetchall()
            return [self._serialize_player(r, rank=idx + 1) for idx, r in enumerate(rows)]

    def get_event_stats(self) -> Dict[str, Any]:
        with self._lock:
            p_row = self._conn.execute(
                """
                SELECT
                    COUNT(*) AS total_players,
                    COALESCE(SUM(races_played), 0) AS total_races,
                    COALESCE(SUM(total_questions), 0) AS total_questions,
                    COALESCE(SUM(total_correct), 0) AS total_correct,
                    COALESCE(SUM(total_stars), 0) AS total_stars,
                    COALESCE(MAX(qualifying_points), 0) AS top_score,
                    MIN(best_race_time) AS fastest_race
                FROM players
                WHERE races_played > 0
                """
            ).fetchone()
            h_row = self._conn.execute(
                "SELECT COALESCE(MAX(max_speed), 0) AS top_speed FROM race_history"
            ).fetchone()
            total_q = int(p_row["total_questions"] or 0)
            total_c = int(p_row["total_correct"] or 0)
            return {
                "totalPlayers": int(p_row["total_players"] or 0),
                "totalRaces": int(p_row["total_races"] or 0),
                "totalQuestionsAnswered": total_q,
                "totalCorrect": total_c,
                "totalStarsCollected": int(p_row["total_stars"] or 0),
                "overallAccuracy": round((total_c / total_q) * 100.0, 1) if total_q > 0 else 0.0,
                "topScore": int(p_row["top_score"] or 0),
                "fastestRaceTime": p_row["fastest_race"],
                "topSpeedOverall": round(float(h_row["top_speed"] or 0.0)),
            }

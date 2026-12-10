import csv
import io
import json
import os
import queue
import socket
import threading
import time
from pathlib import Path
from typing import List

from flask import Flask, Response, jsonify, request, send_from_directory
from werkzeug.middleware.proxy_fix import ProxyFix

from db import Database

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
ASSETS_DIR = BASE_DIR / "assets"
DEFAULT_DB_PATH = Path(os.environ.get("APEX_DB_PATH", str(BASE_DIR / "apex_overdrive.db")))


def get_lan_ip() -> str:
    """Best-effort detection of the host machine's LAN IP for multi-device school play."""
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.settimeout(0.5)
        sock.connect(("8.8.8.8", 80))
        ip = sock.getsockname()[0]
        sock.close()
        return ip
    except OSError:
        return "127.0.0.1"


class LeaderboardBroadcaster:
    """Thread-safe SSE broadcaster for live cross-device leaderboard updates."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._subscribers: List[queue.Queue] = []

    def subscribe(self) -> queue.Queue:
        q: queue.Queue = queue.Queue(maxsize=32)
        with self._lock:
            self._subscribers.append(q)
        return q

    def unsubscribe(self, q: queue.Queue) -> None:
        with self._lock:
            if q in self._subscribers:
                self._subscribers.remove(q)

    def publish(self, event_type: str, data: dict) -> None:
        payload = f"event: {event_type}\ndata: {json.dumps(data)}\n\n"
        with self._lock:
            dead: List[queue.Queue] = []
            for q in self._subscribers:
                try:
                    q.put_nowait(payload)
                except queue.Full:
                    dead.append(q)
            for q in dead:
                self._subscribers.remove(q)


def create_app(db_path: str | Path = DEFAULT_DB_PATH) -> Flask:
    app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="/static")
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)
    db = Database(db_path)
    broadcaster = LeaderboardBroadcaster()
    app.config["APEX_DB"] = db
    app.config["BROADCASTER"] = broadcaster
    app.config["ADMIN_PIN"] = os.environ.get("APEX_ADMIN_PIN", "2026")

    @app.after_request
    def add_headers(response: Response) -> Response:
        # Allow multi-device access on school LANs and avoid stale JS/CSS during event updates
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Admin-Pin"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS"
        if request.path.startswith("/static/") or request.path in ("/", "/display", "/website", "/showcase"):
            response.headers["Cache-Control"] = "no-cache"
        return response

    @app.route("/favicon.ico")
    def favicon() -> Response:
        return Response(status=204)

    @app.route("/")
    def index() -> Response:
        return send_from_directory(str(STATIC_DIR), "index.html")

    @app.route("/display")
    @app.route("/website")
    @app.route("/showcase")
    def display_page() -> Response:
        return send_from_directory(str(STATIC_DIR), "display.html")

    @app.route("/assets/<path:filename>")
    def serve_assets(filename: str) -> Response:
        return send_from_directory(str(ASSETS_DIR), filename)

    @app.route("/api/cars/available", methods=["GET"])
    def available_car_glbs() -> Response:
        found = {}
        for cid in ("chiron", "revuelto", "senna"):
            glb_models = STATIC_DIR / "models" / "cars" / f"{cid}.glb"
            glb_assets = ASSETS_DIR / "cars" / f"{cid}.glb"
            if glb_models.is_file():
                found[cid] = f"/static/models/cars/{cid}.glb"
            elif glb_assets.is_file():
                found[cid] = f"/assets/cars/{cid}.glb"
            else:
                found[cid] = None
        return jsonify({"models": found})

    @app.route("/api/stats", methods=["GET"])
    def event_stats() -> Response:
        lan_ip = get_lan_ip()
        port = int(os.environ.get("PORT", "5000"))
        return jsonify(
            {
                "stats": db.get_event_stats(),
                "lanUrl": f"http://{lan_ip}:{port}",
                "publicUrl": request.url_root.rstrip("/"),
            }
        )

    @app.route("/api/health", methods=["GET"])
    def health() -> Response:
        lan_ip = get_lan_ip()
        port = int(os.environ.get("PORT", "5000"))
        return jsonify(
            {
                "status": "ok",
                "mode": "shared-server",
                "lanIp": lan_ip,
                "lanUrl": f"http://{lan_ip}:{port}",
                "publicUrl": request.url_root.rstrip("/"),
                "totalRankedPlayers": db.get_total_ranked_players(),
            }
        )

    @app.route("/api/players/register", methods=["POST"])
    def register_player() -> tuple[Response, int]:
        data = request.get_json(silent=True) or {}
        username = data.get("username", "")
        try:
            result = db.register_or_load_player(str(username))
            return jsonify(result), 200
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    @app.route("/api/organizer/verify", methods=["POST"])
    def verify_organizer_pin() -> tuple[Response, int]:
        data = request.get_json(silent=True) or {}
        pin = str(data.get("pin", "")).strip()
        if pin != app.config["ADMIN_PIN"]:
            return jsonify({"authorized": False, "error": "Invalid Organizer PIN."}), 403
        return jsonify({"authorized": True}), 200

    @app.route("/api/players/<path:username>", methods=["GET", "DELETE"])
    def get_or_delete_player(username: str) -> tuple[Response, int]:
        if request.method == "DELETE":
            pin = request.headers.get("X-Admin-Pin", "").strip()
            if pin != app.config["ADMIN_PIN"]:
                return jsonify({"error": "Valid Organizer PIN required."}), 403
            result = db.remove_player(username)
            if not result:
                return jsonify({"error": "Player not found."}), 404
            broadcaster.publish(
                "leaderboard",
                {
                    "entries": result["leaderboard"],
                    "totalRankedPlayers": result["totalRankedPlayers"],
                    "eventStats": result["eventStats"],
                    "lastRemoved": result["username"],
                },
            )
            return jsonify(result), 200

        player = db.get_player(username)
        if not player:
            return jsonify({"error": "Player not found."}), 404
        return jsonify({"player": player}), 200

    @app.route("/api/players/<path:username>/preferences", methods=["PATCH"])
    def update_preferences(username: str) -> tuple[Response, int]:
        data = request.get_json(silent=True) or {}
        updated = db.update_preferences(
            username,
            difficulty_level=data.get("difficultyLevel"),
            selected_car=data.get("selectedCar"),
            selected_paint=data.get("selectedPaint"),
            selected_underglow=data.get("selectedUnderglow"),
            selected_track=data.get("selectedTrack"),
        )
        if not updated:
            return jsonify({"error": "Player not found."}), 404
        return jsonify({"player": updated}), 200

    @app.route("/api/leaderboard", methods=["GET"])
    def leaderboard() -> Response:
        return jsonify(
            {
                "entries": db.get_leaderboard(15),
                "totalRankedPlayers": db.get_total_ranked_players(),
                "eventStats": db.get_event_stats(),
                "updatedAt": time.time(),
            }
        )

    @app.route("/api/leaderboard/stream", methods=["GET"])
    def leaderboard_stream() -> Response:
        q = broadcaster.subscribe()

        def event_stream():
            try:
                initial = {
                    "entries": db.get_leaderboard(15),
                    "totalRankedPlayers": db.get_total_ranked_players(),
                    "eventStats": db.get_event_stats(),
                }
                yield f"event: leaderboard\ndata: {json.dumps(initial)}\n\n"
                while True:
                    try:
                        msg = q.get(timeout=20)
                        yield msg
                    except queue.Empty:
                        yield ": keepalive\n\n"
            finally:
                broadcaster.unsubscribe(q)

        return Response(
            event_stream(),
            mimetype="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
                "Connection": "keep-alive",
            },
        )

    @app.route("/api/ghosts/<track_id>", methods=["GET"])
    def get_track_ghost(track_id: str) -> Response:
        return jsonify({"ghost": db.get_ghost(track_id)})

    @app.route("/api/export.csv", methods=["GET"])
    def export_results_csv() -> Response:
        pin = (request.headers.get("X-Admin-Pin") or request.args.get("pin") or "").strip()
        if pin != app.config["ADMIN_PIN"]:
            return jsonify({"error": "Valid Organizer PIN required."}), 403

        rows = db.get_export_rows()
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "Rank",
            "Username",
            "Qualifying Score",
            "Math Points",
            "Racing Points",
            "Star Points",
            "Best Time",
            "Best Lap",
            "Math Accuracy %",
            "Peak Speed Trap km/h",
            "Difficulty",
            "Races Played",
            "Last Played",
        ])
        for r in rows:
            q_time = r.get("qualifyingTime") or r.get("bestRaceTime")
            b_lap = r.get("bestLapTime")
            writer.writerow([
                r.get("rank", ""),
                r.get("username", ""),
                r.get("totalEventPoints", 0),
                r.get("qualifyingMathPoints", 0),
                r.get("qualifyingRacingPoints", 0),
                r.get("qualifyingStarPoints", 0),
                f"{q_time:.2f}" if q_time is not None else "",
                f"{b_lap:.2f}" if b_lap is not None else "",
                f"{r.get('mathAccuracy', 0):.1f}",
                r.get("peakSpeedTrap", 0),
                f"Class {r.get('difficultyLevel', 1) + 4}",
                r.get("racesPlayed", 0),
                r.get("lastPlayedDate") or "",
            ])
        return Response(
            buf.getvalue(),
            mimetype="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="apex_overdrive_results.csv"'},
        )

    @app.route("/api/races", methods=["POST"])
    def submit_race() -> tuple[Response, int]:
        data = request.get_json(silent=True) or {}
        try:
            result = db.submit_race(data)
        except (ValueError, TypeError) as exc:
            return jsonify({"error": str(exc)}), 400

        ticker_msgs = []
        uname = result["player"]["username"]
        if result["isNewLeader"]:
            ticker_msgs.append(f"🏆 NEW #1 LEADER: {uname} ({result['player']['totalEventPoints']} PTS)")
        if result.get("speedTrapKmh", 0) >= 280:
            ticker_msgs.append(f"⚡ {uname} CLOCKED {result['speedTrapKmh']} KM/H AT SPEED TRAP!")
        corr = int(data.get("correctAnswers", 0))
        inc = int(data.get("incorrectAnswers", 0))
        if corr >= 3 and inc == 0:
            ticker_msgs.append(f"★ {uname} ACHIEVED 100% MATH ACCURACY!")
        if result.get("newTrackGhost"):
            tname = "DRIFT COAST" if data.get("trackId", "circuit") == "circuit" else "NEO-TOKYO"
            ticker_msgs.append(f"👻 NEW TRACK GHOST SET ON {tname} BY {uname}!")

        broadcaster.publish(
            "leaderboard",
            {
                "entries": result["leaderboard"],
                "totalRankedPlayers": result["totalRankedPlayers"],
                "eventStats": result["eventStats"],
                "tickerEvents": ticker_msgs,
                "lastRace": {
                    "username": uname,
                    "newRank": result["newRank"],
                    "isNewLeader": result["isNewLeader"],
                    "rankImproved": result["rankImproved"],
                    "speedTrapKmh": result.get("speedTrapKmh", 0),
                },
            },
        )
        return jsonify(result), 200

    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    lan_ip = get_lan_ip()
    print("=" * 64)
    print("  APEX OVERDRIVE — Shared Event Server")
    print(f"  Play Game (Local) : http://127.0.0.1:{port}/")
    print(f"  Event Display Web : http://127.0.0.1:{port}/display")
    print(f"  School LAN Game   : http://{lan_ip}:{port}/")
    print(f"  School LAN Display: http://{lan_ip}:{port}/display")
    print("  Open the School LAN URL on all participating computers/tablets.")
    print("=" * 64)
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)

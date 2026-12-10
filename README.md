# APEX OVERDRIVE — Real-World Hypercar 3D Math Racing Championship

A complete, browser-based 3D hypercar racing game built for a **School Mathematics Day** event, featuring real-world hypercar classes (**Bugatti Chiron Super Sport**, **Lamborghini Revuelto**, **McLaren Senna GTR**), PBR sunset & midnight expressway tracks, selective `UnrealBloomPass` lighting, 7-speed dual-clutch physics, Sector Math Checkpoints (Class 5–8), a Live Event Display website, and a shared multi-device Top-15 Leaderboard.

## How to Open & Display

1. **One-Click Launch (Recommended)**:
   - Double-click **`START_APEX_OVERDRIVE.bat`** inside `C:\Users\Behera\.gemini\antigravity\scratch\apex-overdrive`.
   - It automatically starts the shared event server (`python app.py`) and opens both:
     - **Racing Game**: `http://127.0.0.1:5000/`
     - **Live Event Display & Showcase Website** (projector/smartboard mode): `http://127.0.0.1:5000/display`
2. **Browser Launcher Portal**:
   - Double-click **`APEX_OVERDRIVE_PORTAL.html`** to check server status and jump to either the Racing Game or Event Display Website.
3. **Manual Terminal Launch**:
   ```powershell
   cd C:\Users\Behera\.gemini\antigravity\scratch\apex-overdrive
   python app.py
   ```
4. **School Multi-Device Play**:
   - On other school computers or tablets on the same Wi-Fi/LAN, open the **School LAN** URL printed by `app.py` (for example `http://192.168.x.x:5000/` or `http://192.168.x.x:5000/display`).

## Optional Custom 3D `.glb` Models

The game automatically uses high-detail sculpted procedural models out of the box. If you wish to drop in external `.glb` models (Draco-compressed or standard), place them in `assets/cars/`:
- `assets/cars/chiron.glb`
- `assets/cars/revuelto.glb`
- `assets/cars/senna.glb`

The loader automatically detects them via `/api/cars/available`, normalizes scale & ground height, binds wheel meshes, and applies custom showroom paint finishes.

## Controls

- **W / Up Arrow**: Accelerate
- **S / Down Arrow**: Brake / Reverse
- **A / D or Left / Right Arrow**: Steer
- **Space**: Handbrake (controlled drift)
- **Shift / N**: Activate Nitro Boost
- **C**: Cycle 4 Cameras (Dynamic Chase, Close Action, Hood/Bonnet, Cockpit)
- **R**: Reset Car to Track
- **ESC**: Pause / Settings (`LOW`, `MEDIUM`, `HIGH`, `ULTRA` graphics presets)
- **Touchscreen**: On-screen Left, Right, Gas, Brake, Camera, and Nitro buttons (auto-detected or toggled in Settings).

## Running Automated Tests

```powershell
python -m unittest discover -s tests -v
```

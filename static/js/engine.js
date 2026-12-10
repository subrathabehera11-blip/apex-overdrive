/**
 * APEX OVERDRIVE — AAA Nightlife Three.js Engine, Midnight Showroom & Rolling Specular Lights
 * Features AgX/ACESFilmic tone mapping, Nightlife HDRI reflections, Selective UnrealBloomPass,
 * 4-light rolling streetlamp specular pool, 4 graphics presets, and 4 dynamic cameras.
 */
(function (global) {
  "use strict";

  const CAMERA_MODES = [
    { id: "chase", label: "DYNAMIC CHASE CAM" },
    { id: "close", label: "CLOSE ACTION CAM" },
    { id: "hood", label: "HOOD / BONNET CAM" },
    { id: "cockpit", label: "COCKPIT CAM" },
  ];

  class ApexEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.THREE = global.THREE;
      this.quality = "high";
      this.mode = "menu";

      this.renderer = new this.THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
      });
      this.renderer.outputEncoding = this.THREE.sRGBEncoding;
      this.renderer.toneMapping =
        this.THREE.AgXToneMapping !== undefined
          ? this.THREE.AgXToneMapping
          : this.THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;

      // Graceful WebGL context recovery handler
      this.contextLost = false;
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
      });
      this.canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this.resize();
      });

      this.scene = new this.THREE.Scene();
      this.camera = new this.THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.2,
        1650
      );

      // Build Nightlife Showroom HDRI now; build track HDRIs lazily on demand to keep boot instant
      this.studioEnv = this._buildStudioEnvMap();
      this.sunsetEnv = null;
      this.nightEnv = null;
      this.activeEnvMap = this.studioEnv;
      this.scene.environment = this.studioEnv;

      this.composer = null;
      this.bloomPass = null;
      this.useBloom = false;
      this._initPostProcessing();

      // Calibrated Midnight Nightlife Lighting Rig (deep contrast, never milky!)
      this.hemiLight = new this.THREE.HemisphereLight(0x4a5e99, 0x05070e, 0.36);
      this.scene.add(this.hemiLight);

      this.dirLight = new this.THREE.DirectionalLight(0xa5c0f5, 0.58);
      this.dirLight.position.set(45, 70, 35);
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
      this.dirLight.shadow.camera.near = 5;
      this.dirLight.shadow.camera.far = 220;
      const d = 55;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.scene.add(this.dirLight);
      this.scene.add(this.dirLight.target);

      // Subtle showroom rim lights (added inside showroomGroup so race shaders never compile dead lights!)
      this.neonCyanLight = new this.THREE.PointLight(0x38bdf8, 1.35, 36);
      this.neonAmberLight = new this.THREE.PointLight(0xffaa44, 1.25, 36);

      // Rolling 3-PointLight Real-Time Specular Streetlamp Pool (snaps to nearest streetlights!)
      this.rollingStreetLights = [];
      for (let i = 0; i < 3; i++) {
        const pl = new this.THREE.PointLight(0xffaa44, 0, 36, 1.85);
        this.scene.add(pl);
        this.rollingStreetLights.push(pl);
      }

      this.showroomGroup = new this.THREE.Group();
      this.raceGroup = new this.THREE.Group();
      this.scene.add(this.showroomGroup);
      this.scene.add(this.raceGroup);

      this.showroomCar = null;
      this.showroomYaw = 0.65;
      this.showroomPitch = 0.2;
      this.showroomDist = 7.2;
      this.garageAutoOrbit = true;
      this.isDragging = false;
      this.dragLastX = 0;
      this.dragLastY = 0;

      this.trackObj = null;
      this.carMeshes = new Map();
      this.cameraModeIndex = 0;
      this.camPos = new this.THREE.Vector3(0, 5, 12);
      this.camLook = new this.THREE.Vector3(0, 1, 0);
      this.overtakeBoostCam = 0;
      this.wallShake = 0;
      this.particles = [];
      this.particleGroup = new this.THREE.Group();
      this.raceGroup.add(this.particleGroup);

      this._initShowroomStage();
      this._bindInteractions();
      this.setQuality("high");
    }

    _initPostProcessing() {
      const THREE = this.THREE;
      if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass) return;
      this.composer = new THREE.EffectComposer(this.renderer);
      const renderPass = new THREE.RenderPass(this.scene, this.camera);
      // Calibrated high-threshold selective bloom so lamps, brake lights & stars have delicate halos
      this.bloomPass = new THREE.UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.32,
        0.36,
        0.90
      );
      this.composer.addPass(renderPass);
      this.composer.addPass(this.bloomPass);
    }

    _buildStudioEnvMap() {
      const THREE = this.THREE;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x040710);

      // Sharp high-contrast overhead softbox strips (creates crisp horizon-style paint reflections!)
      const softboxMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      [-4.2, 0, 4.2].forEach((x) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 16), softboxMat);
        panel.position.set(x, 12, 0);
        envScene.add(panel);
      });
      const stripCyan = new THREE.Mesh(
        new THREE.BoxGeometry(24, 0.9, 1.2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      stripCyan.position.set(0, 5.5, -16);
      const stripWarm = new THREE.Mesh(
        new THREE.BoxGeometry(24, 0.9, 1.2),
        new THREE.MeshBasicMaterial({ color: 0xffaa44 })
      );
      stripWarm.position.set(0, 5.5, 16);
      const darkFloor = new THREE.Mesh(
        new THREE.BoxGeometry(34, 0.4, 34),
        new THREE.MeshBasicMaterial({ color: 0x090d16 })
      );
      darkFloor.position.set(0, -4, 0);
      envScene.add(stripCyan, stripWarm, darkFloor);

      const target = pmrem.fromScene(envScene, 0.025);
      pmrem.dispose();
      return target.texture;
    }

    _buildTrackEnvMap(isExpressway) {
      const THREE = this.THREE;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x02040c);

      if (isExpressway) {
        // Electric city nightlife reflection bands (cool white overhead + cyan & magenta skyline)
        const overhead = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 24), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
        overhead.position.set(0, 14, 0);
        const neonA = new THREE.Mesh(new THREE.BoxGeometry(26, 1.4, 1.8), new THREE.MeshBasicMaterial({ color: 0x00f0ff }));
        neonA.position.set(0, 5, -16);
        const neonB = new THREE.Mesh(new THREE.BoxGeometry(26, 1.4, 1.8), new THREE.MeshBasicMaterial({ color: 0xff2a85 }));
        neonB.position.set(0, 5, 16);
        const cityAmber = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 26), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        cityAmber.position.set(16, 4.5, 0);
        envScene.add(overhead, neonA, neonB, cityAmber);
      } else {
        // Drift Coast Blue-Hour Twilight: warm peach-amber horizon cloud glow + cool slate-violet clouds + cyan bay reflections
        const zenithClouds = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 24), new THREE.MeshBasicMaterial({ color: 0x3b4978 }));
        zenithClouds.position.set(0, 14, 0);
        const sunsetHorizon = new THREE.Mesh(new THREE.BoxGeometry(28, 3.0, 2.0), new THREE.MeshBasicMaterial({ color: 0xd97757 }));
        sunsetHorizon.position.set(0, 4.2, -16);
        const warmAmber = new THREE.Mesh(new THREE.BoxGeometry(28, 2.0, 2.0), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        warmAmber.position.set(0, 4.5, 16);
        const cyanHarbor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 28), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        cyanHarbor.position.set(-16, 4.2, 0);
        envScene.add(zenithClouds, sunsetHorizon, warmAmber, cyanHarbor);
      }

      const target = pmrem.fromScene(envScene, 0.028);
      pmrem.dispose();
      return target.texture;
    }

    _initShowroomStage() {
      const THREE = this.THREE;
      this.showroomGroup.clear();
      if (this.neonCyanLight && this.neonAmberLight) {
        this.showroomGroup.add(this.neonCyanLight, this.neonAmberLight);
      }

      // Sleek dark obsidian turntable pedestal
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.7, 0.36, 48),
        new THREE.MeshStandardMaterial({
          color: 0x0a0d16,
          metalness: 0.78,
          roughness: 0.16,
          envMap: this.studioEnv,
        })
      );
      base.position.y = -0.18;
      base.receiveShadow = true;
      this.showroomGroup.add(base);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.22, 0.045, 12, 64).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false })
      );
      ring.position.y = 0.01;
      this.showroomGroup.add(ring);

      // Dark wet-look underground garage concrete floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2),
        new THREE.MeshPhysicalMaterial({
          color: 0x05070e,
          roughness: 0.14,
          metalness: 0.42,
          clearcoat: 0.82,
          clearcoatRoughness: 0.10,
          envMap: this.studioEnv,
          envMapIntensity: 1.15,
        })
      );
      floor.position.y = -0.36;
      floor.receiveShadow = true;
      this.showroomGroup.add(floor);

      // Narrow crisp linear overhead ceiling light strips (for vivid reflections on dark clearcoat!)
      const stripMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, toneMapped: false });
      [-2.6, 0, 2.6].forEach((sx) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.10, 11.0), stripMat);
        panel.position.set(sx, 5.4, 0);
        this.showroomGroup.add(panel);
      });

      const grid = new THREE.GridHelper(110, 44, 0x1e293b, 0x0b1020);
      grid.position.y = -0.35;
      this.showroomGroup.add(grid);
    }

    _bindInteractions() {
      const onDown = (x, y) => {
        if (this.mode !== "garage") return;
        this.isDragging = true;
        this.dragLastX = x;
        this.dragLastY = y;
      };
      const onMove = (x, y) => {
        if (!this.isDragging || this.mode !== "garage") return;
        const dx = x - this.dragLastX;
        const dy = y - this.dragLastY;
        this.dragLastX = x;
        this.dragLastY = y;
        this.showroomYaw -= dx * 0.008;
        this.showroomPitch = Math.max(0.08, Math.min(0.75, this.showroomPitch + dy * 0.005));
      };
      const onUp = () => {
        this.isDragging = false;
      };

      this.canvas.addEventListener("mousedown", (e) => onDown(e.clientX, e.clientY));
      window.addEventListener("mousemove", (e) => onMove(e.clientX, e.clientY));
      window.addEventListener("mouseup", onUp);

      this.canvas.addEventListener(
        "touchstart",
        (e) => {
          if (this.mode === "garage" && e.touches.length === 1) {
            onDown(e.touches[0].clientX, e.touches[0].clientY);
          }
        },
        { passive: true }
      );
      window.addEventListener(
        "touchmove",
        (e) => {
          if (this.mode === "garage" && e.touches.length === 1) {
            onMove(e.touches[0].clientX, e.touches[0].clientY);
          }
        },
        { passive: true }
      );
      window.addEventListener("touchend", onUp);

      this.canvas.addEventListener(
        "wheel",
        (e) => {
          if (this.mode !== "garage") return;
          this.showroomDist = Math.max(4.8, Math.min(11.0, this.showroomDist + e.deltaY * 0.004));
        },
        { passive: true }
      );
    }

    setQuality(quality) {
      this.quality = quality || "high";
      const dpr = window.devicePixelRatio || 1;

      if (this.quality === "low") {
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        this.useBloom = false;
        this.camera.far = 750;
      } else if (this.quality === "medium") {
        this.renderer.setPixelRatio(Math.min(dpr, 1.25));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = this.THREE.BasicShadowMap;
        this.useBloom = false;
        this.camera.far = 1650;
      } else if (this.quality === "high") {
        this.renderer.setPixelRatio(Math.min(dpr, 1.5));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = this.THREE.PCFSoftShadowMap;
        this.useBloom = !!this.composer;
        this.camera.far = 1650;
      } else {
        this.renderer.setPixelRatio(Math.min(dpr, 2.0));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = this.THREE.PCFSoftShadowMap;
        this.useBloom = !!this.composer;
        this.camera.far = 1650;
      }
      const allowSpot = this.quality === "high" || this.quality === "ultra";
      const pMesh = this.carMeshes ? this.carMeshes.get("player") : null;
      if (pMesh) pMesh.setHeadlights(true, allowSpot);
      this.resize();
    }

    resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setSize(w, h);
      }
    }

    setShowroomCar(carId, paintHex, underglowHex = null) {
      if (this.showroomCar) {
        this.showroomGroup.remove(this.showroomCar.root);
      }
      this.showroomCar = global.ApexCars.buildHypercarMesh(
        this.THREE,
        carId,
        paintHex,
        this.studioEnv,
        underglowHex
      );
      this.showroomCar.setHeadlights(false, false);
      this.showroomCar.root.position.set(0, 0, 0);
      this.showroomGroup.add(this.showroomCar.root);
    }

    updateShowroomPaint(paintHex) {
      if (this.showroomCar) {
        this.showroomCar.setPaintColor(paintHex);
      }
    }

    updateShowroomUnderglow(underglowHex) {
      if (this.showroomCar) {
        this.showroomCar.setUnderglowColor(underglowHex);
      }
    }

    toggleGarageAutoOrbit() {
      this.garageAutoOrbit = !this.garageAutoOrbit;
      return this.garageAutoOrbit;
    }

    enterMenuMode(carId, paintHex, underglowHex = null) {
      this.mode = "menu";
      this.activeEnvMap = this.studioEnv;
      this.scene.environment = this.studioEnv;
      this.showroomGroup.visible = true;
      this.raceGroup.visible = false;
      this.rollingStreetLights.forEach((pl) => (pl.intensity = 0));

      this.renderer.toneMappingExposure = 1.08;
      this.scene.background = new this.THREE.Color(0x040710);
      this.scene.fog = new this.THREE.FogExp2(0x040710, 0.022);
      this.hemiLight.color.setHex(0x64748b);
      this.hemiLight.groundColor.setHex(0x05070e);
      this.hemiLight.intensity = 0.55;
      this.dirLight.color.setHex(0xf8fafc);
      this.dirLight.intensity = 1.25;
      this.neonCyanLight.position.set(-5.5, 4.2, 5.5);
      this.neonCyanLight.intensity = 1.3;
      this.neonAmberLight.position.set(5.5, 4.2, -5.5);
      this.neonAmberLight.intensity = 1.15;
      this.dirLight.position.set(10, 16, 8);
      this.dirLight.target.position.set(0, 0, 0);
      this.setShowroomCar(carId, paintHex, underglowHex);
    }

    enterGarageMode(carId, paintHex, underglowHex = null) {
      this.mode = "garage";
      this.activeEnvMap = this.studioEnv;
      this.scene.environment = this.studioEnv;
      this.showroomGroup.visible = true;
      this.raceGroup.visible = false;
      this.rollingStreetLights.forEach((pl) => (pl.intensity = 0));

      this.renderer.toneMappingExposure = 1.10;
      this.scene.background = new this.THREE.Color(0x040710);
      this.scene.fog = new this.THREE.FogExp2(0x040710, 0.018);
      this.hemiLight.color.setHex(0x64748b);
      this.hemiLight.groundColor.setHex(0x05070e);
      this.hemiLight.intensity = 0.55;
      this.dirLight.color.setHex(0xf8fafc);
      this.dirLight.intensity = 1.3;
      this.neonCyanLight.position.set(-5.5, 4.2, 5.5);
      this.neonCyanLight.intensity = 1.25;
      this.neonAmberLight.position.set(5.5, 4.2, -5.5);
      this.neonAmberLight.intensity = 1.15;
      this.showroomDist = 6.9;
      this.showroomPitch = 0.2;
      this.setShowroomCar(carId, paintHex, underglowHex);
    }

    zoomGarage(delta) {
      this.showroomDist = Math.max(4.8, Math.min(11.0, this.showroomDist + delta));
    }

    rotateGarage(deltaYaw) {
      this.showroomYaw += deltaYaw;
    }

    _disposeGroupResources(group) {
      const disposedMats = new Set();
      const disposedTex = new Set();
      group.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (!m || disposedMats.has(m)) return;
            disposedMats.add(m);
            ["map", "roughnessMap", "bumpMap", "normalMap", "emissiveMap"].forEach((prop) => {
              if (m[prop] && !disposedTex.has(m[prop])) {
                disposedTex.add(m[prop]);
                m[prop].dispose();
              }
            });
            m.dispose();
          });
        }
      });
    }

    _getTrackEnvMap(isExpressway) {
      if (isExpressway) {
        if (!this.nightEnv) this.nightEnv = this._buildTrackEnvMap(true);
        return this.nightEnv;
      }
      if (!this.sunsetEnv) this.sunsetEnv = this._buildTrackEnvMap(false);
      return this.sunsetEnv;
    }

    buildTrackForRace(trackId) {
      const def = global.ApexTracks.TRACK_DEFS[trackId] || global.ApexTracks.TRACK_DEFS.circuit;
      this.activeEnvMap = this._getTrackEnvMap(def.id === "cyberpunk");
      return global.ApexTracks.buildTrack(this.THREE, trackId, this.quality, this.activeEnvMap);
    }

    _initZeroAllocPools() {
      const THREE = this.THREE;
      this._poolDummy = new THREE.Object3D();
      this._tmpColor = new THREE.Color();

      // 1. Pooled Sparks & Star-Bursts (ZERO per-frame mesh/material allocation!)
      const MAX_PARTS = 160;
      const pMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      });
      this._partPoolMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.52, 0), pMat, MAX_PARTS);
      this._partPoolMesh.frustumCulled = false;
      this._partSlots = new Array(MAX_PARTS).fill(null).map(() => ({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 0.2 }));
      this._partHead = 0;

      // 2. Pooled Wet Tire Water Spray Plumes (radial translucent spray mist texture)
      const MAX_SPRAY = 220;
      const spCanvas = document.createElement("canvas");
      spCanvas.width = 64;
      spCanvas.height = 64;
      const spCtx = spCanvas.getContext("2d");
      const sg = spCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      sg.addColorStop(0, "rgba(235, 245, 255, 0.55)");
      sg.addColorStop(0.45, "rgba(203, 213, 225, 0.22)");
      sg.addColorStop(1, "rgba(203, 213, 225, 0)");
      spCtx.fillStyle = sg;
      spCtx.fillRect(0, 0, 64, 64);
      const sprayTex = new THREE.CanvasTexture(spCanvas);
      const spMat = new THREE.MeshBasicMaterial({
        map: sprayTex,
        color: 0xdce6f5,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      this._sprayPoolMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), spMat, MAX_SPRAY);
      this._sprayPoolMesh.frustumCulled = false;
      this._spraySlots = new Array(MAX_SPRAY).fill(null).map(() => ({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 0.55 }));
      this._sprayHead = 0;

      // 3. Persistent 240-Segment Tire Skid Marks Ring Pool (y=0.025, polygonOffset, depthWrite: false)
      const MAX_SKIDS = 240;
      const skMat = new THREE.MeshBasicMaterial({
        color: 0x05070b,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this._skidPoolMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32, 0.95).rotateX(-Math.PI / 2), skMat, MAX_SKIDS);
      this._skidPoolMesh.frustumCulled = false;
      this._skidHead = 0;

      // 4. Subtle High-Speed Crimson Taillight Motion Ribbons Pool (active only >= 230 km/h or Nitro)
      const MAX_TRAILS = 160;
      const trMat = new THREE.MeshBasicMaterial({
        color: 0xff2248,
        transparent: true,
        opacity: 0.17,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      this._trailPoolMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.048, 1.85), trMat, MAX_TRAILS);
      this._trailPoolMesh.frustumCulled = false;
      this._trailSlots = new Array(MAX_TRAILS).fill(null).map(() => ({ active: false, x: 0, y: -999, z: 0, yaw: 0, life: 0, maxLife: 0.16 }));
      this._trailHead = 0;

      this.raceGroup.add(this._partPoolMesh, this._sprayPoolMesh, this._skidPoolMesh, this._trailPoolMesh);
      this.clearPooledEffects();
    }

    clearPooledEffects() {
      if (!this._poolDummy) return;
      this._poolDummy.position.set(0, -999, 0);
      this._poolDummy.scale.set(0.0001, 0.0001, 0.0001);
      this._poolDummy.rotation.set(0, 0, 0);
      this._poolDummy.updateMatrix();

      if (this._partSlots) {
        for (let i = 0; i < this._partSlots.length; i++) {
          this._partSlots[i].active = false;
          this._partPoolMesh.setMatrixAt(i, this._poolDummy.matrix);
        }
        this._partPoolMesh.instanceMatrix.needsUpdate = true;
      }
      if (this._spraySlots) {
        for (let i = 0; i < this._spraySlots.length; i++) {
          this._spraySlots[i].active = false;
          this._sprayPoolMesh.setMatrixAt(i, this._poolDummy.matrix);
        }
        this._sprayPoolMesh.instanceMatrix.needsUpdate = true;
      }
      if (this._skidPoolMesh) {
        for (let i = 0; i < 240; i++) {
          this._skidPoolMesh.setMatrixAt(i, this._poolDummy.matrix);
        }
        this._skidPoolMesh.instanceMatrix.needsUpdate = true;
      }
      if (this._trailSlots) {
        for (let i = 0; i < this._trailSlots.length; i++) {
          this._trailSlots[i].active = false;
          this._trailPoolMesh.setMatrixAt(i, this._poolDummy.matrix);
        }
        this._trailPoolMesh.instanceMatrix.needsUpdate = true;
      }
      this.skidTimer = 0;
    }

    setupRaceScene(trackId, racers, prebuiltTrack = null, ghostRecord = null) {
      this.mode = "race";
      this.showroomGroup.visible = false;
      this.raceGroup.visible = true;

      while (this.raceGroup.children.length > 0) {
        const obj = this.raceGroup.children[0];
        this.raceGroup.remove(obj);
        if (
          obj !== this._partPoolMesh &&
          obj !== this._sprayPoolMesh &&
          obj !== this._skidPoolMesh &&
          obj !== this._trailPoolMesh
        ) {
          this._disposeGroupResources(obj);
        }
      }
      this.carMeshes.clear();
      this.ghostMesh = null;
      this.ghostData = ghostRecord || null;
      this._initZeroAllocPoolsIfNeeded();
      this.raceGroup.add(this._partPoolMesh, this._sprayPoolMesh, this._skidPoolMesh, this._trailPoolMesh);
      this.clearPooledEffects();

      this.trackObj = prebuiltTrack || this.buildTrackForRace(trackId);
      this.raceGroup.add(this.trackObj.group);

      const def = this.trackObj.def;
      const isExpressway = def.id === "cyberpunk";
      this.scene.environment = this.activeEnvMap;
      this.scene.background = new this.THREE.Color(def.skyColor);
      this.scene.fog = new this.THREE.FogExp2(def.fogColor, this.quality === "low" ? 0.0025 : 0.0021);

      // Authentic Twilight / Midnight Nightlife Balance
      this.renderer.toneMappingExposure = 1.05;
      this.hemiLight.color.setHex(isExpressway ? 0x384d85 : 0x5c6d9c);
      this.hemiLight.groundColor.setHex(0x04060d);
      this.hemiLight.intensity = isExpressway ? 0.34 : 0.42;
      this.dirLight.color.setHex(isExpressway ? 0x9cb8ff : 0xcddaf5);
      this.dirLight.intensity = isExpressway ? 0.56 : 0.64;
      this.neonCyanLight.intensity = 0.0;
      this.neonAmberLight.intensity = 0.0;

      for (const r of racers) {
        const mesh = global.ApexCars.buildHypercarMesh(
          this.THREE,
          r.carSpec.id,
          r.isPlayer ? r.paintHex : r.aiConfig.paint,
          this.activeEnvMap,
          r.isPlayer ? r.underglowHex : (r.aiConfig.underglow || r.aiConfig.paint)
        );
        mesh.setHeadlights(true, r.isPlayer && (this.quality === "high" || this.quality === "ultra"));
        if (!r.isPlayer) {
          mesh.attachRivalLabel(r.name, r.aiConfig.underglow || "#00f0ff");
        }
        mesh.root.position.set(r.x, r.y, r.z);
        mesh.root.rotation.y = r.yaw;
        this.raceGroup.add(mesh.root);
        this.carMeshes.set(r.id, mesh);
      }

      // Build Optional Holographic #1 Track Ghost Hypercar
      if (this.ghostData && Array.isArray(this.ghostData.samples) && this.ghostData.samples.length >= 2) {
        const gCarId = this.ghostData.carId || "chiron";
        this.ghostMesh = global.ApexCars.buildHypercarMesh(this.THREE, gCarId, "#38bdf8", this.activeEnvMap, "#38bdf8");
        this.ghostMesh.setHeadlights(false, false);
        this.ghostMesh.setGhostOpacity(0.32);
        this.ghostMesh.attachRivalLabel(`GHOST #1 · ${this.ghostData.username}`, "#fde047");
        this.ghostMesh.root.visible = false;
        this.raceGroup.add(this.ghostMesh.root);
      }

      const player = racers.find((r) => r.isPlayer);
      if (player) {
        this.camPos.set(
          player.x + Math.sin(player.yaw) * 10,
          player.y + 4.5,
          player.z + Math.cos(player.yaw) * 10
        );
        this.camLook.set(player.x, player.y + 1, player.z);
      }

      return this.trackObj;
    }

    _initZeroAllocPoolsIfNeeded() {
      if (!this._partPoolMesh) {
        this._initZeroAllocPools();
      }
    }

    _updateRollingStreetLights(player) {
      if (!this.trackObj || !this.trackObj.streetlamps || this.quality === "low") {
        this.rollingStreetLights.forEach((pl) => (pl.intensity = 0));
        return;
      }
      const lamps = this.trackObj.streetlamps;
      if (!lamps.length) return;

      // Pick the 4 nearest streetlights just ahead/around the player's current track progress
      const pu = player.u;
      const scored = [];
      for (let i = 0; i < lamps.length; i++) {
        let du = lamps[i].u - pu;
        if (du < -0.5) du += 1.0;
        else if (du > 0.5) du -= 1.0;
        if (du > -0.025 && du < 0.095) {
          scored.push({ distKey: Math.abs(du - 0.015), lamp: lamps[i] });
        }
      }
      scored.sort((a, b) => a.distKey - b.distKey);

      for (let i = 0; i < this.rollingStreetLights.length; i++) {
        const pl = this.rollingStreetLights[i];
        const maxActive = this.quality === "medium" ? 2 : this.rollingStreetLights.length;
        if (i < scored.length && i < maxActive) {
          const lp = scored[i].lamp;
          pl.position.set(lp.lightPos.x, lp.lightPos.y, lp.lightPos.z);
          pl.color.setHex(lp.colorHex);
          pl.intensity = 1.35;
        } else {
          pl.intensity = 0;
        }
      }
    }

    setCameraModeIndex(idx) {
      this.cameraModeIndex = ((idx % CAMERA_MODES.length) + CAMERA_MODES.length) % CAMERA_MODES.length;
      const inCockpit = CAMERA_MODES[this.cameraModeIndex].id === "cockpit";
      const pMesh = this.carMeshes.get("player");
      if (pMesh) pMesh.setCockpitView(inCockpit);
      return CAMERA_MODES[this.cameraModeIndex];
    }

    cycleCamera() {
      return this.setCameraModeIndex(this.cameraModeIndex + 1);
    }

    getCameraMode() {
      return CAMERA_MODES[this.cameraModeIndex];
    }

    triggerOvertakeCamera() {
      this.overtakeBoostCam = 1.0;
    }

    triggerWallImpact(strength = 0.5) {
      this.wallShake = Math.max(this.wallShake, Math.min(1.0, strength));
    }

    spawnParticle(x, y, z, colorHex, vx, vy, vz, life = 0.45, size = 0.22) {
      if (!this._partPoolMesh) return;
      if (this.quality === "low" && Math.random() > 0.45) return;
      const idx = this._partHead;
      this._partHead = (this._partHead + 1) % this._partSlots.length;
      const slot = this._partSlots[idx];
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.life = life;
      slot.maxLife = life;
      slot.size = size;
      this._tmpColor.set(colorHex);
      this._partPoolMesh.setColorAt(idx, this._tmpColor);
      if (this._partPoolMesh.instanceColor) this._partPoolMesh.instanceColor.needsUpdate = true;
    }

    spawnSpray(x, y, z, vx, vy, vz, life = 0.36, size = 0.65) {
      if (!this._sprayPoolMesh) return;
      const idx = this._sprayHead;
      this._sprayHead = (this._sprayHead + 1) % this._spraySlots.length;
      const slot = this._spraySlots[idx];
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.life = life;
      slot.maxLife = life;
      slot.size = size;
    }

    spawnSkidPair(racer) {
      if (!this._skidPoolMesh) return;
      const backX = Math.sin(racer.yaw) * 1.48;
      const backZ = Math.cos(racer.yaw) * 1.48;
      const rightX = Math.cos(racer.yaw);
      const rightZ = -Math.sin(racer.yaw);
      [-0.86, 0.86].forEach((sideLat) => {
        const idx = this._skidHead;
        this._skidHead = (this._skidHead + 1) % 240;
        this._poolDummy.position.set(
          racer.x + backX + rightX * sideLat,
          racer.y + 0.025,
          racer.z + backZ + rightZ * sideLat
        );
        this._poolDummy.rotation.set(0, racer.yaw, 0);
        this._poolDummy.scale.set(1, 1, 1);
        this._poolDummy.updateMatrix();
        this._skidPoolMesh.setMatrixAt(idx, this._poolDummy.matrix);
      });
      this._skidPoolMesh.instanceMatrix.needsUpdate = true;
    }

    spawnTaillightTrail(racer) {
      if (!this._trailPoolMesh || this.quality === "low") return;
      const backX = Math.sin(racer.yaw) * 2.42;
      const backZ = Math.cos(racer.yaw) * 2.42;
      const rightX = Math.cos(racer.yaw);
      const rightZ = -Math.sin(racer.yaw);
      [-0.72, 0.72].forEach((lat) => {
        const idx = this._trailHead;
        this._trailHead = (this._trailHead + 1) % this._trailSlots.length;
        const slot = this._trailSlots[idx];
        slot.active = true;
        slot.x = racer.x + backX + rightX * lat;
        slot.y = racer.y + 0.62;
        slot.z = racer.z + backZ + rightZ * lat;
        slot.yaw = racer.yaw;
        slot.life = 0.16;
        slot.maxLife = 0.16;
      });
    }

    spawnStarBurst(x, y, z) {
      const count = this.quality === "low" ? 8 : 20;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 7.5 + Math.random() * 9;
        this.spawnParticle(
          x,
          y + 0.85,
          z,
          i % 2 === 0 ? "#ffd84d" : "#00f0ff",
          Math.cos(ang) * spd,
          2.5 + Math.random() * 5.8,
          Math.sin(ang) * spd,
          0.58,
          0.25
        );
      }
    }

    updateParticles(dt) {
      if (!this._poolDummy) return;
      const d = this._poolDummy;

      if (this._partPoolMesh && this._partSlots) {
        let dirtyP = false;
        d.rotation.set(0, 0, 0);
        for (let i = 0; i < this._partSlots.length; i++) {
          const p = this._partSlots[i];
          if (!p.active) continue;
          dirtyP = true;
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            d.position.set(0, -999, 0);
            d.scale.set(0.0001, 0.0001, 0.0001);
          } else {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            d.position.set(p.x, p.y, p.z);
            const sc = p.size * (0.4 + 0.8 * (p.life / p.maxLife));
            d.scale.setScalar(sc);
          }
          d.updateMatrix();
          this._partPoolMesh.setMatrixAt(i, d.matrix);
        }
        if (dirtyP) this._partPoolMesh.instanceMatrix.needsUpdate = true;
      }

      if (this._sprayPoolMesh && this._spraySlots) {
        let dirtyS = false;
        const camQuat = this.camera.quaternion;
        for (let i = 0; i < this._spraySlots.length; i++) {
          const s = this._spraySlots[i];
          if (!s.active) continue;
          dirtyS = true;
          s.life -= dt;
          if (s.life <= 0) {
            s.active = false;
            d.position.set(0, -999, 0);
            d.scale.set(0.0001, 0.0001, 0.0001);
            d.rotation.set(0, 0, 0);
          } else {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.z += s.vz * dt;
            d.position.set(s.x, s.y, s.z);
            d.quaternion.copy(camQuat);
            const t = 1 - s.life / s.maxLife;
            const sc = s.size * (0.7 + t * 1.15);
            d.scale.set(sc, sc, sc);
          }
          d.updateMatrix();
          this._sprayPoolMesh.setMatrixAt(i, d.matrix);
        }
        if (dirtyS) this._sprayPoolMesh.instanceMatrix.needsUpdate = true;
      }

      if (this._trailPoolMesh && this._trailSlots) {
        let dirtyT = false;
        for (let i = 0; i < this._trailSlots.length; i++) {
          const tr = this._trailSlots[i];
          if (!tr.active) continue;
          dirtyT = true;
          tr.life -= dt;
          if (tr.life <= 0) {
            tr.active = false;
            d.position.set(0, -999, 0);
            d.scale.set(0.0001, 0.0001, 0.0001);
          } else {
            const fade = tr.life / tr.maxLife;
            d.position.set(tr.x, tr.y, tr.z);
            d.rotation.set(0, tr.yaw, 0);
            d.scale.set(fade, fade, 1.0 + (1 - fade) * 0.45);
          }
          d.updateMatrix();
          this._trailPoolMesh.setMatrixAt(i, d.matrix);
        }
        if (dirtyT) this._trailPoolMesh.instanceMatrix.needsUpdate = true;
      }
    }

    _renderOutput() {
      if (this.useBloom && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    renderFrame(dt, elapsedSec, raceContext = null) {
      if (this.contextLost) return;

      if (this.mode === "menu" || this.mode === "garage") {
        if (this.mode === "menu") {
          this.showroomYaw += dt * 0.26;
        } else if (!this.isDragging && this.garageAutoOrbit) {
          this.showroomYaw += dt * 0.16;
        }
        const offsetX = this.mode === "menu" ? 1.45 : 0;
        const dist = this.mode === "menu" ? 7.5 : this.showroomDist;
        const pitch = this.mode === "menu" ? 0.19 : this.showroomPitch;
        const cx = Math.sin(this.showroomYaw) * Math.cos(pitch) * dist;
        const cy = Math.sin(pitch) * dist + 0.72;
        const cz = Math.cos(this.showroomYaw) * Math.cos(pitch) * dist;

        this.camera.fov = 46;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(offsetX, 0.65, 0);
        this._renderOutput();
        return;
      }

      if (this.mode === "race" && raceContext) {
        const {
          racers,
          player,
          phase,
          countdownElapsed,
          gridIntroProgress,
          ghostPose,
          showGhost,
          showRacingLine,
          lookBack,
        } = raceContext;

        const nowMs = performance.now();

        for (const r of racers) {
          const mesh = this.carMeshes.get(r.id);
          if (!mesh) continue;
          mesh.root.position.set(r.x, r.y, r.z);
          mesh.root.rotation.y = r.yaw;
          mesh.updateMotion(r.speed, r.steerAngle, dt, r.lastAccelMs || 0, r.braking, r.nitroActive);
          mesh.setBraking(r.braking);
          mesh.setNitro(r.nitroActive, elapsedSec);

          // Show floating overhead gap label cleanly ONLY when rival is ahead inside sightline
          if (!r.isPlayer && player && Math.floor(elapsedSec * 10) !== Math.floor((elapsedSec - dt) * 10)) {
            const diffM = Math.round((r.totalProgress - player.totalProgress) * this.trackObj.totalLength);
            const gStr = diffM >= 0 ? `+${diffM}m` : `${diffM}m`;
            mesh.updateRivalLabel(r.name, gStr, diffM >= 2 && diffM <= 95);
          }

          // Upshift / Launch exhaust flame pop
          if (r.justShifted && Math.random() < 0.9) {
            const backX = r.x + Math.sin(r.yaw) * 2.55;
            const backZ = r.z + Math.cos(r.yaw) * 2.55;
            this.spawnParticle(backX, r.y + 0.42, backZ, "#f97316", 0, 0.3, 0, 0.16, 0.22);
          }

          // Nitro Overdrive exhaust flames
          if (r.nitroActive && Math.random() < 0.72) {
            const backX = r.x + Math.sin(r.yaw) * 2.55;
            const backZ = r.z + Math.cos(r.yaw) * 2.55;
            this.spawnParticle(
              backX + (Math.random() - 0.5) * 0.7,
              r.y + 0.42,
              backZ + (Math.random() - 0.5) * 0.7,
              Math.random() < 0.5 ? "#00f0ff" : "#38bdf8",
              (Math.random() - 0.5) * 1.5,
              0.4,
              (Math.random() - 0.5) * 1.5,
              0.28,
              0.22
            );
          }

          // Wet Asphalt Rear Tire Spray Plume (Drift Coast / Midnight Highway realism)
          const absSpd = Math.abs(r.speed);
          if (phase !== "math" && phase !== "grid_intro" && phase !== "countdown" && absSpd > 24) {
            const sprayChance = r.isPlayer ? (this.quality === "low" ? 0.16 : 0.48) : (this.quality === "low" ? 0 : 0.22);
            if (Math.random() < sprayChance) {
              const fwdX = -Math.sin(r.yaw);
              const fwdZ = -Math.cos(r.yaw);
              const rightX = Math.cos(r.yaw);
              const rightZ = -Math.sin(r.yaw);
              const side = Math.random() < 0.5 ? -0.92 : 0.92;
              this.spawnSpray(
                r.x - fwdX * 1.55 + rightX * side,
                r.y + 0.26,
                r.z - fwdZ * 1.55 + rightZ * side,
                -fwdX * absSpd * 0.16 + (Math.random() - 0.5) * 1.4,
                0.75 + Math.min(1.6, absSpd * 0.025),
                -fwdZ * absSpd * 0.16 + (Math.random() - 0.5) * 1.4,
                0.34,
                0.45 + Math.min(0.45, absSpd * 0.006)
              );
            }
          }

          // Zero-allocation persistent rear tire skid marks on slides/handbrake
          if (
            r.isPlayer &&
            phase !== "math" &&
            (r.lateralSlip > 0.34 || (r.braking && absSpd > 48)) &&
            absSpd > 12 &&
            nowMs - (r._lastSkidMs || 0) > 45
          ) {
            r._lastSkidMs = nowMs;
            this.spawnSkidPair(r);
          }

          // Subtle taillight motion streaks at >= 230 km/h or Nitro
          if ((absSpd * 3.6 >= 230 || r.nitroActive) && Math.random() < 0.65) {
            this.spawnTaillightTrail(r);
          }

          // Subtle high-speed air rush streaks
          if (r.isPlayer && (absSpd > 50 || r.nitroActive) && Math.random() < 0.36) {
            const fwdX = -Math.sin(r.yaw);
            const fwdZ = -Math.cos(r.yaw);
            const rightX = Math.cos(r.yaw);
            const rightZ = -Math.sin(r.yaw);
            const side = (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 4.5);
            this.spawnParticle(
              r.x + fwdX * 14 + rightX * side,
              r.y + 0.6 + Math.random() * 2.4,
              r.z + fwdZ * 14 + rightZ * side,
              r.nitroActive ? "#00f0ff" : "#93c5fd",
              -fwdX * 32,
              0,
              -fwdZ * 32,
              0.2,
              0.09
            );
          }
        }

        // Holographic #1 Track Ghost Car (auto-fades to 0.06 when <= 5m from player)
        if (this.ghostMesh) {
          if (showGhost && ghostPose && phase !== "grid_intro" && phase !== "finished" && phase !== "photo_finish") {
            this.ghostMesh.root.visible = true;
            this.ghostMesh.root.position.set(ghostPose.x, ghostPose.y, ghostPose.z);
            this.ghostMesh.root.rotation.y = ghostPose.yaw;
            let fade = 0.30;
            if (player) {
              const d = Math.hypot(ghostPose.x - player.x, ghostPose.z - player.z);
              if (d < 5.0) fade = 0.06 + (d / 5.0) * 0.24;
            }
            this.ghostMesh.setGhostOpacity(fade);
            this.ghostMesh.updateMotion(ghostPose.speed || 48, 0, dt, 0, false, false);
          } else {
            this.ghostMesh.root.visible = false;
          }
        }

        if (this.trackObj && this.trackObj.updateAnimations) {
          this.trackObj.updateAnimations(elapsedSec, dt, player);
        }

        if (this.trackObj && this.trackObj.updateRacingLine && player) {
          this.trackObj.updateRacingLine(Math.abs(player.speed), !!showRacingLine);
        }

        this.updateParticles(dt);

        if (player) {
          this._updateRollingStreetLights(player);

          this.dirLight.position.set(player.x + 35, player.y + 55, player.z + 25);
          this.dirLight.target.position.set(player.x, player.y, player.z);
          this._updateRaceCamera(player, phase, countdownElapsed, elapsedSec, dt, gridIntroProgress, lookBack);
        }

        this._renderOutput();
      }
    }

    _updateRaceCamera(player, phase, countdownElapsed, elapsedSec, dt, gridIntroProgress = 0, lookBack = false) {
      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      const rightX = Math.cos(player.yaw);
      const rightZ = -Math.sin(player.yaw);
      const mode = CAMERA_MODES[this.cameraModeIndex].id;

      const pMesh = this.carMeshes.get("player");
      if (pMesh) {
        const showCockpit =
          mode === "cockpit" &&
          !lookBack &&
          phase !== "grid_intro" &&
          phase !== "countdown" &&
          phase !== "finished" &&
          phase !== "photo_finish";
        pMesh.setCockpitView(showCockpit);
      }

      this.overtakeBoostCam = Math.max(0, this.overtakeBoostCam - dt * 1.2);
      this.wallShake = Math.max(0, this.wallShake - dt * 3.5);

      const expDamp = (k) => 1 - Math.exp(-k * dt);

      if (phase === "grid_intro") {
        // Sweeping low-angle pre-race orbit across staggered 2x2 grid into rear chase position
        const t = Math.min(1, Math.max(0, gridIntroProgress || 0));
        const angle = (1 - t) * 1.45;
        const rad = 8.4 - t * 1.2;
        const targetPos = new this.THREE.Vector3(
          player.x - fwdX * Math.cos(angle) * rad + rightX * Math.sin(angle) * rad,
          player.y + 1.55 + t * 1.15,
          player.z - fwdZ * Math.cos(angle) * rad + rightZ * Math.sin(angle) * rad
        );
        this.camPos.lerp(targetPos, expDamp(7.5));
        this.camLook.lerp(new this.THREE.Vector3(player.x + fwdX * (2.5 + t * 6), player.y + 0.95, player.z + fwdZ * (2.5 + t * 6)), expDamp(8.5));
        this.camera.fov += (55 - this.camera.fov) * expDamp(6.0);
        this.camera.updateProjectionMatrix();
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
        return;
      }

      if (phase === "countdown") {
        const sweep = (countdownElapsed || 0) * 0.28;
        const targetPos = new this.THREE.Vector3(
          player.x - fwdX * 6.8 + rightX * Math.sin(sweep) * 1.6,
          player.y + 2.45,
          player.z - fwdZ * 6.8 + rightZ * Math.sin(sweep) * 1.6
        );
        this.camPos.lerp(targetPos, expDamp(6.8));
        this.camLook.lerp(new this.THREE.Vector3(player.x + fwdX * 8, player.y + 1.0, player.z + fwdZ * 8), expDamp(9.0));
        this.camera.fov += (58 - this.camera.fov) * expDamp(6.0);
        this.camera.updateProjectionMatrix();
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
        return;
      }

      if (phase === "photo_finish" || phase === "finished") {
        const orbit = phase === "photo_finish" ? 0.9 : elapsedSec * 0.55;
        const targetPos = new this.THREE.Vector3(
          player.x + Math.sin(orbit) * 7.8,
          player.y + 2.6,
          player.z + Math.cos(orbit) * 7.8
        );
        this.camPos.lerp(targetPos, expDamp(5.2));
        this.camLook.lerp(new this.THREE.Vector3(player.x, player.y + 0.9, player.z), expDamp(6.5));
        this.camera.fov += (54 - this.camera.fov) * expDamp(5.0);
        this.camera.updateProjectionMatrix();
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
        return;
      }

      const kmh = Math.abs(player.speed) * 3.6;
      const speedNorm = Math.min(1.2, kmh / 340);
      const nitroFovAdd = player.nitroActive ? 11.5 : player.drafting ? 4.0 : 0;
      const overtakeFovAdd = this.overtakeBoostCam * 3.2;
      const targetFov =
        (mode === "cockpit" || mode === "hood" ? 65 : 57) +
        speedNorm * 9.0 +
        nitroFovAdd +
        overtakeFovAdd;
      this.camera.fov += (targetFov - this.camera.fov) * expDamp(6.2);
      this.camera.updateProjectionMatrix();

      // Quick Look-Back (`B`) snaps cleanly rearward to inspect chasing rivals
      if (lookBack && (phase === "racing" || phase === "math_launch")) {
        this.camera.position.set(
          player.x - fwdX * 0.9,
          player.y + 1.88,
          player.z - fwdZ * 0.9
        );
        this.camera.lookAt(
          player.x - fwdX * 24,
          player.y + 0.92,
          player.z - fwdZ * 24
        );
        return;
      }

      const onCurb = Math.abs(player.lateral || 0) > (this.trackObj ? this.trackObj.halfWidth - 2.3 : 9.8) && kmh > 45;
      const curbAmp = onCurb ? 0.042 : 0;
      const impactJolt = this.wallShake * 0.13 * Math.sin(elapsedSec * 90);
      const vibeAmp = (kmh > 240 ? Math.min(0.028, (kmh - 240) * 0.00022) : 0) + curbAmp;
      const vibeY = vibeAmp * Math.sin(elapsedSec * (onCurb ? 78 : 52)) + impactJolt;

      if (mode === "chase" || mode === "close") {
        const checkpointEase = phase === "math_decel" || phase === "checkpoint_stop" || phase === "math" ? -0.75 : 0;
        const distBack = (mode === "chase" ? 7.05 : 4.95) + (player.nitroActive ? 0.9 : 0) + checkpointEase;
        const height = (mode === "chase" ? 2.48 : 1.98) + (phase === "math_decel" || phase === "checkpoint_stop" ? -0.2 : 0);
        const cornerProfileShift = -player.steerAngle * 0.85;
        const desiredPos = new this.THREE.Vector3(
          player.x - fwdX * distBack + rightX * (this.overtakeBoostCam * 0.5 + cornerProfileShift),
          player.y + height + vibeY,
          player.z - fwdZ * distBack + rightZ * (this.overtakeBoostCam * 0.5 + cornerProfileShift)
        );
        const desiredLook = new this.THREE.Vector3(
          player.x + fwdX * 8.8,
          player.y + 1.0,
          player.z + fwdZ * 8.8
        );
        this.camPos.lerp(desiredPos, expDamp(13.5));
        this.camLook.lerp(desiredLook, expDamp(17.0));
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
      } else if (mode === "hood") {
        this.camera.position.set(
          player.x + fwdX * 0.55,
          player.y + 1.18 + vibeY * 0.5,
          player.z + fwdZ * 0.55
        );
        this.camera.lookAt(
          player.x + fwdX * 16,
          player.y + 0.88,
          player.z + fwdZ * 16
        );
      } else {
        this.camera.position.set(
          player.x - fwdX * 0.08,
          player.y + 1.04 + vibeY * 0.4,
          player.z - fwdZ * 0.08
        );
        this.camera.lookAt(
          player.x + fwdX * 18,
          player.y + 0.86,
          player.z + fwdZ * 18
        );
      }
    }
  }

  global.ApexEngine = {
    CAMERA_MODES,
    ApexEngine,
  };
})(window);

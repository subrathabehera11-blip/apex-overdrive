/**
 * APEX OVERDRIVE — AAA Sculpted 3D Hypercars, PBR Clearcoat Shaders, Night Pop & GLB Pipeline
 * Roster:
 *   1. SPEED    : Bugatti Chiron Super Sport (Nocturne Obsidian Black + Brushed Copper C-Line & "16" Grille)
 *   2. BALANCED : Lamborghini Revuelto (Opera Unica Metallic Violet + Speed-Streak Livery + Exposed V12)
 *   3. GRIP     : McLaren Senna (MSO Onyx Carbon + Crimson Aero Ducts + Glass Lower Doors + Swan Wing)
 */
(function (global) {
  "use strict";

  const CAR_SPECS = {
    chiron: {
      id: "chiron",
      name: "Bugatti Chiron Super Sport",
      shortName: "CHIRON SS",
      category: "SPEED",
      edition: "NOCTURNE COPPER 16 EDITION",
      tagline: "8.0L Quad-Turbo W16 · 1,600 HP · Sculpted Longtail & Copper C-Line",
      photoUrl: "/static/img/cars/chiron.jpg",
      topSpeedKmh: 420,
      zeroToHundred: "2.4s",
      gripG: "1.32 G",
      powerHp: "1,600 HP",
      engineType: "w16",
      accelFactor: 1.14,
      handlingFactor: 0.90,
      stabilityFactor: 0.93,
      stats: { speed: 99, acceleration: 94, handling: 79, stability: 86 },
      defaultPaint: "#0e1118",
      accentColor: "#d98a5b",
      caliperColor: "#d98a5b",
    },
    revuelto: {
      id: "revuelto",
      name: "Lamborghini Revuelto",
      shortName: "REVUELTO",
      category: "BALANCED",
      edition: "OPERA UNICA SPEED LIVERY",
      tagline: "6.5L Hybrid V12 HPEV · 1,015 HP · Y-DRL Blades & Glass V12 Deck",
      photoUrl: "/static/img/cars/revuelto.jpg",
      topSpeedKmh: 358,
      zeroToHundred: "2.5s",
      gripG: "1.45 G",
      powerHp: "1,015 HP",
      engineType: "v12",
      accelFactor: 1.07,
      handlingFactor: 1.04,
      stabilityFactor: 1.04,
      stats: { speed: 90, acceleration: 92, handling: 91, stability: 91 },
      defaultPaint: "#5b21b6",
      accentColor: "#f97316",
      caliperColor: "#f97316",
    },
    senna: {
      id: "senna",
      name: "McLaren Senna",
      shortName: "SENNA",
      category: "GRIP",
      edition: "MSO ONYX & CRIMSON CARBON",
      tagline: "4.0L Twin-Turbo V8 · 800 kg Downforce · Glass Doors & Swan-Neck Wing",
      photoUrl: "/static/img/cars/senna.jpg",
      topSpeedKmh: 340,
      zeroToHundred: "2.7s",
      gripG: "1.68 G",
      powerHp: "825 HP",
      engineType: "gt3",
      accelFactor: 0.99,
      handlingFactor: 1.22,
      stabilityFactor: 1.25,
      stats: { speed: 84, acceleration: 88, handling: 99, stability: 98 },
      defaultPaint: "#0d1016",
      accentColor: "#ef4444",
      caliperColor: "#ef4444",
    },
  };

  const LEGACY_MAP = { vortex: "chiron", aether: "revuelto", titan: "senna" };

  const PAINT_PALETTE = [
    { name: "Nocturne Onyx Black", hex: "#0e1118" },
    { name: "Opera Unica Violet", hex: "#5b21b6" },
    { name: "MSO Stealth Carbon", hex: "#0d1016" },
    { name: "Bugatti Racing Blue", hex: "#1d4ed8" },
    { name: "Rosso Corsa", hex: "#b91c1c" },
    { name: "Papaya Spark", hex: "#ea580c" },
    { name: "Pearl Bianco", hex: "#e2e8f0" },
    { name: "Electric Cyan", hex: "#06b6d4" },
    { name: "Hyper Lime", hex: "#65a30d" },
  ];

  const UNDERGLOW_PALETTE = [
    { name: "Electric Cyan", hex: "#00f0ff" },
    { name: "Crimson Neon", hex: "#ef4444" },
    { name: "Solar Amber", hex: "#f59e0b" },
    { name: "Ultraviolet", hex: "#a855f7" },
    { name: "Hot Magenta", hex: "#ec4899" },
    { name: "Emerald Pulse", hex: "#10b981" },
  ];

  let availableGlbModels = {};
  let glbDiscoveryDone = false;

  async function discoverAvailableGLBs() {
    if (glbDiscoveryDone) return availableGlbModels;
    glbDiscoveryDone = true;
    try {
      const res = await fetch("/api/cars/available", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        availableGlbModels = data.models || {};
      }
    } catch (_) {}
    return availableGlbModels;
  }

  let sharedCarbonTex = null;
  function getCarbonWeaveTexture(THREE) {
    if (sharedCarbonTex) return sharedCarbonTex;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0e1015";
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const odd = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = odd ? "#1a1f2b" : "#090b10";
        ctx.fillRect(x, y, 4, 8);
        ctx.fillStyle = odd ? "#242a38" : "#121620";
        ctx.fillRect(x + 4, y, 4, 8);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    sharedCarbonTex = tex;
    return tex;
  }

  let sharedFlakeBumpTex = null;
  function getMetallicFlakeBumpTexture(THREE) {
    if (sharedFlakeBumpTex) return sharedFlakeBumpTex;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1600; i++) {
      const v = 114 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    sharedFlakeBumpTex = tex;
    return tex;
  }

  let sharedRevueltoLiveryTex = null;
  function getRevueltoLiveryTexture(THREE) {
    if (sharedRevueltoLiveryTex) return sharedRevueltoLiveryTex;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    const base = ctx.createLinearGradient(0, 0, 512, 512);
    base.addColorStop(0.0, "#6d28d9");
    base.addColorStop(0.45, "#3b0764");
    base.addColorStop(1.0, "#0b071f");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    const streaks = [
      { y: 110, h: 14, col: "rgba(0, 240, 255, 0.85)" },
      { y: 175, h: 24, col: "rgba(249, 115, 22, 0.92)" },
      { y: 215, h: 12, col: "rgba(239, 68, 68, 0.9)" },
      { y: 310, h: 22, col: "rgba(56, 189, 248, 0.88)" },
      { y: 365, h: 28, col: "rgba(251, 146, 60, 0.9)" },
      { y: 425, h: 11, col: "rgba(236, 72, 153, 0.85)" },
    ];
    streaks.forEach((st, idx) => {
      const grad = ctx.createLinearGradient(0, st.y, 512, st.y + 36);
      grad.addColorStop(0.0, "rgba(0,0,0,0)");
      grad.addColorStop(0.32 + (idx % 2) * 0.14, st.col);
      grad.addColorStop(0.85, st.col);
      grad.addColorStop(1.0, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(256, st.y);
      ctx.rotate(-0.18 + (idx % 3) * 0.05);
      ctx.fillRect(-300, -st.h * 0.5, 600, st.h);
      ctx.restore();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.55, 0.55);
    sharedRevueltoLiveryTex = tex;
    return tex;
  }

  let sharedChironGrilleTex = null;
  function getChironGrilleTexture(THREE) {
    if (sharedChironGrilleTex) return sharedChironGrilleTex;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#06070a";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "#4b2c1d";
    ctx.lineWidth = 2;
    for (let y = 12; y < 256; y += 16) {
      for (let x = 12; x < 256; x += 16) {
        ctx.strokeRect(x, y, 10, 10);
      }
    }

    ctx.strokeStyle = "#d98a5b";
    ctx.lineWidth = 10;
    ctx.font = "900 132px Orbitron, Arial Black, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeText("16", 128, 138);
    ctx.fillStyle = "rgba(217, 138, 91, 0.25)";
    ctx.fillText("16", 128, 138);

    sharedChironGrilleTex = new THREE.CanvasTexture(canvas);
    return sharedChironGrilleTex;
  }

  let sharedShadowTex = null;
  function getContactShadowTexture(THREE) {
    if (sharedShadowTex) return sharedShadowTex;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
    grad.addColorStop(0, "rgba(0,0,0,0.92)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.52)");
    grad.addColorStop(0.85, "rgba(0,0,0,0.14)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    sharedShadowTex = new THREE.CanvasTexture(canvas);
    return sharedShadowTex;
  }

  let sharedUnderglowTex = null;
  function getUnderglowTexture(THREE) {
    if (sharedUnderglowTex) return sharedUnderglowTex;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 118);
    grad.addColorStop(0, "rgba(255,255,255,0.78)");
    grad.addColorStop(0.45, "rgba(255,255,255,0.34)");
    grad.addColorStop(0.78, "rgba(255,255,255,0.08)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    sharedUnderglowTex = new THREE.CanvasTexture(canvas);
    return sharedUnderglowTex;
  }

  let sharedHeadlightMistTex = null;
  function getHeadlightMistTexture(THREE) {
    if (sharedHeadlightMistTex) return sharedHeadlightMistTex;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, "rgba(235, 248, 255, 0.85)");
    grad.addColorStop(0.35, "rgba(220, 240, 255, 0.28)");
    grad.addColorStop(1.0, "rgba(210, 235, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    sharedHeadlightMistTex = new THREE.CanvasTexture(canvas);
    return sharedHeadlightMistTex;
  }

  function makeExtrudedProfile(THREE, ptsFn, width, bevelSize = 0.065, bevelThickness = 0.08) {
    const shape = new THREE.Shape();
    ptsFn(shape);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize,
      bevelThickness,
      curveSegments: 28,
    });
    geo.translate(0, 0, -width * 0.5);
    geo.rotateY(-Math.PI / 2); // shape.x -> Z (- front, + rear), shape.y -> Y
    geo.computeVertexNormals();
    return geo;
  }

  function createModernWheel(THREE, isRear, caliperHex, envMap, isCopperRim = false, spokeCount = 5) {
    const wheelGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    wheelGroup.add(spinGroup);

    const width = isRear ? 0.36 : 0.29;
    const radius = 0.375;

    const tyreMat = new THREE.MeshStandardMaterial({
      color: 0x090b10,
      roughness: 0.78,
      metalness: 0.08,
    });
    const tread = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width * 0.86, 32).rotateZ(Math.PI / 2),
      tyreMat
    );
    tread.castShadow = true;
    spinGroup.add(tread);

    [-1, 1].forEach((side) => {
      const sw = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.82, radius * 0.18, 10, 32).rotateY(Math.PI / 2),
        tyreMat
      );
      sw.position.x = side * (width * 0.32);
      spinGroup.add(sw);
    });

    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.2,
      metalness: 0.94,
      envMap,
    });
    spinGroup.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.69, radius * 0.69, width * 0.9, 26).rotateZ(Math.PI / 2),
        barrelMat
      )
    );

    if (isCopperRim) {
      const rimFlange = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.69, 0.022, 8, 32).rotateY(Math.PI / 2),
        new THREE.MeshPhysicalMaterial({
          color: 0xd98a5b,
          metalness: 0.94,
          roughness: 0.14,
          clearcoat: 0.8,
          envMap,
        })
      );
      [-1, 1].forEach((s) => {
        const fl = rimFlange.clone();
        fl.position.x = s * (width * 0.44);
        spinGroup.add(fl);
      });
    } else {
      // Crisp bright machined silver outer wheel rim bead (makes wheels catch streetlights cleanly!)
      const rimFlange = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.69, 0.015, 8, 32).rotateY(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.16, envMap })
      );
      const fl = rimFlange.clone();
      fl.position.x = width * 0.44;
      spinGroup.add(fl);
    }

    const darkSpokeMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.18,
      metalness: 0.92,
      envMap,
    });
    const machinedSpokeMat = new THREE.MeshStandardMaterial({
      color: isCopperRim ? 0xd98a5b : 0xcbd5e1,
      roughness: 0.14,
      metalness: 0.96,
      envMap,
    });
    const spokeGeo = new THREE.BoxGeometry(width * 0.94, radius * 0.63, 0.03);
    for (let i = 0; i < spokeCount; i++) {
      const baseAngle = (i * Math.PI * 2) / spokeCount;
      [-0.13, 0.13].forEach((off, idx) => {
        const sp = new THREE.Mesh(spokeGeo, idx === 0 ? machinedSpokeMat : darkSpokeMat);
        sp.position.y = Math.cos(baseAngle + off) * (radius * 0.34);
        sp.position.z = Math.sin(baseAngle + off) * (radius * 0.34);
        sp.rotation.x = baseAngle + off * 1.35;
        spinGroup.add(sp);
      });
    }

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, width * 0.98, 16).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(caliperHex), metalness: 0.85, roughness: 0.2 })
    );
    spinGroup.add(hub);

    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      emissive: 0xd9380a,
      emissiveIntensity: 0.0,
      metalness: 0.9,
      roughness: 0.26,
    });
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.44, 24).rotateZ(Math.PI / 2),
      rotorMat
    );
    spinGroup.add(rotor);
    // Crisp dark machined cooling ring / groove detail on brake rotor face
    const grooveRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.44, 0.012, 6, 20).rotateY(Math.PI / 2),
      darkSpokeMat
    );
    grooveRing.position.x = width * 0.225;
    spinGroup.add(grooveRing);

    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.58, 0.175, 0.13),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(caliperHex),
        metalness: 0.55,
        roughness: 0.22,
      })
    );
    caliper.position.set(0, 0.06, 0.145);
    wheelGroup.add(caliper);

    return { wheelGroup, spinGroup, rotorMat };
  }

  function createRivalTagSprite(THREE, name, colorHex = "#00f0ff") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "rgba(4, 8, 22, 0.72)";
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(6, 8, 244, 48, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 22px Orbitron, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.4, 0.6, 1);
    sprite.position.set(0, 2.05, 0);
    return { sprite, canvas, ctx, tex };
  }

  function resolveCarSpec(carId) {
    const mapped = LEGACY_MAP[carId] || carId;
    return CAR_SPECS[mapped] || CAR_SPECS.chiron;
  }

  function buildHypercarMesh(THREE, carId, paintHex, envMap = null, underglowHex = null) {
    const spec = resolveCarSpec(carId);
    const color = paintHex || spec.defaultPaint;
    const glowHex = underglowHex || spec.accentColor;
    const isChiron = spec.id === "chiron";
    const isRevuelto = spec.id === "revuelto";
    const isSenna = spec.id === "senna";

    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const isRevueltoHeroLivery =
      isRevuelto && (color.toLowerCase() === "#5b21b6" || color.toLowerCase() === "#6d28d9");
    const revLiveryTex = getRevueltoLiveryTexture(THREE);
    const flakeBumpTex = getMetallicFlakeBumpTexture(THREE);

    // Calibrated dielectric-metallic automotive paint under glossy 1.0 clearcoat:
    // Preserves deep onyx black & saturated metallic colors while slicing razor-sharp night reflections!
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isRevueltoHeroLivery ? "#ffffff" : color),
      map: isRevueltoHeroLivery ? revLiveryTex : null,
      bumpMap: flakeBumpTex,
      bumpScale: 0.0025,
      metalness: isRevueltoHeroLivery ? 0.36 : 0.42,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.032,
      reflectivity: 0.96,
      envMapIntensity: 2.2,
    });
    if (envMap) paintMat.envMap = envMap;

    const carbonTex = getCarbonWeaveTexture(THREE);
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.014,
      metalness: 0.28,
      roughness: 0.32,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.35,
    });
    if (envMap) carbonMat.envMap = envMap;

    const copperMat = new THREE.MeshPhysicalMaterial({
      color: 0xd98a5b,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.82,
      clearcoatRoughness: 0.08,
      envMapIntensity: 2.0,
      envMap,
    });

    const crimsonMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      metalness: 0.55,
      roughness: 0.22,
      clearcoat: 0.9,
      envMap,
    });

    const trimSilverMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.14,
      envMap,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x050912,
      metalness: 0.15,
      roughness: 0.025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.68,
      envMapIntensity: 2.3,
    });
    if (envMap) glassMat.envMap = envMap;

    // Only crisp lamps get toneMapped: false so selective UnrealBloomPass lights ONLY lamps
    const drlMat = new THREE.MeshBasicMaterial({ color: 0xf4fcff, toneMapped: false });
    const accentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(glowHex), toneMapped: false });
    const brakeLightMat = new THREE.MeshBasicMaterial({ color: 0xff2248, toneMapped: false });
    const amberMarkerMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });

    const bodyWidth = isSenna ? 2.16 : isRevuelto ? 2.08 : 2.04;
    const bodyLength = isChiron ? 4.92 : isRevuelto ? 4.82 : 4.72;

    // Sculpted underbody carbon tub
    const underTray = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.84, 0.24, bodyLength * 0.86),
      new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.88 })
    );
    underTray.position.set(0, 0.34, 0);
    chassis.add(underTray);

    // 1. Sleek Continuous Sculpted Center Monocoque & Tapered Engine Deck (zero boxy ends)
    const centerGeo = makeExtrudedProfile(
      THREE,
      (s) => {
        const nz = -bodyLength * 0.49;
        const tz = bodyLength * 0.49;
        s.moveTo(nz + 0.04, 0.21);
        if (isRevuelto) {
          s.quadraticCurveTo(nz + 0.1, 0.38, -1.35, 0.54);
          s.lineTo(-0.84, 0.62);
          s.quadraticCurveTo(-0.42, 0.96, 0.05, 1.02);
          s.quadraticCurveTo(0.68, 1.01, 1.32, 0.78);
          s.quadraticCurveTo(1.88, 0.72, tz - 0.02, 0.65);
        } else if (isChiron) {
          s.quadraticCurveTo(nz + 0.06, 0.43, -1.42, 0.58);
          s.quadraticCurveTo(-0.78, 0.71, -0.35, 1.01);
          s.quadraticCurveTo(0.28, 1.11, 1.02, 0.92);
          s.quadraticCurveTo(1.68, 0.78, tz - 0.02, 0.67);
        } else {
          s.quadraticCurveTo(nz + 0.08, 0.38, -1.25, 0.54);
          s.quadraticCurveTo(-0.62, 0.86, -0.1, 1.03);
          s.quadraticCurveTo(0.46, 1.07, 1.12, 0.80);
          s.quadraticCurveTo(1.72, 0.69, tz - 0.04, 0.63);
        }
        s.quadraticCurveTo(tz - 0.02, 0.42, tz - 0.14, 0.24);
        s.lineTo(nz + 0.12, 0.20);
        s.closePath();
      },
      bodyWidth * 0.56,
      0.075,
      0.095
    );
    const centerBody = new THREE.Mesh(centerGeo, paintMat);
    centerBody.castShadow = true;
    centerBody.receiveShadow = true;
    chassis.add(centerBody);

    // 2. Sculpted Flowing Side Haunches & Curved Fender Arch Silhouettes
    const sidePodGeo = makeExtrudedProfile(
      THREE,
      (s) => {
        const nz = -bodyLength * 0.47;
        const tz = bodyLength * 0.47;
        s.moveTo(nz + 0.08, 0.22);
        s.quadraticCurveTo(nz + 0.38, 0.62, -1.16, 0.67);
        s.quadraticCurveTo(-0.32, 0.54, 0.38, 0.58);
        s.quadraticCurveTo(1.36, 0.79, tz - 0.04, 0.66);
        s.quadraticCurveTo(tz - 0.06, 0.42, tz - 0.15, 0.25);
        s.closePath();
      },
      bodyWidth * 0.21,
      0.065,
      0.075
    );
    [-1, 1].forEach((side) => {
      const pod = new THREE.Mesh(sidePodGeo, paintMat);
      pod.position.x = side * (bodyWidth * 0.36);
      pod.castShadow = true;
      pod.receiveShadow = true;
      chassis.add(pod);

      // Sleek recessed wheel-well backing is integrated cleanly via wheel hubs (zero protruding arches)

      // Aerodynamic contoured side rocker blade
      const rockerGeo = makeExtrudedProfile(
        THREE,
        (s) => {
          s.moveTo(-1.05, 0.175);
          s.lineTo(1.05, 0.175);
          s.lineTo(1.0, 0.24);
          s.lineTo(-1.0, 0.23);
          s.closePath();
        },
        0.13,
        0.015,
        0.015
      );
      const skirt = new THREE.Mesh(rockerGeo, carbonMat);
      skirt.position.set(side * (bodyWidth * 0.46), 0, 0);
      chassis.add(skirt);

      // Sleek teardrop aero side mirrors
      const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.07), carbonMat);
      mirrorArm.position.set(side * (bodyWidth * 0.5), 0.76, -0.78);
      mirrorArm.rotation.z = side * 0.18;
      chassis.add(mirrorArm);
      const mirrorCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 10).scale(1.15, 0.65, 1.45),
        isSenna ? carbonMat : paintMat
      );
      mirrorCap.position.set(side * (bodyWidth * 0.6), 0.8, -0.76);
      chassis.add(mirrorCap);

      // Amber side marker
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.04, 0.11), amberMarkerMat);
      marker.position.set(side * (bodyWidth * 0.48), 0.46, -bodyLength * 0.39);
      chassis.add(marker);
    });

    // 3. Flush Glazed Teardrop Cockpit Canopy + Roof Spine (hidden cleanly in Cockpit View)
    const cockpitExteriorGroup = new THREE.Group();
    const canopyGeo = makeExtrudedProfile(
      THREE,
      (s) => {
        s.moveTo(-1.06, 0.61);
        s.quadraticCurveTo(-0.48, 1.05, 0.06, 1.10);
        s.quadraticCurveTo(0.68, 1.06, 1.08, 0.75);
        s.lineTo(0.84, 0.62);
        s.closePath();
      },
      bodyWidth * 0.43,
      0.055,
      0.06
    );
    cockpitExteriorGroup.add(new THREE.Mesh(canopyGeo, glassMat));

    const spineGeo = makeExtrudedProfile(
      THREE,
      (s) => {
        s.moveTo(-0.36, 0.98);
        s.quadraticCurveTo(0.14, 1.14, 0.88, 0.89);
        s.lineTo(0.84, 0.82);
        s.quadraticCurveTo(0.14, 1.04, -0.32, 0.90);
        s.closePath();
      },
      0.20,
      0.025,
      0.025
    );
    cockpitExteriorGroup.add(new THREE.Mesh(spineGeo, paintMat));
    chassis.add(cockpitExteriorGroup);

    // 4. Sculpted Foil Front Splitter + Rear Aero Diffuser Fins
    const splitterGeo = makeExtrudedProfile(
      THREE,
      (s) => {
        const nz = -bodyLength * 0.51;
        s.moveTo(nz, 0.175);
        s.lineTo(nz + 0.56, 0.175);
        s.lineTo(nz + 0.52, 0.225);
        s.quadraticCurveTo(nz + 0.1, 0.225, nz + 0.02, 0.195);
        s.closePath();
      },
      bodyWidth * 0.98,
      0.025,
      0.03
    );
    chassis.add(new THREE.Mesh(splitterGeo, carbonMat));

    const diffuserGeo = makeExtrudedProfile(
      THREE,
      (s) => {
        const tz = bodyLength * 0.49;
        s.moveTo(tz - 0.52, 0.18);
        s.lineTo(tz + 0.02, 0.28);
        s.lineTo(tz - 0.04, 0.36);
        s.lineTo(tz - 0.48, 0.33);
        s.closePath();
      },
      bodyWidth * 0.88,
      0.02,
      0.02
    );
    chassis.add(new THREE.Mesh(diffuserGeo, carbonMat));
    for (let sx = -0.56; sx <= 0.561; sx += 0.28) {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.34), carbonMat);
      strake.position.set(sx, 0.24, bodyLength * 0.46);
      chassis.add(strake);
    }

    // 5. Authentic Model-Specific Sculpted Details + Active Hydraulic Rear Wings
    let activeWing = null;
    let sennaUpperFlap = null;
    let chironWingBaseY = 0.78;
    let driverLaserBar = null;

    if (isChiron) {
      // Bugatti "16" copper honeycomb horseshoe grille + Flush Swept TubeGeometry C-Line + Quad Square LEDs
      const grilleInsert = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.42),
        new THREE.MeshBasicMaterial({ map: getChironGrilleTexture(THREE) })
      );
      grilleInsert.position.set(0, 0.38, -bodyLength * 0.495);
      grilleInsert.rotation.y = Math.PI;
      chassis.add(grilleInsert);

      const horseshoe = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.024, 10, 24, Math.PI * 1.25),
        copperMat
      );
      horseshoe.position.set(0, 0.35, -bodyLength * 0.494);
      horseshoe.rotation.z = -Math.PI * 0.125;
      chassis.add(horseshoe);

      // Flush sculpted Bugatti Copper C-line sweeping cleanly inside door contour (NO protruding hoops!)
      [-1, 1].forEach((side) => {
        const sx = side * (bodyWidth * 0.482);
        const cCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.92, 0.94, -0.24),
          new THREE.Vector3(sx, 0.96, 0.24),
          new THREE.Vector3(sx * 1.01, 0.72, 0.58),
          new THREE.Vector3(sx, 0.36, 0.48),
          new THREE.Vector3(sx * 0.98, 0.25, -0.35),
        ]);
        const cBar = new THREE.Mesh(new THREE.TubeGeometry(cCurve, 26, 0.022, 8, false), copperMat);
        chassis.add(cBar);

        const copperLip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.18), copperMat);
        copperLip.position.set(side * 0.62, 0.21, -bodyLength * 0.485);
        copperLip.rotation.y = -side * 0.1;
        chassis.add(copperLip);

        // Quad square LED projector modules (4 per side!)
        for (let k = 0; k < 4; k++) {
          const sq = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.055, 0.06), drlMat);
          sq.position.set(side * (0.44 + k * 0.1), 0.51, -bodyLength * 0.462 + k * 0.022);
          chassis.add(sq);
        }
      });

      // Aerodynamic airfoil Chiron active rear spoiler
      const foilGeo = makeExtrudedProfile(
        THREE,
        (s) => {
          s.moveTo(-0.18, 0.02);
          s.quadraticCurveTo(0, 0.055, 0.18, 0.01);
          s.lineTo(0.18, -0.01);
          s.lineTo(-0.18, -0.005);
          s.closePath();
        },
        bodyWidth * 0.88,
        0.015,
        0.015
      );
      activeWing = new THREE.Mesh(foilGeo, carbonMat);
      activeWing.position.set(0, chironWingBaseY, bodyLength * 0.43);
      chassis.add(activeWing);
      [-0.38, 0.38].forEach((px) => {
        const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.18, 6), trimSilverMat);
        piston.position.set(px, 0.74, bodyLength * 0.42);
        chassis.add(piston);
      });
    } else if (isRevuelto) {
      // Lamborghini Revuelto: Sharp Y-DRLs, Exposed Illuminated V12 Glass Deck, High Hex Exhausts, Y-Taillights
      [-0.68, 0.68].forEach((sideX) => {
        const s = Math.sign(sideX);
        const yMain = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.032, 0.12), drlMat);
        yMain.position.set(sideX, 0.44, -bodyLength * 0.465);
        yMain.rotation.y = -s * 0.24;
        chassis.add(yMain);

        const yUpper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.07), drlMat);
        yUpper.position.set(sideX - s * 0.13, 0.5, -bodyLength * 0.435);
        yUpper.rotation.z = s * 0.56;
        chassis.add(yUpper);

        const yLower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.07), drlMat);
        yLower.position.set(sideX - s * 0.13, 0.38, -bodyLength * 0.445);
        yLower.rotation.z = -s * 0.52;
        chassis.add(yLower);

        // Side sculpted Y-intake trim accent
        const yIntake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.68), carbonMat);
        yIntake.position.set(s * (bodyWidth * 0.45), 0.48, 0.35);
        yIntake.rotation.y = s * -0.1;
        chassis.add(yIntake);
      });

      // Exposed glowing V12 glass engine bay louvers behind cockpit
      const v12Bay = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.12, 1.05),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.32, toneMapped: false })
      );
      v12Bay.position.set(0, 0.78, 1.25);
      chassis.add(v12Bay);

      for (let i = 0; i < 4; i++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.12), carbonMat);
        louver.position.set(0, 0.89 - i * 0.04, 0.92 + i * 0.24);
        louver.rotation.x = 0.18;
        chassis.add(louver);
      }

      const foilGeo = makeExtrudedProfile(
        THREE,
        (s) => {
          s.moveTo(-0.18, 0.02);
          s.quadraticCurveTo(0, 0.055, 0.18, 0.005);
          s.lineTo(0.18, -0.015);
          s.lineTo(-0.18, -0.01);
          s.closePath();
        },
        bodyWidth * 0.94,
        0.015,
        0.015
      );
      activeWing = new THREE.Mesh(foilGeo, carbonMat);
      activeWing.position.set(0, 1.0, bodyLength * 0.43);
      chassis.add(activeWing);
      [-0.45, 0.45].forEach((px) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.15), carbonMat);
        strut.position.set(px, 0.86, bodyLength * 0.42);
        chassis.add(strut);
      });
    } else {
      // McLaren Senna: Dual-blade headlights, Crimson aero ducts, Flush Lower Door Glass, Swan-Neck Foil Wing
      [-0.66, 0.66].forEach((sideX) => {
        const s = Math.sign(sideX);
        const hlUpper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.042, 0.12), drlMat);
        hlUpper.position.set(sideX, 0.51, -bodyLength * 0.445);
        hlUpper.rotation.y = -s * 0.22;
        chassis.add(hlUpper);

        const hlLower = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.026, 0.1), drlMat);
        hlLower.position.set(sideX, 0.41, -bodyLength * 0.46);
        hlLower.rotation.y = -s * 0.24;
        chassis.add(hlLower);

        // Crimson inner front duct fins
        const redDuct = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.22), crimsonMat);
        redDuct.position.set(s * 0.78, 0.31, -bodyLength * 0.455);
        redDuct.rotation.y = -s * 0.24;
        chassis.add(redDuct);

        // Flush signature lower door aero glass trim (sits flush inside door panel at 0.45 * bodyWidth)
        const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.85), glassMat);
        doorGlass.position.set(s * (bodyWidth * 0.462), 0.45, -0.05);
        chassis.add(doorGlass);

        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.32), carbonMat);
        canard.position.set(s * (bodyWidth * 0.49), 0.34, -bodyLength * 0.39);
        canard.rotation.z = s * 0.18;
        chassis.add(canard);
      });

      const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.58), carbonMat);
      hoodVent.position.set(0, 0.59, -bodyLength * 0.26);
      hoodVent.rotation.x = 0.15;
      chassis.add(hoodVent);

      // Sculpted Swan-Neck dual-plane curved airfoil GT Wing
      activeWing = new THREE.Group();
      activeWing.position.set(0, 1.24, bodyLength * 0.43);

      const wingFoilGeo = makeExtrudedProfile(
        THREE,
        (s) => {
          s.moveTo(-0.22, 0.03);
          s.quadraticCurveTo(0, 0.068, 0.22, -0.01);
          s.lineTo(0.22, -0.03);
          s.lineTo(-0.22, 0.005);
          s.closePath();
        },
        bodyWidth * 1.12,
        0.015,
        0.015
      );
      activeWing.add(new THREE.Mesh(wingFoilGeo, carbonMat));

      const flapFoil = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 1.08, 0.025, 0.16), carbonMat);
      flapFoil.position.set(0, 0.075, 0.16);
      flapFoil.rotation.x = 0.18;
      activeWing.add(flapFoil);
      sennaUpperFlap = flapFoil;

      [-1, 1].forEach((side) => {
        const endplate = new THREE.Mesh(
          makeExtrudedProfile(
            THREE,
            (s) => {
              s.moveTo(-0.28, -0.18);
              s.lineTo(0.28, -0.14);
              s.lineTo(0.32, 0.18);
              s.lineTo(-0.24, 0.14);
              s.closePath();
            },
            0.032,
            0.01,
            0.01
          ),
          paintMat
        );
        endplate.position.set(side * (bodyWidth * 0.56), 0, 0.02);
        activeWing.add(endplate);
      });
      chassis.add(activeWing);

      [-0.46, 0.46].forEach((px) => {
        const swan = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.54, 0.22), carbonMat);
        swan.position.set(px, 0.99, bodyLength * 0.41);
        swan.rotation.x = -0.16;
        chassis.add(swan);
      });

      const snorkel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.68), carbonMat);
      snorkel.position.set(0, 1.13, 0.32);
      chassis.add(snorkel);
    }

    // 6. Signature Front Headlight Cones + Rear Laser Taillights
    if (isChiron) {
      // Full-width razor-thin glowing laser taillight blade!
      driverLaserBar = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth * 0.9, 0.042, 0.065),
        brakeLightMat
      );
      driverLaserBar.position.set(0, 0.64, bodyLength * 0.482);
      chassis.add(driverLaserBar);
    } else if (isRevuelto) {
      // Y-shaped crimson glowing taillight signatures!
      [-0.58, 0.58].forEach((tx) => {
        const s = Math.sign(tx);
        const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.06), brakeLightMat);
        tailBase.position.set(tx, 0.63, bodyLength * 0.482);
        chassis.add(tailBase);
        const tailArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.06), brakeLightMat);
        tailArm.position.set(tx + s * 0.14, 0.68, bodyLength * 0.482);
        tailArm.rotation.z = s * 0.55;
        chassis.add(tailArm);
      });
    } else {
      // Dual razor-thin horizontal crimson blade taillights
      [-0.56, 0.56].forEach((tx) => {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.036, 0.065), brakeLightMat);
        tl.position.set(tx, 0.62, bodyLength * 0.478);
        chassis.add(tl);
      });
    }

    // Dual REAL SpotLight Headlights + Very Subtle Night Mist Beam Cones
    const headlightCones = [];
    const headlightSpots = [];
    const beamMat = new THREE.MeshBasicMaterial({
      map: getHeadlightMistTexture(THREE),
      color: 0xdceeff,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(2.3, 13.5, 16, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, -6.75);

    [-0.64, 0.64].forEach((bx) => {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(bx, 0.48, -bodyLength * 0.46);
      beam.rotation.x = 0.04;
      beam.visible = false;
      chassis.add(beam);
      headlightCones.push(beam);
    });

    // Single wide dual-lamp projection SpotLight saves 50% fragment cost vs dual overlapping SpotLights!
    const spot = new THREE.SpotLight(0xdceeff, 1.45, 58, Math.PI / 3.4, 0.85, 1.6);
    spot.position.set(0, 0.55, -bodyLength * 0.46);
    const tgt = new THREE.Object3D();
    tgt.position.set(0, 0.08, -bodyLength * 0.5 - 24);
    chassis.add(spot);
    chassis.add(tgt);
    spot.target = tgt;
    spot.visible = false;
    headlightSpots.push(spot);

    // 7. Exhaust Pipes + Nitro Flames
    const nitroFlames = [];
    const exhaustXs = isChiron ? [-0.4, -0.16, 0.16, 0.4] : isSenna ? [-0.22, 0, 0.22] : [-0.28, 0.28];
    exhaustXs.forEach((ex) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.085, 0.16, 12).rotateX(Math.PI / 2),
        trimSilverMat
      );
      pipe.position.set(ex, isRevuelto ? 0.55 : 0.36, bodyLength * 0.475);
      chassis.add(pipe);

      const flameGeo = new THREE.ConeGeometry(0.11, 1.25, 12);
      flameGeo.rotateX(Math.PI / 2);
      flameGeo.translate(0, 0, 0.62);
      const flameMat = new THREE.MeshBasicMaterial({
        color: isRevuelto ? 0x38bdf8 : 0x00f0ff,
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
      });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ex, isRevuelto ? 0.55 : 0.36, bodyLength * 0.5);
      flame.visible = false;
      chassis.add(flame);
      nitroFlames.push(flame);
    });

    // 8. Grounded Contact Shadow + Rich Neon Underglow Pool (separates dark cars cleanly at night!)
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(bodyWidth * 1.42, bodyLength * 1.22).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(THREE),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    contactShadow.position.y = 0.022;
    root.add(contactShadow);

    const underglowMat = new THREE.MeshBasicMaterial({
      map: getUnderglowTexture(THREE),
      color: new THREE.Color(glowHex),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const underglowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(bodyWidth * 1.9, bodyLength * 1.42).rotateX(-Math.PI / 2),
      underglowMat
    );
    underglowMesh.position.y = 0.032;
    root.add(underglowMesh);

    // 9. Detailed Cockpit Interior
    const interiorGroup = new THREE.Group();
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.15, 0.32), carbonMat);
    dash.position.set(0, 0.77, -0.68);
    interiorGroup.add(dash);

    const dashScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.02), accentMat);
    dashScreen.position.set(0, 0.82, -0.51);
    interiorGroup.add(dashScreen);

    const seatMat = isChiron ? copperMat : carbonMat;
    [-0.36, 0.36].forEach((sx) => {
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.11), seatMat);
      seatBack.position.set(sx, 0.65, 0.24);
      seatBack.rotation.x = -0.2;
      interiorGroup.add(seatBack);

      if (isRevuelto) {
        const seatStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.12), accentMat);
        seatStripe.position.set(sx, 0.67, 0.24);
        seatStripe.rotation.x = -0.2;
        interiorGroup.add(seatStripe);
      }
    });

    const steeringWheel = new THREE.Group();
    steeringWheel.position.set(0, 0.85, -0.46);
    steeringWheel.rotation.x = -0.32;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.02, 8, 22), isChiron ? copperMat : carbonMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.026, 0.022), accentMat));
    interiorGroup.add(steeringWheel);
    chassis.add(interiorGroup);

    // 10. Four Sculpted Modern Wheels
    const wheelZFront = -bodyLength * 0.3;
    const wheelZRear = bodyLength * 0.3;
    const wheelX = bodyWidth * 0.45;
    const frontWheelPivots = [];
    let spinMeshes = [];
    const rotorMats = [];

    [
      { x: -wheelX, z: wheelZFront, front: true },
      { x: wheelX, z: wheelZFront, front: true },
      { x: -wheelX, z: wheelZRear, front: false },
      { x: wheelX, z: wheelZRear, front: false },
    ].forEach((cfg) => {
      const pivot = new THREE.Group();
      pivot.position.set(cfg.x, 0.375, cfg.z);
      const { wheelGroup, spinGroup, rotorMat } = createModernWheel(
        THREE,
        !cfg.front,
        spec.caliperColor,
        envMap,
        isChiron,
        isSenna ? 7 : 5
      );
      pivot.add(wheelGroup);
      root.add(pivot);
      spinMeshes.push(spinGroup);
      rotorMats.push(rotorMat);
      if (cfg.front) frontWheelPivots.push(pivot);
    });

    // Optional overhead Rival Tag Sprite (only enabled for AI rivals during races)
    let rivalTag = null;
    let brakeHeat = 0.0;
    let wingCurrentPitch = 0.04;
    let wingCurrentLift = 0.0;
    let ghostMat = null;

    const api = {
      root,
      chassis,
      spec,
      paintMat,
      brakeLightMat,
      rotorMats,
      nitroFlames,
      wheels: spinMeshes,
      frontWheelPivots,
      steeringWheel,
      bodyLength,
      _glbModel: null,
      setPaintColor(hex) {
        const useLivery = isRevuelto && (hex.toLowerCase() === "#5b21b6" || hex.toLowerCase() === "#6d28d9");
        paintMat.map = useLivery ? revLiveryTex : null;
        paintMat.color.set(useLivery ? "#ffffff" : hex);
        paintMat.metalness = useLivery ? 0.36 : 0.42;
        paintMat.needsUpdate = true;
        if (api._glbModel) {
          api._glbModel.traverse((child) => {
            if (child.isMesh && child.userData && child.userData.isBodyPaint) {
              child.material.color.set(hex);
            }
          });
        }
      },
      setUnderglowColor(hex) {
        if (!hex || hex === "off") {
          underglowMesh.visible = false;
          return;
        }
        underglowMesh.visible = true;
        underglowMat.color.set(hex);
        accentMat.color.set(hex);
      },
      setHeadlights(enabled, realSpots = false) {
        headlightCones.forEach((c) => {
          c.visible = !!enabled;
        });
        headlightSpots.forEach((s) => {
          s.visible = !!(enabled && realSpots);
        });
      },
      attachRivalLabel(name, gapColor = "#00f0ff") {
        if (rivalTag) root.remove(rivalTag.sprite);
        rivalTag = createRivalTagSprite(THREE, name, gapColor);
        root.add(rivalTag.sprite);
      },
      updateRivalLabel(name, gapText, visible = true) {
        if (!rivalTag) return;
        rivalTag.sprite.visible = !!visible;
        if (!visible) return;
        const { ctx, tex } = rivalTag;
        ctx.clearRect(0, 0, 256, 64);
        ctx.fillStyle = "rgba(4, 8, 22, 0.78)";
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(6, 8, 244, 48, 24);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 18px Orbitron, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${name} · ${gapText}`, 128, 32);
        tex.needsUpdate = true;
      },
      setCockpitView(inCockpit) {
        cockpitExteriorGroup.visible = !inCockpit;
      },
      setBraking(isBraking) {
        brakeLightMat.color.setHex(isBraking ? 0xff4868 : 0xaa0c28);
      },
      setGhostOpacity(opacity) {
        if (!ghostMat) {
          ghostMat = new THREE.MeshPhysicalMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: opacity,
            roughness: 0.15,
            metalness: 0.35,
            depthWrite: false,
          });
          root.traverse((node) => {
            if (node.isMesh && node !== contactShadow && node !== underglowMesh) {
              node.castShadow = false;
              node.receiveShadow = false;
              node.material = ghostMat;
            }
          });
          contactShadow.visible = false;
          underglowMesh.visible = true;
          underglowMat.color.set(0x38bdf8);
          underglowMat.opacity = Math.min(0.32, opacity * 0.8);
        }
        ghostMat.opacity = Math.max(0.05, Math.min(0.65, opacity));
        underglowMat.opacity = Math.max(0.03, Math.min(0.3, opacity * 0.7));
      },
      setNitro(active, timeSec) {
        nitroFlames.forEach((f, idx) => {
          f.visible = active;
          if (active) {
            const pulse = 0.9 + Math.sin(timeSec * 44 + idx) * 0.28;
            f.scale.set(1, 1, pulse * 1.65);
          }
        });
      },
      updateMotion(speedMs, steerAngle, dt, lastAccelMs = 0, isBraking = false, nitroActive = false) {
        const angularVel = speedMs / 0.375;
        spinMeshes.forEach((w) => {
          w.rotation.x -= angularVel * dt;
        });
        frontWheelPivots.forEach((p) => {
          p.rotation.y = steerAngle * 0.42;
        });
        steeringWheel.rotation.z = steerAngle * 1.6;

        // Thermal glowing brake discs (warms smoothly on >100km/h braking/hard turns, cools over ~2.5s)
        const speedAbs = Math.abs(speedMs);
        const cornerHeat = speedAbs > 36 && Math.abs(steerAngle) > 0.24 ? 0.22 : 0.0;
        if (isBraking && speedAbs > 27.8) {
          brakeHeat = Math.min(1.0, brakeHeat + dt * 1.85);
        } else {
          brakeHeat = Math.max(cornerHeat * 0.6, brakeHeat - dt * 0.40);
        }
        const rotorGlow = Math.min(0.9, brakeHeat * 0.9);
        const rHex = brakeHeat > 0.55 ? 0xff5a08 : 0x991b1b;
        rotorMats.forEach((rm) => {
          rm.emissive.setHex(rHex);
          rm.emissiveIntensity = rotorGlow;
        });

        // Car-Specific Active Aero Hinged Wings
        const dampAero = 1 - Math.exp(-9.0 * dt);
        if (activeWing) {
          if (isChiron) {
            const targetLift = isBraking && speedAbs > 28 ? 0.16 : speedAbs > 45 && !nitroActive ? 0.06 : 0.0;
            const targetPitch = isBraking && speedAbs > 28 ? 0.52 : nitroActive ? -0.04 : 0.04;
            wingCurrentLift += (targetLift - wingCurrentLift) * dampAero;
            wingCurrentPitch += (targetPitch - wingCurrentPitch) * dampAero;
            activeWing.position.y = chironWingBaseY + wingCurrentLift;
            activeWing.rotation.x = wingCurrentPitch;
          } else if (isRevuelto) {
            const cornerActive = Math.abs(steerAngle) > 0.18 && speedAbs > 28;
            const targetPitch = isBraking ? 0.42 : cornerActive ? 0.22 : nitroActive ? -0.05 : 0.03;
            wingCurrentPitch += (targetPitch - wingCurrentPitch) * dampAero;
            activeWing.rotation.x = wingCurrentPitch;
          } else if (sennaUpperFlap) {
            const targetFlap = isBraking ? 0.45 : nitroActive ? -0.105 : 0.18;
            wingCurrentPitch += (targetFlap - wingCurrentPitch) * dampAero;
            sennaUpperFlap.rotation.x = wingCurrentPitch;
          }
        }

        const targetPitch = Math.max(-0.042, Math.min(0.042, -lastAccelMs * 0.0009));
        const targetRoll = Math.max(
          -0.052,
          Math.min(0.052, -steerAngle * Math.min(1, speedAbs / 34) * 0.082)
        );
        const dampSusp = 1 - Math.exp(-9.5 * dt);
        chassis.rotation.x += (targetPitch - chassis.rotation.x) * dampSusp;
        chassis.rotation.z += (targetRoll - chassis.rotation.z) * dampSusp;
      },
    };

    if (THREE.GLTFLoader) {
      discoverAvailableGLBs().then((models) => {
        const url = models[spec.id];
        if (!url) return;
        const loader = new THREE.GLTFLoader();
        if (THREE.DRACOLoader) {
          const draco = new THREE.DRACOLoader();
          draco.setDecoderPath("/static/vendor/draco/");
          loader.setDRACOLoader(draco);
        }
        loader.load(
          url,
          (gltf) => {
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxHoriz = Math.max(size.x, size.z, 0.01);
            const scale = bodyLength / maxHoriz;
            model.scale.setScalar(scale);
            model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

            const detectedWheels = [];
            model.traverse((node) => {
              if (!node.isMesh) return;
              node.castShadow = true;
              node.receiveShadow = true;
              const n = (node.name || "").toLowerCase();
              if (n.includes("wheel") || n.includes("tire") || n.includes("rim")) {
                detectedWheels.push(node);
              } else if (n.includes("body") || n.includes("paint") || n.includes("chassis")) {
                node.userData.isBodyPaint = true;
                node.material = paintMat.clone();
              } else if (envMap && node.material) {
                node.material.envMap = envMap;
              }
            });

            centerBody.visible = false;
            cockpitExteriorGroup.visible = false;
            chassis.add(model);
            api._glbModel = model;
            if (detectedWheels.length >= 4) {
              spinMeshes = detectedWheels;
            }
          },
          undefined,
          () => {}
        );
      });
    }

    return api;
  }

  global.ApexCars = {
    CAR_SPECS,
    LEGACY_MAP,
    PAINT_PALETTE,
    UNDERGLOW_PALETTE,
    resolveCarSpec,
    buildHypercarMesh,
    discoverAvailableGLBs,
  };
})(window);

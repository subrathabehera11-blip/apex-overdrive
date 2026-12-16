/**
 * APEX OVERDRIVE — True Midnight Nightlife Worlds, Wet PBR Asphalt, Instanced Streetlights & Rain
 * Track A: MONACO HARBOR MIDNIGHT GP (Mediterranean Night Street Race, Luxury Yachts, Sodium Streetlights)
 * Track B: NEO-TOKYO MIDNIGHT EXPRESSWAY (Rain-Slicked Shuto Night Highway, Skyscrapers, Tunnel, Light Ribbons)
 */
(function (global) {
  "use strict";

  const TRACK_DEFS = {
    circuit: {
      id: "circuit",
      name: "DRIFT COAST TWILIGHT GP",
      subtitle: "Track A · Moody Blue-Hour Coastal Highway & Wet Circuit",
      description:
        "Rain-soaked twilight coastal highway featuring mirror-wet double-yellow asphalt, cliffside emerald pines, an illuminated bay skyline, suspension bridge silhouettes, and warm amber streetlights.",
      roadWidth: 26,
      laps: 2,
      skyColor: 0x050918,
      fogColor: 0x0a1024,
      accentHex: "#ffaa44",
      secondaryHex: "#00f0ff",
      isNight: true,
      hasRain: true,
      speedTrapU: 0.84,
      controlPoints: [
        [0, 0, 0],
        [0, 0, -180],
        [55, 1.4, -340],
        [200, 3.6, -415],
        [365, 2.8, -365],
        [475, 1.2, -230],
        [440, 0.2, -75],
        [470, 0.0, 65],
        [395, 0.0, 210],
        [215, 0.5, 160],
        [80, 0.0, 165],
        [0, 0.0, 95],
      ],
    },
    cyberpunk: {
      id: "cyberpunk",
      name: "NEO-TOKYO MIDNIGHT EXPRESSWAY",
      subtitle: "Track B · Rain-Slicked Street & Tunnel Highway",
      description:
        "Electric Shutoko midnight expressway featuring wet mirror-sheen puddles, cool LED highway lamps, lit skyscraper window grids, illuminated boulevard trees, pulsing tunnel ribs, and a cable-stayed skybridge.",
      roadWidth: 27,
      laps: 2,
      skyColor: 0x030510,
      fogColor: 0x050918,
      accentHex: "#00f0ff",
      secondaryHex: "#ff2a85",
      isNight: true,
      hasRain: true,
      speedTrapU: 0.82,
      controlPoints: [
        [0, 0, 0],
        [0, 0, -190],
        [45, 0, -370],
        [200, 0, -475],
        [385, 0, -405],
        [540, 2.2, -395],
        [595, 7.2, -255],
        [515, 11.5, -85],
        [475, 5.2, 70],
        [465, 1.0, 215],
        [325, 0, 285],
        [165, 0, 205],
        [35, 0, 160],
        [0, 0, 85],
      ],
    },
  };

  function createWetNightAsphaltTextures(THREE, isExpressway) {
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = 512;
    colorCanvas.height = 512;
    const cCtx = colorCanvas.getContext("2d");

    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = 512;
    roughCanvas.height = 512;
    const rCtx = roughCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = 512;
    bumpCanvas.height = 512;
    const bCtx = bumpCanvas.getContext("2d");

    // Deep damp night asphalt albedo (~40% darker so lane markings & reflections pop cleanly!)
    cCtx.fillStyle = isExpressway ? "#0b0f18" : "#121722";
    cCtx.fillRect(0, 0, 512, 512);

    // Medium drier aggregate shoulder roughness (0.42–0.50)
    rCtx.fillStyle = "#767676";
    rCtx.fillRect(0, 0, 512, 512);

    bCtx.fillStyle = "#808080";
    bCtx.fillRect(0, 0, 512, 512);

    // Fine aggregate speckle grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = isExpressway ? 14 + Math.floor(Math.random() * 18) : 20 + Math.floor(Math.random() * 20);
      cCtx.fillStyle = `rgb(${v},${v + 3},${v + 9})`;
      cCtx.fillRect(x, y, 2, 2);

      const bv = 95 + Math.floor(Math.random() * 72);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }

    // Damp tire-track grooves & rain puddle sheen (very low roughness 0.08..0.15 + darkened wet albedo!)
    [138, 256, 374].forEach((gx, idx) => {
      const w = idx === 1 ? 58 : 88;
      const grad = cCtx.createLinearGradient(gx - w * 0.5, 0, gx + w * 0.5, 0);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(0.5, "rgba(4,6,11,0.52)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      cCtx.fillStyle = grad;
      cCtx.fillRect(gx - w * 0.5, 0, w, 512);

      rCtx.fillStyle = isExpressway ? "#181818" : "#262626";
      rCtx.fillRect(gx - 28, 0, 56, 512);
      // Flatten bump slightly inside polished wheel tracks
      bCtx.fillStyle = "rgba(128,128,128,0.55)";
      bCtx.fillRect(gx - 24, 0, 48, 512);
    });

    const puddleCount = isExpressway ? 42 : 24;
    for (let i = 0; i < puddleCount; i++) {
      const px = 42 + Math.random() * 428;
      const py = Math.random() * 512;
      const rx = 24 + Math.random() * 48;
      const ry = 42 + Math.random() * 88;
      const rMax = Math.max(rx, ry);

      rCtx.save();
      rCtx.translate(px, py);
      rCtx.scale(rx / rMax, ry / rMax);
      const rg = rCtx.createRadialGradient(0, 0, rMax * 0.1, 0, 0, rMax);
      rg.addColorStop(0, "rgba(18, 18, 18, 0.72)");
      rg.addColorStop(0.55, "rgba(24, 24, 24, 0.35)");
      rg.addColorStop(1, "rgba(24, 24, 24, 0.0)");
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.arc(0, 0, rMax, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();

      cCtx.save();
      cCtx.translate(px, py);
      cCtx.scale(rx / rMax, ry / rMax);
      const cg = cCtx.createRadialGradient(0, 0, rMax * 0.1, 0, 0, rMax);
      cg.addColorStop(0, "rgba(4, 6, 12, 0.34)");
      cg.addColorStop(0.6, "rgba(4, 6, 12, 0.12)");
      cg.addColorStop(1, "rgba(4, 6, 12, 0.0)");
      cCtx.fillStyle = cg;
      cCtx.beginPath();
      cCtx.arc(0, 0, rMax, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.restore();
    }

    // Road Markings: Mirror-Wet Highway Double-Yellow Center + Crisp White Edge & Lane Dashes
    if (isExpressway) {
      for (let y = 0; y < 512; y += 32) {
        const alt = ((y / 32) % 2) === 0;
        cCtx.fillStyle = alt ? "#0ea5e9" : "#1e293b";
        cCtx.fillRect(2, y, 16, 32);
        cCtx.fillRect(494, y, 16, 32);
      }
    } else {
      for (let y = 0; y < 512; y += 32) {
        const isRed = ((y / 32) % 2) === 0;
        cCtx.fillStyle = isRed ? "#dc2626" : "#cbd5e1";
        cCtx.fillRect(2, y, 18, 32);
        cCtx.fillRect(492, y, 18, 32);

        bCtx.fillStyle = isRed ? "#dcdcdc" : "#5a5a5a";
        bCtx.fillRect(2, y, 18, 32);
        bCtx.fillRect(492, y, 18, 32);
      }
    }
    // Crisp white edge lines
    cCtx.fillStyle = "rgba(241, 245, 249, 0.84)";
    cCtx.fillRect(24, 0, 5, 512);
    cCtx.fillRect(483, 0, 5, 512);
    // Double-Yellow center divider lines (Drift Coast & Shutoko signature)
    cCtx.fillStyle = "rgba(251, 191, 36, 0.88)";
    cCtx.fillRect(248, 0, 4, 512);
    cCtx.fillRect(258, 0, 4, 512);
    // Crisp white dashed lane dividers
    cCtx.fillStyle = "rgba(226, 232, 240, 0.56)";
    for (let y = 0; y < 512; y += 64) {
      cCtx.fillRect(138, y, 4, 30);
      cCtx.fillRect(368, y, 4, 30);
    }

    const setupTex = (canvas, repeatY) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, repeatY);
      tex.anisotropy = 4;
      return tex;
    };

    return {
      map: setupTex(colorCanvas, 90),
      roughnessMap: setupTex(roughCanvas, 90),
      bumpMap: setupTex(bumpCanvas, 90),
    };
  }

  function createBarrierTextures(THREE, isExpressway) {
    const armcoCanvas = document.createElement("canvas");
    armcoCanvas.width = 256;
    armcoCanvas.height = 128;
    const aCtx = armcoCanvas.getContext("2d");
    aCtx.fillStyle = isExpressway ? "#1e293b" : "#475569";
    aCtx.fillRect(0, 0, 256, 128);
    [22, 48, 74, 100].forEach((y, i) => {
      aCtx.fillStyle = i % 2 === 0 ? (isExpressway ? "#334155" : "#94a3b8") : "#1e293b";
      aCtx.fillRect(0, y, 256, 10);
    });
    for (let x = 0; x < 256; x += 64) {
      aCtx.fillStyle = "#0f172a";
      aCtx.fillRect(x, 0, 7, 128);
    }
    const armcoTex = new THREE.CanvasTexture(armcoCanvas);
    armcoTex.wrapS = THREE.RepeatWrapping;
    armcoTex.wrapT = THREE.ClampToEdgeWrapping;
    armcoTex.repeat.set(70, 1);

    const wallCanvas = document.createElement("canvas");
    wallCanvas.width = 256;
    wallCanvas.height = 128;
    const wCtx = wallCanvas.getContext("2d");
    wCtx.fillStyle = isExpressway ? "#151c2c" : "#3a2417";
    wCtx.fillRect(0, 0, 256, 128);
    if (!isExpressway) {
      wCtx.fillStyle = "#523320";
      wCtx.fillRect(0, 0, 256, 12);
    }
    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.ClampToEdgeWrapping;
    wallTex.repeat.set(60, 1);

    return { armcoTex, wallTex };
  }

  function createNightFacadeTexture(THREE, palette, bgHex = "#070a14") {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 256);

    for (let y = 10; y < 246; y += 14) {
      for (let x = 8; x < 120; x += 14) {
        if (Math.random() < 0.58) {
          ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
          ctx.globalAlpha = 0.55 + Math.random() * 0.45;
          ctx.fillRect(x, y, 9, 7);
        }
      }
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createMidnightSkyTexture(THREE, isExpressway) {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (isExpressway) {
      grad.addColorStop(0.0, "#010208");
      grad.addColorStop(0.36, "#060b1f");
      grad.addColorStop(0.48, "#180b2d");
      grad.addColorStop(0.55, "#0b2547");
      grad.addColorStop(0.64, "#030612");
      grad.addColorStop(1.0, "#030612");
    } else {
      // Drift Coast Blue-Hour Twilight: slate-violet storm clouds + warm peach-amber horizon glow
      grad.addColorStop(0.0, "#030614");
      grad.addColorStop(0.32, "#0d1633");
      grad.addColorStop(0.47, "#241e3c");
      grad.addColorStop(0.54, "#7a3b2a");
      grad.addColorStop(0.58, "#3e2629");
      grad.addColorStop(0.65, "#040814");
      grad.addColorStop(1.0, "#040814");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 512);

    // Subtle stormy atmospheric cloud bands in upper-mid horizon
    for (let i = 0; i < 48; i++) {
      const cx = Math.random() * 2048;
      const cy = 110 + Math.random() * 145;
      const w = 140 + Math.random() * 260;
      const h = 10 + Math.random() * 20;
      ctx.fillStyle = isExpressway ? "rgba(18, 28, 60, 0.24)" : "rgba(42, 34, 62, 0.26)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(226, 238, 255, 0.45)";
    for (let i = 0; i < 320; i++) {
      const sz = Math.random() < 0.14 ? 2 : 1;
      ctx.fillRect(Math.random() * 2048, Math.random() * 195, sz, sz);
    }

    return new THREE.CanvasTexture(canvas);
  }

  function createVolumetricConeTexture(THREE) {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, "rgba(255, 255, 255, 0.36)");
    grad.addColorStop(0.32, "rgba(255, 255, 255, 0.10)");
    grad.addColorStop(0.75, "rgba(255, 255, 255, 0.02)");
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    return new THREE.CanvasTexture(canvas);
  }

  function createPoolDecalTexture(THREE) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 118);
    grad.addColorStop(0.0, "rgba(255, 255, 255, 0.42)");
    grad.addColorStop(0.26, "rgba(255, 255, 255, 0.15)");
    grad.addColorStop(0.58, "rgba(255, 255, 255, 0.03)");
    grad.addColorStop(0.85, "rgba(255, 255, 255, 0.0)");
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }

  function createBillboardTexture(THREE, text, bg, fg) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 176);
    ctx.fillStyle = fg;
    ctx.font = "bold 44px Orbitron, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 98);
    return new THREE.CanvasTexture(canvas);
  }

  function createStorefrontSignTexture(THREE, title, subtitle, bg, borderCol, titleCol, subCol) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 256);

    // Subtle brushed architectural gradient sheen
    const grad = ctx.createLinearGradient(0, 0, 1024, 256);
    grad.addColorStop(0, "rgba(255,255,255,0.06)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.0)");
    grad.addColorStop(1, "rgba(255,255,255,0.05)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = titleCol;
    if (subtitle) {
      ctx.font = "900 92px Orbitron, Segoe UI, Arial, sans-serif";
      ctx.fillText(title, 512, 104, 940);
      ctx.fillStyle = subCol || borderCol;
      ctx.font = "700 34px Orbitron, Segoe UI, Arial, sans-serif";
      ctx.fillText(subtitle, 512, 186, 900);
    } else {
      const fontSize = title.length > 18 ? 60 : 78;
      ctx.font = `900 ${fontSize}px Orbitron, Segoe UI, Arial, sans-serif`;
      ctx.fillText(title, 512, 128, 950);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  function buildPermanentRoadsideLandmarks(THREE, samples, SAMPLE_COUNT, halfW, isExpressway, isClearOfTrack) {
    const landmarkGroup = new THREE.Group();
    const reserved = [];

    const spots = isExpressway
      ? [
          { type: "dood", u: 0.125, side: 1 },
          { type: "buti", u: 0.48, side: -1 },
          { type: "bakliwal", u: 0.875, side: 1 },
        ]
      : [
          { type: "dood", u: 0.055, side: 1 },
          { type: "buti", u: 0.48, side: -1 },
          { type: "bakliwal", u: 0.875, side: 1 },
        ];

    const metalDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.68 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82, metalness: 0.12 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.24, metalness: 0.84 });

    for (const spot of spots) {
      const idx = Math.floor(((spot.u % 1) + 1) % 1 * SAMPLE_COUNT) % SAMPLE_COUNT;
      const s = samples[idx];
      const latDist = halfW + 11.4;
      const pos = s.pos.clone().addScaledVector(s.right, spot.side * latDist);
      if (!isClearOfTrack(pos.x, pos.z, halfW + 9.4, 16)) continue;

      reserved.push({ x: pos.x, z: pos.z, r: 19 });

      const aimX = s.pos.x - s.tan.x * 16;
      const aimZ = s.pos.z - s.tan.z * 16;
      const facingYaw = Math.atan2(aimX - pos.x, aimZ - pos.z);

      const unit = new THREE.Group();
      unit.position.set(pos.x, s.pos.y - 0.12, pos.z);
      unit.rotation.y = facingYaw;

      if (spot.type === "dood") {
        // 1. DOOD FACTORY — Modern industrial dairy building with brushed silos & crisp fascia sign
        const plaza = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.25, 13.0), concreteMat);
        plaza.position.set(0, 0.12, 0.8);
        unit.add(plaza);

        const body = new THREE.Mesh(new THREE.BoxGeometry(17.2, 8.2, 10.0), metalDark);
        body.position.set(0, 4.1, 0);
        unit.add(body);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.38, 10.2), steelMat);
        stripe.position.set(0, 5.7, 0);
        unit.add(stripe);

        const glassMat = new THREE.MeshStandardMaterial({
          color: 0x1e3a5f,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.42,
          roughness: 0.16,
          metalness: 0.45,
        });
        const glassBay = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.3, 0.24), glassMat);
        glassBay.position.set(0, 2.3, 5.05);
        unit.add(glassBay);

        const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.35, 2.8), steelMat);
        canopy.position.set(0, 4.45, 6.2);
        unit.add(canopy);

        // Twin stainless dairy silos on left rooftop wing
        [-5.6, -2.5].forEach((sx) => {
          const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.0, 14), steelMat);
          silo.position.set(sx, 10.1, -1.4);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 0.65, 14), steelMat);
          cap.position.set(sx, 12.4, -1.4);
          unit.add(silo, cap);
        });

        const signTex = createStorefrontSignTexture(
          THREE,
          "DOOD FACTORY",
          "PURE DAIRY & COLD CHAIN",
          "#071224",
          "#38bdf8",
          "#f8fafc",
          "#7dd3fc"
        );
        const signMat = new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.72,
          roughness: 0.35,
          metalness: 0.1,
        });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.4, 0.38), signMat);
        sign.position.set(0, 7.6, 5.22);
        unit.add(sign);
      } else if (spot.type === "buti") {
        // 2. BUTI (Boutique) — Sleek designer storefront with warm display bays & champagne gold trim
        const plaza = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.25, 12.2), concreteMat);
        plaza.position.set(0, 0.12, 0.8);
        unit.add(plaza);

        const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x0b0f1b, roughness: 0.28, metalness: 0.55 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(14.5, 8.0, 9.6), obsidianMat);
        body.position.set(0, 4.0, 0);
        unit.add(body);

        [-6.9, 0, 6.9].forEach((px) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 8.1, 0.45), goldTrimMat);
          pillar.position.set(px, 4.05, 4.82);
          unit.add(pillar);
        });

        const winMat = new THREE.MeshStandardMaterial({
          color: 0x2b1d0e,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.44,
          roughness: 0.14,
          metalness: 0.35,
        });
        [-3.4, 3.4].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.8, 0.22), winMat);
          win.position.set(wx, 2.35, 4.86);
          unit.add(win);
        });

        const awning = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.28, 2.4), goldTrimMat);
        awning.position.set(0, 4.65, 5.9);
        unit.add(awning);

        const signTex = createStorefrontSignTexture(
          THREE,
          "BUTI",
          "B O U T I Q U E",
          "#090b14",
          "#d4a373",
          "#fef3c7",
          "#fbbf24"
        );
        const signMat = new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.72,
          roughness: 0.32,
          metalness: 0.15,
        });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(13.8, 3.5, 0.38), signMat);
        sign.position.set(0, 7.2, 5.02);
        unit.add(sign);
      } else {
        // 3. BAKLIWAL STUDY INSTITUTION — Multi-story modern academic institute with lit classrooms & canopy
        const plaza = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.25, 13.6), concreteMat);
        plaza.position.set(0, 0.12, 1.0);
        unit.add(plaza);

        const instWinTex = createNightFacadeTexture(THREE, ["#fef3c7", "#38bdf8", "#e0f2fe", "#fde68a"], "#0d162b");
        const campusMat = new THREE.MeshStandardMaterial({
          map: instWinTex,
          emissiveMap: instWinTex,
          emissive: 0xfff8e7,
          emissiveIntensity: 0.54,
          roughness: 0.35,
          metalness: 0.38,
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(20.0, 12.2, 10.6), campusMat);
        body.position.set(0, 6.1, 0);
        unit.add(body);

        const finMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 });
        [-9.6, 9.6].forEach((fx) => {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 12.4, 1.1), finMat);
          fin.position.set(fx, 6.2, 5.25);
          unit.add(fin);
        });

        const lobbyMat = new THREE.MeshStandardMaterial({
          color: 0x1e3a5f,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.4,
          roughness: 0.16,
        });
        const lobby = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.4, 0.3), lobbyMat);
        lobby.position.set(0, 1.85, 5.36);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.42, 3.6), metalDark);
        canopy.position.set(0, 4.1, 6.9);
        const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 3.7), finMat);
        canopyTrim.position.set(0, 4.32, 6.9);
        [-4.5, 4.5].forEach((cx) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.0, 8), steelMat);
          col.position.set(cx, 2.0, 8.2);
          unit.add(col);
        });
        unit.add(lobby, canopy, canopyTrim);

        const signTex = createStorefrontSignTexture(
          THREE,
          "BAKLIWAL STUDY INSTITUTION",
          "MATHEMATICS & SCIENCE EXCELLENCE",
          "#061024",
          "#38bdf8",
          "#ffffff",
          "#7dd3fc"
        );
        const signMat = new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.74,
          roughness: 0.32,
          metalness: 0.1,
        });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(19.2, 3.8, 0.42), signMat);
        sign.position.set(0, 10.9, 5.52);
        unit.add(sign);
      }

      landmarkGroup.add(unit);
    }

    return { landmarkGroup, reserved };
  }

  function createCollectibleStarMesh(THREE) {
    const group = new THREE.Group();

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd84d,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.25,
      metalness: 0.9,
      roughness: 0.14,
      toneMapped: false,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      toneMapped: false,
    });

    const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
    starA.scale.set(1.0, 1.35, 0.45);
    const starB = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
    starB.scale.set(1.35, 0.85, 0.45);
    starB.rotation.z = Math.PI / 4;
    const starC = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
    starC.scale.set(1.35, 0.85, 0.45);
    starC.rotation.z = -Math.PI / 4;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), coreMat);

    const starBody = new THREE.Group();
    starBody.add(starA, starB, starC, core);
    group.add(starBody);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.065, 8, 28), ringMat);
    group.add(auraRing);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.95, 16, 12, 1, true), beamMat);
    beam.position.y = 7.4;
    group.add(beam);

    return { group, starBody, auraRing, beam };
  }

  function buildTrack(THREE, trackId, quality = "high", envMap = null) {
    const def = TRACK_DEFS[trackId] || TRACK_DEFS.circuit;
    const isExpressway = def.id === "cyberpunk";
    const group = new THREE.Group();

    const pts = def.controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.45);
    const totalLength = curve.getLength();

    const SAMPLE_COUNT = 600;
    const samples = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const u = i / SAMPLE_COUNT;
      const pos = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const normal = new THREE.Vector3().crossVectors(right, tan).normalize();
      samples.push({ u, pos, tan, right, normal });
    }

    // Midnight Starry Sky Dome (NEVER washed out!)
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(1280, 32, 20),
      new THREE.MeshBasicMaterial({
        map: createMidnightSkyTexture(THREE, isExpressway),
        side: THREE.BackSide,
        fog: false,
      })
    );
    skyDome.position.set(190, 0, -160);
    group.add(skyDome);

    // Road Ribbon + Wet PBR Materials + Armco Guardrails
    const halfW = def.roadWidth * 0.5;
    const roadPositions = [];
    const roadNormals = [];
    const roadUvs = [];
    const roadIndices = [];

    const leftWallPositions = [];
    const leftWallUvs = [];
    const leftWallIndices = [];
    const rightWallPositions = [];
    const rightWallUvs = [];
    const rightWallIndices = [];

    const leftRailH = 1.05;
    const rightRailH = isExpressway ? 1.15 : 1.55;
    const wallOffset = halfW + 0.65;

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const vCoord = i / SAMPLE_COUNT;

      const leftPt = s.pos.clone().addScaledVector(s.right, -halfW);
      const rightPt = s.pos.clone().addScaledVector(s.right, halfW);

      roadPositions.push(leftPt.x, leftPt.y + 0.02, leftPt.z);
      roadPositions.push(rightPt.x, rightPt.y + 0.02, rightPt.z);
      roadNormals.push(s.normal.x, s.normal.y, s.normal.z, s.normal.x, s.normal.y, s.normal.z);
      roadUvs.push(0, vCoord, 1, vCoord);

      const lwBase = s.pos.clone().addScaledVector(s.right, -wallOffset);
      const rwBase = s.pos.clone().addScaledVector(s.right, wallOffset);
      leftWallPositions.push(lwBase.x, lwBase.y, lwBase.z);
      leftWallPositions.push(lwBase.x, lwBase.y + leftRailH, lwBase.z);
      leftWallUvs.push(vCoord, 0, vCoord, 1);

      rightWallPositions.push(rwBase.x, rwBase.y, rwBase.z);
      rightWallPositions.push(rwBase.x, rwBase.y + rightRailH, rwBase.z);
      rightWallUvs.push(vCoord, 0, vCoord, 1);

      if (i < SAMPLE_COUNT) {
        const b = i * 2;
        roadIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        leftWallIndices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        rightWallIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute("normal", new THREE.Float32BufferAttribute(roadNormals, 3));
    roadGeo.setAttribute("uv", new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);

    const pbr = createWetNightAsphaltTextures(THREE, isExpressway);
    const roadMat =
      quality === "low"
        ? new THREE.MeshStandardMaterial({
            map: pbr.map,
            roughness: 0.44,
            metalness: 0.16,
          })
        : new THREE.MeshStandardMaterial({
            map: pbr.map,
            roughnessMap: pbr.roughnessMap,
            bumpMap: pbr.bumpMap,
            bumpScale: 0.028,
            roughness: 0.72,
            metalness: 0.34,
            envMapIntensity: isExpressway ? 2.15 : 1.9,
          });
    if (envMap && quality !== "low") roadMat.envMap = envMap;

    // On High/Ultra, add vertical-stretched twilight/city wet-mirror sheen in puddles!
    if (quality === "high" || quality === "ultra") {
      roadMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          `
          #ifdef USE_ROUGHNESSMAP
            float wetSmooth = clamp(1.0 - texelRoughness.g * 1.45, 0.0, 1.0);
            vec3 viewDir = normalize(vViewPosition);
            float fresnelWet = pow(1.0 - clamp(abs(dot(normal, viewDir)), 0.0, 1.0), 3.0);
            vec3 skyTint = mix(vec3(0.08, 0.16, 0.32), vec3(0.45, 0.22, 0.16), fresnelWet);
            gl_FragColor.rgb += skyTint * wetSmooth * fresnelWet * 0.28;
          #endif
          #include <dithering_fragment>
          `
        );
      };
    }

    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    const wallTexSet = createBarrierTextures(THREE, isExpressway);
    const lwMat = new THREE.MeshStandardMaterial({
      map: wallTexSet.armcoTex,
      roughness: 0.42,
      metalness: 0.65,
      side: THREE.DoubleSide,
      envMap,
    });
    const rwMat = new THREE.MeshStandardMaterial({
      map: wallTexSet.armcoTex,
      roughness: 0.42,
      metalness: 0.65,
      side: THREE.DoubleSide,
      envMap,
    });

    const lwGeo = new THREE.BufferGeometry();
    lwGeo.setAttribute("position", new THREE.Float32BufferAttribute(leftWallPositions, 3));
    lwGeo.setAttribute("uv", new THREE.Float32BufferAttribute(leftWallUvs, 2));
    lwGeo.setIndex(leftWallIndices);
    lwGeo.computeVertexNormals();
    group.add(new THREE.Mesh(lwGeo, lwMat));

    const rwGeo = new THREE.BufferGeometry();
    rwGeo.setAttribute("position", new THREE.Float32BufferAttribute(rightWallPositions, 3));
    rwGeo.setAttribute("uv", new THREE.Float32BufferAttribute(rightWallUvs, 2));
    rwGeo.setIndex(rightWallIndices);
    rwGeo.computeVertexNormals();
    group.add(new THREE.Mesh(rwGeo, rwMat));

    // Instanced Cat's-Eye Reflective Lane Studs down lane dividers
    const studStep = 8;
    const studCount = Math.floor(SAMPLE_COUNT / studStep) * 2;
    const studGeo = new THREE.BoxGeometry(0.18, 0.045, 0.26);
    const studMat = new THREE.MeshBasicMaterial({
      color: isExpressway ? 0x00f0ff : 0xffb84d,
      toneMapped: false,
    });
    const studInst = new THREE.InstancedMesh(studGeo, studMat, studCount);
    const dummy = new THREE.Object3D();
    let sIdx = 0;
    for (let i = 0; i < SAMPLE_COUNT; i += studStep) {
      const s = samples[i];
      const yaw = Math.atan2(-s.tan.x, -s.tan.z);
      [-halfW * 0.38, halfW * 0.38].forEach((lat) => {
        if (sIdx >= studCount) return;
        const p = s.pos.clone().addScaledVector(s.right, lat);
        dummy.position.set(p.x, p.y + 0.03, p.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        studInst.setMatrixAt(sIdx++, dummy.matrix);
      });
    }
    studInst.instanceMatrix.needsUpdate = true;
    group.add(studInst);

    // Midnight Ground / Harbor Water Plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: isExpressway ? 0x040712 : 0x040b18,
        roughness: isExpressway ? 0.85 : 0.25,
        metalness: isExpressway ? 0.15 : 0.72,
        envMap,
      })
    );
    ground.position.set(265, -0.35, -100);
    ground.receiveShadow = false;
    group.add(ground);

    // ==================== STREETLIGHTS EVERYWHERE (60 FPS INSTANCED RIG) ====================
    // Placed every ~24m on BOTH sides with ultra-subtle cones & ground pools + rolling PointLights!
    const lampStep = 9;
    const lampPositions = [];
    for (let i = 4; i < SAMPLE_COUNT; i += lampStep) {
      const s = samples[i];
      if (isExpressway && s.u > 0.025 && s.u < 0.095) continue; // inside tunnel uses ceiling strips
      const yaw = Math.atan2(-s.tan.x, -s.tan.z);
      [-1, 1].forEach((side) => {
        const poleBase = s.pos.clone().addScaledVector(s.right, side * (halfW + 1.65));
        const armTip = s.pos.clone().addScaledVector(s.right, side * (halfW - 0.55));
        lampPositions.push({
          poleBase,
          armTip,
          yaw,
          side,
          u: s.u,
          lightPos: { x: armTip.x, y: s.pos.y + 5.8, z: armTip.z },
          colorHex: isExpressway ? (side > 0 ? 0x99e6ff : 0x67e8f9) : 0xffaa44,
        });
      });
    }

    if (lampPositions.length > 0) {
      const count = lampPositions.length;
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.28 });
      const bulbMat = new THREE.MeshBasicMaterial({
        color: isExpressway ? 0xbbeeff : 0xffbd6b,
        toneMapped: false,
      });
      const coneMat = new THREE.MeshBasicMaterial({
        map: createVolumetricConeTexture(THREE),
        color: isExpressway ? 0x7dd3fc : 0xffa940,
        transparent: true,
        opacity: 0.025,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const poolMat = new THREE.MeshBasicMaterial({
        map: createPoolDecalTexture(THREE),
        color: isExpressway ? 0x38bdf8 : 0xff9f38,
        transparent: true,
        opacity: 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const poleInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 6.4, 0.24), poleMat, count);
      const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.18, 0.22), poleMat, count);
      const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.14, 0.42), bulbMat, count);
      const coneInst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 5.6, 12, 1, true), coneMat, count);
      const poolInst = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(7.2, 7.2).rotateX(-Math.PI / 2),
        poolMat,
        count
      );

      lampPositions.forEach((lp, idx) => {
        // Pole
        dummy.position.set(lp.poleBase.x, lp.poleBase.y + 3.2, lp.poleBase.z);
        dummy.rotation.set(0, lp.yaw, 0);
        dummy.updateMatrix();
        poleInst.setMatrixAt(idx, dummy.matrix);

        // Overhanging cobra arm reaching cleanly over road shoulder
        const armMidX = (lp.poleBase.x + lp.armTip.x) * 0.5;
        const armMidZ = (lp.poleBase.z + lp.armTip.z) * 0.5;
        dummy.position.set(armMidX, lp.poleBase.y + 6.3, armMidZ);
        dummy.rotation.set(0, lp.yaw, 0);
        dummy.updateMatrix();
        armInst.setMatrixAt(idx, dummy.matrix);

        // Emissive lamp fixture
        dummy.position.set(lp.armTip.x, lp.poleBase.y + 6.18, lp.armTip.z);
        dummy.rotation.set(0, lp.yaw, 0);
        dummy.updateMatrix();
        bulbInst.setMatrixAt(idx, dummy.matrix);

        // Additive volumetric night mist cone
        dummy.position.set(lp.armTip.x, lp.poleBase.y + 3.0, lp.armTip.z);
        dummy.rotation.set(0, lp.yaw, 0);
        dummy.updateMatrix();
        coneInst.setMatrixAt(idx, dummy.matrix);

        // Glowing asphalt pool decal directly under lamp
        dummy.position.set(lp.armTip.x, lp.poleBase.y + 0.045, lp.armTip.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        poolInst.setMatrixAt(idx, dummy.matrix);
      });

      [poleInst, armInst, bulbInst, coneInst, poolInst].forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
        group.add(im);
      });
    }

    // Reactive Sector Gantries + F1 5-Light Start Pod + Speed Trap Arch
    const sectorGantries = [];
    const startLightPods = [];
    let speedTrapFlashTimer = 0;
    let speedTrapNeonMat = null;

    const addGantry = (u, colorHex, labelText, kind = "sector") => {
      const isStart = kind === "start";
      const isTrap = kind === "trap";
      const idx = Math.floor(u * SAMPLE_COUNT) % SAMPLE_COUNT;
      const s = samples[idx];
      const gantry = new THREE.Group();
      gantry.position.copy(s.pos);
      gantry.rotation.y = Math.atan2(-s.tan.x, -s.tan.z);

      const pillarMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.85,
        roughness: 0.25,
      });
      const neonMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        toneMapped: false,
      });
      if (isTrap) speedTrapNeonMat = neonMat;

      [-halfW - 1.35, halfW + 1.35].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 8.6, 1.5), pillarMat);
        pillar.position.set(px, 4.3, 0);
        gantry.add(pillar);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.0, 1.56), neonMat);
        strip.position.set(px, 4.3, 0);
        gantry.add(strip);
      });

      const bannerTex = createBillboardTexture(THREE, labelText, "#050918", colorHex);
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(def.roadWidth + 3.6, 2.4, 1.1),
        new THREE.MeshBasicMaterial({ map: bannerTex, toneMapped: false })
      );
      header.position.set(0, 8.0, 0);
      gantry.add(header);

      if (isStart) {
        // F1 Overhead 5-Light Starting Pod Bar
        const podHousing = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.35, 0.9), pillarMat);
        podHousing.position.set(0, 6.0, -0.35);
        gantry.add(podHousing);
        const podGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 16).rotateX(Math.PI / 2);
        [-3.4, -1.7, 0, 1.7, 3.4].forEach((lx) => {
          const pMat = new THREE.MeshBasicMaterial({ color: 0x260810, toneMapped: false });
          const pod = new THREE.Mesh(podGeo, pMat);
          pod.position.set(lx, 6.0, 0.08);
          gantry.add(pod);
          startLightPods.push(pMat);
        });
      }

      const floorStrip = new THREE.Mesh(
        new THREE.BoxGeometry(def.roadWidth - 0.6, 0.05, isStart ? 2.2 : 1.05),
        new THREE.MeshBasicMaterial({
          color: isStart ? 0xffffff : new THREE.Color(colorHex),
          transparent: true,
          opacity: isStart ? 0.88 : isTrap ? 0.62 : 0.78,
          toneMapped: false,
        })
      );
      floorStrip.position.set(0, 0.04, 0);
      gantry.add(floorStrip);

      const rippleMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.0,
        toneMapped: false,
      });
      const rippleRing = new THREE.Mesh(
        new THREE.TorusGeometry(def.roadWidth * 0.45, 0.24, 8, 36),
        rippleMat
      );
      rippleRing.position.set(0, 3.8, 0);
      rippleRing.visible = false;
      gantry.add(rippleRing);

      group.add(gantry);
      if (!isStart && !isTrap) {
        sectorGantries.push({ neonMat, rippleRing, rippleMat, flashTimer: 0 });
      }
    };

    addGantry(0, isExpressway ? "#00f0ff" : "#fbbf24", "APEX START // FINISH", "start");
    addGantry(0.66, "#a855f7", "MATH GATE 1 · SECTOR 1", "sector");
    addGantry(0.33, "#00f0ff", "MATH GATE 2 · SECTOR 2", "sector");
    addGantry(0.92, "#ff2a85", "FINAL MATH GATE", "sector");
    addGantry(def.speedTrapU || 0.82, "#38bdf8", "SPEED TRAP · RADAR", "trap");

    function setStartLights(litCount) {
      for (let i = 0; i < startLightPods.length; i++) {
        startLightPods[i].color.setHex(i < litCount ? 0xff1e3c : 0x260810);
      }
    }

    function triggerSpeedTrapFlash() {
      speedTrapFlashTimer = 1.0;
    }

    // Helper to guarantee props, buildings & trees NEVER overlap another curve/loop or Math Gate!
    const gatePositions = [
      samples[0].pos,
      samples[Math.floor(0.66 * SAMPLE_COUNT)].pos,
      samples[Math.floor(0.33 * SAMPLE_COUNT)].pos,
      samples[Math.floor(0.92 * SAMPLE_COUNT)].pos,
    ];
    function isClearOfTrack(wx, wz, minClearance, gateClearance = 12) {
      const minSq = minClearance * minClearance;
      for (let i = 0; i < SAMPLE_COUNT; i += 3) {
        const sp = samples[i].pos;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        if (dx * dx + dz * dz < minSq) return false;
      }
      if (gateClearance > 0) {
        const gSq = gateClearance * gateClearance;
        for (const gp of gatePositions) {
          const dx = wx - gp.x;
          const dz = wz - gp.z;
          if (dx * dx + dz * dz < gSq) return false;
        }
      }
      return true;
    }

    // Dynamic Curvature-Driven Corner Digital Chevron Billboards (>>> / <<<)
    const chevronGroups = [];
    const chevronUs = [];
    const curvs = new Float32Array(SAMPLE_COUNT);
    const segLenApprox = totalLength / SAMPLE_COUNT;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const sp = samples[(i - 4 + SAMPLE_COUNT) % SAMPLE_COUNT];
      const sc = samples[i];
      const sn = samples[(i + 4) % SAMPLE_COUNT];
      const dot = Math.max(-1, Math.min(1, sp.tan.x * sn.tan.x + sp.tan.z * sn.tan.z));
      const ang = Math.acos(dot);
      curvs[i] = ang / (8 * segLenApprox);
      if (i >= 18 && i < SAMPLE_COUNT - 18 && i % 4 === 0 && ang > 0.12) {
        const crossY = sp.tan.x * sn.tan.z - sp.tan.z * sn.tan.x;
        const outerSide = crossY >= 0 ? -1 : 1;
        const tooClose = chevronUs.some((c) => Math.abs(c.u - sc.u) < 0.015);
        if (!tooClose) {
          chevronUs.push({ u: sc.u, side: outerSide, turnRight: crossY > 0, sample: sc });
        }
      }
    }
    const chevronTexRight = createBillboardTexture(THREE, ">>>", "#040814", "#00f0ff");
    const chevronTexLeft = createBillboardTexture(THREE, "<<<", "#0a0418", "#ff2a85");
    chevronUs.forEach((ch, idx) => {
      const s = ch.sample;
      const cMat = new THREE.MeshBasicMaterial({
        map: ch.turnRight ? chevronTexRight : chevronTexLeft,
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      });
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.24), cMat);
      const bPos = s.pos.clone().addScaledVector(s.right, ch.side * (halfW + 2.3));
      board.position.set(bPos.x, s.pos.y + 2.25, bPos.z);
      board.rotation.y = Math.atan2(-s.tan.x, -s.tan.z);
      group.add(board);
      chevronGroups.push({ mat: cMat, phase: idx % 3 });
    });

    // Dynamic Curvature-Computed Racing Line Ribbon (Zero Z-fighting via polygonOffset!)
    const lineHalfW = 0.72;
    const linePos = [];
    const lineColors = [];
    const lineIndices = [];
    const lineSafeSpeeds = new Float32Array(SAMPLE_COUNT);
    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const idx = i % SAMPLE_COUNT;
      const s = samples[idx];
      const sp = samples[(idx - 6 + SAMPLE_COUNT) % SAMPLE_COUNT];
      const sn = samples[(idx + 6) % SAMPLE_COUNT];
      const crossY = sp.tan.x * sn.tan.z - sp.tan.z * sn.tan.x;
      const cVal = Math.max(curvs[idx], curvs[(idx + 6) % SAMPLE_COUNT], curvs[(idx + 12) % SAMPLE_COUNT]);
      lineSafeSpeeds[idx] = cVal > 0.0018 ? Math.min(115, Math.sqrt(18.5 / cVal)) : 120;
      const apexLat = Math.max(-halfW * 0.34, Math.min(halfW * 0.34, crossY * -11.5));
      const lp = s.pos.clone().addScaledVector(s.right, apexLat);
      linePos.push(lp.x - s.right.x * lineHalfW, lp.y + 0.045, lp.z - s.right.z * lineHalfW);
      linePos.push(lp.x + s.right.x * lineHalfW, lp.y + 0.045, lp.z + s.right.z * lineHalfW);
      lineColors.push(0.22, 0.74, 0.97, 0.22, 0.74, 0.97);
      if (i < SAMPLE_COUNT) {
        const b = i * 2;
        lineIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));
    const lineColorAttr = new THREE.Float32BufferAttribute(lineColors, 3);
    lineGeo.setAttribute("color", lineColorAttr);
    lineGeo.setIndex(lineIndices);
    const racingLineMesh = new THREE.Mesh(
      lineGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    group.add(racingLineMesh);

    function updateRacingLine(playerSpeedMs, showLine) {
      racingLineMesh.visible = !!showLine;
      if (!showLine) return;
      const spd = Math.abs(playerSpeedMs || 0);
      for (let i = 0; i <= SAMPLE_COUNT; i++) {
        const idx = i % SAMPLE_COUNT;
        const safe = lineSafeSpeeds[idx];
        let r = 0.06, g = 0.65, b = 0.96; // translucent cyan = flat-out
        if (spd > safe + 10) {
          r = 0.94; g = 0.26; b = 0.26; // crimson = brake before apex
        } else if (spd > safe - 4 && safe < 105) {
          r = 0.96; g = 0.62; b = 0.04; // warm amber = lift / turn-in
        }
        lineColorAttr.setXYZ(i * 2, r, g, b);
        lineColorAttr.setXYZ(i * 2 + 1, r, g, b);
      }
      lineColorAttr.needsUpdate = true;
    }

    const { landmarkGroup, reserved: landmarkReserved } = buildPermanentRoadsideLandmarks(
      THREE,
      samples,
      SAMPLE_COUNT,
      halfW,
      isExpressway,
      isClearOfTrack
    );
    group.add(landmarkGroup);

    function isNearLandmark(x, z, extraR = 0) {
      for (const lr of landmarkReserved) {
        const dx = x - lr.x;
        const dz = z - lr.z;
        const rr = lr.r + extraR;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
      return false;
    }

    const tunnelRibs = [];
    const animatedBillboards = [];

    if (isExpressway) {
      // ================== TRACK B: NEO-TOKYO MIDNIGHT EXPRESSWAY ==================
      const winTex1 = createNightFacadeTexture(THREE, ["#00f0ff", "#38bdf8", "#a855f7", "#fef08a"], "#050711");
      const winTex2 = createNightFacadeTexture(THREE, ["#ff2a85", "#fbbf24", "#00f0ff", "#e2e8f0"], "#070614");
      const ads = [
        createBillboardTexture(THREE, "APEX OVERDRIVE", "#030714", "#00f0ff"),
        createBillboardTexture(THREE, "MATH DAY 2026", "#11041d", "#ff2a85"),
        createBillboardTexture(THREE, "SHUTOKO NIGHT", "#041222", "#38bdf8"),
        createBillboardTexture(THREE, "NITRO ZONE", "#160a08", "#fbbf24"),
      ];

      const step = quality === "low" ? 26 : 12;
      const bldgMatA = new THREE.MeshStandardMaterial({
        map: winTex1,
        emissiveMap: winTex1,
        emissive: 0xffffff,
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.65,
      });
      const bldgMatB = new THREE.MeshStandardMaterial({
        map: winTex2,
        emissiveMap: winTex2,
        emissive: 0xffffff,
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.65,
      });
      const trimMatA = new THREE.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
      const trimMatB = new THREE.MeshBasicMaterial({ color: 0xff2a85, toneMapped: false });
      const adMats = ads.map(
        (tex) =>
          new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.94,
            toneMapped: false,
          })
      );
      const adGeo = new THREE.BoxGeometry(11.4, 4.2, 0.4);

      const towersA = [];
      const towersB = [];
      for (let i = 8; i < SAMPLE_COUNT; i += step) {
        const s = samples[i];
        if (s.u > 0.025 && s.u < 0.095) continue;
        const yaw = Math.atan2(-s.tan.x, -s.tan.z);

        [-1, 1].forEach((side, sIdx) => {
          const dist = halfW + 19 + (i % 3) * 8;
          const bPos = s.pos.clone().addScaledVector(s.right, side * dist);
          if (!isClearOfTrack(bPos.x, bPos.z, halfW + 15.5, 16) || isNearLandmark(bPos.x, bPos.z, 8)) return;

          const w = 15 + ((i * 7) % 10);
          const d = 15 + ((i * 11) % 10);
          const h = 48 + ((i * 17 + sIdx * 13) % 72);
          const targetArr = (i + sIdx) % 2 === 0 ? towersA : towersB;
          targetArr.push({ x: bPos.x, z: bPos.z, yaw, w, h, d });

          if (i % (step * 2) === 8) {
            const adPos = s.pos.clone().addScaledVector(s.right, side * (halfW + 6.4));
            if (isClearOfTrack(adPos.x, adPos.z, halfW + 4.5, 14) && !isNearLandmark(adPos.x, adPos.z, 4)) {
              const ad = new THREE.Mesh(adGeo, adMats[(i + sIdx) % adMats.length]);
              ad.position.set(adPos.x, s.pos.y + 9.2, adPos.z);
              ad.rotation.y = yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
              group.add(ad);
              animatedBillboards.push({ mesh: ad, baseY: s.pos.y + 9.2, phase: i });
            }
          }
        });
      }

      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      [
        [towersA, bldgMatA, trimMatA],
        [towersB, bldgMatB, trimMatB],
      ].forEach(([list, bMat, tMat]) => {
        if (!list.length) return;
        const bInst = new THREE.InstancedMesh(unitBox, bMat, list.length);
        const tInst = new THREE.InstancedMesh(unitBox, tMat, list.length);
        list.forEach((tw, idx) => {
          dummy.position.set(tw.x, tw.h * 0.5 - 0.5, tw.z);
          dummy.rotation.set(0, tw.yaw, 0);
          dummy.scale.set(tw.w, tw.h, tw.d);
          dummy.updateMatrix();
          bInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tw.x, tw.h - 0.4, tw.z);
          dummy.scale.set(tw.w + 0.4, 0.45, tw.d + 0.4);
          dummy.updateMatrix();
          tInst.setMatrixAt(idx, dummy.matrix);
        });
        dummy.scale.set(1, 1, 1);
        bInst.instanceMatrix.needsUpdate = true;
        tInst.instanceMatrix.needsUpdate = true;
        group.add(bInst, tInst);
      });

      // Underpass Tunnel on opening launch straight with instanced walls/roofs & glowing light ribs
      const tunnelMat = new THREE.MeshStandardMaterial({
        color: 0x080c18,
        roughness: 0.3,
        metalness: 0.72,
      });
      const tunnelIndices = [];
      for (let i = Math.floor(0.028 * SAMPLE_COUNT); i < Math.floor(0.088 * SAMPLE_COUNT); i += 3) {
        tunnelIndices.push(i);
      }
      if (tunnelIndices.length > 0) {
        const roofInst = new THREE.InstancedMesh(new THREE.BoxGeometry(def.roadWidth + 3.4, 0.65, 4.2), tunnelMat, tunnelIndices.length);
        const wallInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 7.6, 4.2), tunnelMat, tunnelIndices.length * 2);
        const ribGeo = new THREE.BoxGeometry(def.roadWidth + 2.2, 0.25, 0.36);
        const tunnelColors = [0x00f0ff, 0x38bdf8, 0xa855f7, 0xf97316];
        const ribMats = tunnelColors.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
        let wIdx = 0;
        tunnelIndices.forEach((ti, rIdx) => {
          const s = samples[ti];
          const yaw = Math.atan2(-s.tan.x, -s.tan.z);
          dummy.scale.set(1, 1, 1);
          dummy.rotation.set(0, yaw, 0);
          dummy.position.set(s.pos.x, s.pos.y + 7.6, s.pos.z);
          dummy.updateMatrix();
          roofInst.setMatrixAt(rIdx, dummy.matrix);

          [-halfW - 1.35, halfW + 1.35].forEach((wx) => {
            const wp = s.pos.clone().addScaledVector(s.right, wx);
            dummy.position.set(wp.x, s.pos.y + 3.8, wp.z);
            dummy.updateMatrix();
            wallInst.setMatrixAt(wIdx++, dummy.matrix);
          });

          if (ti % 6 === 0) {
            const ribMat = ribMats[(ti / 6) % ribMats.length].clone();
            const rib = new THREE.Mesh(ribGeo, ribMat);
            rib.position.set(s.pos.x, s.pos.y + 7.2, s.pos.z);
            rib.rotation.y = yaw;
            group.add(rib);
            tunnelRibs.push({ mat: ribMat, idx: ti });
          }
        });
        roofInst.instanceMatrix.needsUpdate = true;
        wallInst.instanceMatrix.needsUpdate = true;
        group.add(roofInst, wallInst);
      }

      // Illuminated Suspension Bridge positioned squarely on the elevated bay crest!
      const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 });
      const cableMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
      const ts = samples[Math.floor(0.51 * SAMPLE_COUNT)];
      const bTower = new THREE.Group();
      bTower.position.copy(ts.pos);
      bTower.rotation.y = Math.atan2(-ts.tan.x, -ts.tan.z);
      [-halfW - 1.8, halfW + 1.8].forEach((tx) => {
        const mast = new THREE.Mesh(new THREE.BoxGeometry(1.8, 36, 2.2), bridgeMat);
        mast.position.set(tx, 16, 0);
        bTower.add(mast);
        for (let k = -3; k <= 3; k++) {
          if (k === 0) continue;
          const cableLen = Math.hypot(k * 12, 26);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cableLen, 6), cableMat);
          cable.position.set(tx, 13, k * 6);
          cable.rotation.x = Math.atan2(k * 12, 26);
          bTower.add(cable);
        }
      });
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(def.roadWidth + 6, 1.8, 2.0), bridgeMat);
      crossBeam.position.set(0, 28, 0);
      bTower.add(crossBeam);
      group.add(bTower);
    } else {
      // ================== TRACK A: DRIFT COAST TWILIGHT GP ==================
      // Coastal Rocky Cliffs + Hilltop City Lights + Illuminated Harbor Skyline + Bay Bridge!
      const coastTex1 = createNightFacadeTexture(THREE, ["#fbbf24", "#fde68a", "#38bdf8", "#fed7aa"], "#111420");
      const coastTex2 = createNightFacadeTexture(THREE, ["#fef3c7", "#fbbf24", "#93c5fd", "#fdba74"], "#0e1222");

      const step = quality === "low" ? 26 : 12;
      const coastMat1 = new THREE.MeshStandardMaterial({
        map: coastTex1,
        emissiveMap: coastTex1,
        emissive: 0xffe4b5,
        emissiveIntensity: 0.62,
        roughness: 0.35,
        metalness: 0.35,
      });
      const coastMat2 = new THREE.MeshStandardMaterial({
        map: coastTex2,
        emissiveMap: coastTex2,
        emissive: 0xffe4b5,
        emissiveIntensity: 0.62,
        roughness: 0.35,
        metalness: 0.35,
      });
      const roofAmberMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, toneMapped: false });
      const cliffMat = new THREE.MeshStandardMaterial({
        color: 0x161b26,
        roughness: 0.94,
        metalness: 0.08,
      });
      const hullMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.3 });
      const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.15 });
      const cabinGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
      const deckStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
      const hullGeo = new THREE.BoxGeometry(7.2, 2.8, 28);
      const cabinGeo = new THREE.BoxGeometry(5.6, 2.2, 16);
      const cabinGlowGeo = new THREE.BoxGeometry(5.8, 0.55, 14);
      const deckStripGeo = new THREE.BoxGeometry(7.35, 0.24, 26);

      const skyline1 = [];
      const skyline2 = [];
      const cliffs = [];
      for (let i = 10; i < SAMPLE_COUNT; i += step) {
        const s = samples[i];
        const yaw = Math.atan2(-s.tan.x, -s.tan.z);

        // Land side (-1): Dark rugged Coastal Cliffs & Rocky Embankments + Hilltop Hotels
        const cliffDist = halfW + 17.5 + ((i * 3) % 7);
        const cPos = s.pos.clone().addScaledVector(s.right, -cliffDist);
        if (isClearOfTrack(cPos.x, cPos.z, halfW + 12.5, 15) && !isNearLandmark(cPos.x, cPos.z, 8)) {
          cliffs.push({
            x: cPos.x,
            y: s.pos.y,
            z: cPos.z,
            yaw: yaw + ((i % 5) - 2) * 0.18,
            w: 18 + (i % 7),
            h: 16 + ((i * 5) % 22),
            d: 22 + (i % 9),
          });
        }

        // Far Harbor Bay Side (+1): Illuminated Coastal Downtown Skyline across water!
        const skyDist = halfW + 85 + (i % 4) * 18;
        const skyPos = s.pos.clone().addScaledVector(s.right, skyDist);
        if (isClearOfTrack(skyPos.x, skyPos.z, halfW + 52, 20)) {
          const hL = 34 + ((i * 11) % 48);
          (i % 2 === 0 ? skyline1 : skyline2).push({ x: skyPos.x, y: 0, z: skyPos.z, yaw, hL });
        }

        // Harbor bay side (+1): Anchored Illuminated Luxury Superyachts
        if (i % (step * 4) === 10) {
          const yPos = s.pos.clone().addScaledVector(s.right, halfW + 36);
          if (isClearOfTrack(yPos.x, yPos.z, halfW + 24, 20)) {
            const yacht = new THREE.Group();
            yacht.position.set(yPos.x, 0.2, yPos.z);
            yacht.rotation.y = yaw + 0.3;

            const hull = new THREE.Mesh(hullGeo, hullMat);
            hull.position.y = 1.1;
            const cabin = new THREE.Mesh(cabinGeo, cabinMat);
            cabin.position.y = 3.5;
            const cabinGlow = new THREE.Mesh(cabinGlowGeo, cabinGlowMat);
            cabinGlow.position.y = 3.6;
            const deckStrip = new THREE.Mesh(deckStripGeo, deckStripMat);
            deckStrip.position.y = 2.0;
            yacht.add(hull, cabin, cabinGlow, deckStrip);
            group.add(yacht);
          }
        }
      }

      if (cliffs.length > 0) {
        const cliffInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), cliffMat, cliffs.length);
        cliffs.forEach((cf, idx) => {
          dummy.position.set(cf.x, cf.y + cf.h * 0.36 - 2, cf.z);
          dummy.rotation.set(0.1, cf.yaw, 0.08);
          dummy.scale.set(cf.w, cf.h, cf.d);
          dummy.updateMatrix();
          cliffInst.setMatrixAt(idx, dummy.matrix);
        });
        dummy.scale.set(1, 1, 1);
        cliffInst.instanceMatrix.needsUpdate = true;
        group.add(cliffInst);
      }

      // Dramatic Bay Suspension Bridge spanning the misty Drift Coast harbor horizon!
      const bridgeSample = samples[Math.floor(0.28 * SAMPLE_COUNT)];
      const bayBridge = new THREE.Group();
      const bayCenter = bridgeSample.pos.clone().addScaledVector(bridgeSample.right, halfW + 115);
      bayBridge.position.set(bayCenter.x, 0, bayCenter.z);
      bayBridge.rotation.y = Math.atan2(-bridgeSample.tan.x, -bridgeSample.tan.z) + 0.35;
      const bSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.3 });
      const bLit = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
      [-48, 48].forEach((tz) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 54, 3.2), bSteel);
        p.position.set(0, 27, tz);
        bayBridge.add(p);
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.2, 3.5), bLit);
        beacon.position.set(0, 54, tz);
        bayBridge.add(beacon);
      });
      const deckSpan = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.6, 195), bSteel);
      deckSpan.position.set(0, 14, 0);
      bayBridge.add(deckSpan);
      const deckLights = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 192), bLit);
      deckLights.position.set(0, 14.9, 0);
      bayBridge.add(deckLights);
      group.add(bayBridge);

      const hUnit = new THREE.BoxGeometry(1, 1, 1);
      [
        [skyline1, coastMat1],
        [skyline2, coastMat2],
      ].forEach(([list, hMat]) => {
        if (!list.length) return;
        const hInst = new THREE.InstancedMesh(hUnit, hMat, list.length);
        const rInst = new THREE.InstancedMesh(hUnit, roofAmberMat, list.length);
        list.forEach((ht, idx) => {
          dummy.position.set(ht.x, ht.y + ht.hL * 0.5 - 0.4, ht.z);
          dummy.rotation.set(0, ht.yaw, 0);
          dummy.scale.set(16, ht.hL, 18);
          dummy.updateMatrix();
          hInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(ht.x, ht.y + ht.hL - 0.3, ht.z);
          dummy.scale.set(16.5, 0.4, 18.5);
          dummy.updateMatrix();
          rInst.setMatrixAt(idx, dummy.matrix);
        });
        dummy.scale.set(1, 1, 1);
        hInst.instanceMatrix.needsUpdate = true;
        rInst.instanceMatrix.needsUpdate = true;
        group.add(hInst, rInst);
      });

      // Corner Distance Brake Boards cleanly placed ahead of apexes
      [0.18, 0.44, 0.74].forEach((turnU) => {
        [
          { du: -0.04, txt: "200m" },
          { du: -0.026, txt: "100m" },
          { du: -0.013, txt: "50m" },
        ].forEach((b) => {
          const s = samples[Math.floor(((turnU + b.du + 1) % 1) * SAMPLE_COUNT)];
          const bPos = s.pos.clone().addScaledVector(s.right, halfW + 2.8);
          if (!isClearOfTrack(bPos.x, bPos.z, halfW + 1.5, 10)) return;
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 1.4, 0.25),
            new THREE.MeshBasicMaterial({ map: createBillboardTexture(THREE, b.txt, "#0f172a", "#ffaa44"), toneMapped: false })
          );
          board.position.set(bPos.x, s.pos.y + 2.3, bPos.z);
          board.rotation.y = Math.atan2(-s.tan.x, -s.tan.z);
          group.add(board);
        });
      });
    }

    // ==================== REALISTIC NIGHT-LIT INSTANCED TREES (60 FPS) ====================
    // Strictly enforces lateral clearance outside guardrails & gates — zero road/camera clipping!
    const treeTargetCount = quality === "ultra" ? 136 : quality === "high" ? 96 : quality === "medium" ? 58 : 24;
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x2a1d17,
      roughness: 0.92,
      metalness: 0.05,
    });
    const foliageMatA = new THREE.MeshStandardMaterial({
      color: isExpressway ? 0x0e3326 : 0x0f3b26,
      emissive: isExpressway ? 0x041a14 : 0x0d1b0e,
      emissiveIntensity: 0.28,
      roughness: 0.82,
      metalness: 0.06,
      envMapIntensity: 0.4,
    });
    const foliageMatB = new THREE.MeshStandardMaterial({
      color: isExpressway ? 0x134230 : 0x164a30,
      emissive: isExpressway ? 0x05211a : 0x141d0f,
      emissiveIntensity: 0.24,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.4,
    });

    if (!isExpressway) {
      // MONACO: Slender Mediterranean Cypress Trees + Coastal Palms along promenades & hills
      const cypressSpots = [];
      const palmSpots = [];
      const totalSlots = treeTargetCount;
      for (let k = 0; k < totalSlots * 2 && cypressSpots.length + palmSpots.length < totalSlots; k++) {
        const s = samples[(k * 13 + 7) % SAMPLE_COUNT];
        const side = k % 2 === 0 ? 1 : -1; // +1 bay palm promenade, -1 hillside cypress
        const lat = halfW + 7.4 + ((k * 7) % 10) * 1.1;
        const pos = s.pos.clone().addScaledVector(s.right, side * lat);
        if (!isClearOfTrack(pos.x, pos.z, halfW + 6.8, 15) || isNearLandmark(pos.x, pos.z, -2)) continue;
        const scale = 0.85 + ((k * 19) % 10) * 0.045;
        const yaw = ((k * 37) % 100) * 0.0628;
        const entry = { x: pos.x, y: s.pos.y - 0.15, z: pos.z, scale, yaw };
        if (side > 0) palmSpots.push(entry);
        else cypressSpots.push(entry);
      }

      if (cypressSpots.length > 0) {
        const nC = cypressSpots.length;
        const cTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6), trunkMat, nC);
        const cConeLowInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.22, 5.2, 8), foliageMatA, nC);
        const cConeTopInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.92, 4.8, 8), foliageMatB, nC);
        cypressSpots.forEach((tr, idx) => {
          dummy.rotation.set(0, tr.yaw, 0);
          dummy.scale.setScalar(tr.scale);
          dummy.position.set(tr.x, tr.y + 1.1 * tr.scale, tr.z);
          dummy.updateMatrix();
          cTrunkInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x, tr.y + 3.7 * tr.scale, tr.z);
          dummy.updateMatrix();
          cConeLowInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x, tr.y + 6.4 * tr.scale, tr.z);
          dummy.updateMatrix();
          cConeTopInst.setMatrixAt(idx, dummy.matrix);
        });
        [cTrunkInst, cConeLowInst, cConeTopInst].forEach((m) => {
          m.instanceMatrix.needsUpdate = true;
          group.add(m);
        });
      }

      if (palmSpots.length > 0) {
        const nP = palmSpots.length;
        const pTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.19, 0.34, 6.2, 7), trunkMat, nP);
        // Sculpted 3-crossed arched frond canopies so Riviera palms look authentic!
        const frondGeoA = new THREE.ConeGeometry(2.7, 1.5, 5);
        frondGeoA.scale(1.25, 0.65, 0.72);
        const pCrownA = new THREE.InstancedMesh(frondGeoA, foliageMatB, nP);
        const pCrownB = new THREE.InstancedMesh(frondGeoA, foliageMatA, nP);
        const pCrownC = new THREE.InstancedMesh(frondGeoA, foliageMatB, nP);
        palmSpots.forEach((tr, idx) => {
          dummy.scale.setScalar(tr.scale);
          dummy.rotation.set(0.05, tr.yaw, 0.04);
          dummy.position.set(tr.x, tr.y + 3.0 * tr.scale, tr.z);
          dummy.updateMatrix();
          pTrunkInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x, tr.y + 6.1 * tr.scale, tr.z);
          dummy.rotation.set(0.12, tr.yaw, 0);
          dummy.updateMatrix();
          pCrownA.setMatrixAt(idx, dummy.matrix);

          dummy.rotation.set(-0.1, tr.yaw + Math.PI / 3, 0.08);
          dummy.updateMatrix();
          pCrownB.setMatrixAt(idx, dummy.matrix);

          dummy.rotation.set(0.08, tr.yaw + (Math.PI * 2) / 3, -0.1);
          dummy.updateMatrix();
          pCrownC.setMatrixAt(idx, dummy.matrix);
        });
        [pTrunkInst, pCrownA, pCrownB, pCrownC].forEach((m) => {
          m.instanceMatrix.needsUpdate = true;
          group.add(m);
        });
      }
    } else {
      // NEO-TOKYO: Urban Boulevard Trees inside Illuminated Street Planters!
      const urbanSpots = [];
      for (let k = 0; k < treeTargetCount * 2 && urbanSpots.length < treeTargetCount; k++) {
        const s = samples[(k * 11 + 5) % SAMPLE_COUNT];
        if (s.u > 0.025 && s.u < 0.095) continue; // skip inside tunnel
        const side = k % 2 === 0 ? 1 : -1;
        const lat = halfW + 7.8 + ((k % 3) * 1.4);
        const pos = s.pos.clone().addScaledVector(s.right, side * lat);
        if (!isClearOfTrack(pos.x, pos.z, halfW + 7.2, 15) || isNearLandmark(pos.x, pos.z, -2)) continue;
        urbanSpots.push({
          x: pos.x,
          y: s.pos.y,
          z: pos.z,
          yaw: Math.atan2(-s.tan.x, -s.tan.z),
          scale: 0.88 + ((k * 13) % 8) * 0.04,
        });
      }

      if (urbanSpots.length > 0) {
        const nU = urbanSpots.length;
        const planterMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.5 });
        const planterRimMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.65 });
        const uPlanter = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.55, 2.4), planterMat, nU);
        const uPlanterRim = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.12, 2.5), planterRimMat, nU);
        const uTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 7), trunkMat, nU);
        const uCanopy1 = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.75, 1), foliageMatA, nU);
        const uCanopy2 = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.35, 1), foliageMatB, nU);

        urbanSpots.forEach((tr, idx) => {
          dummy.rotation.set(0, tr.yaw, 0);
          dummy.scale.setScalar(tr.scale);
          dummy.position.set(tr.x, tr.y + 0.28, tr.z);
          dummy.updateMatrix();
          uPlanter.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x, tr.y + 0.54, tr.z);
          dummy.updateMatrix();
          uPlanterRim.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x, tr.y + 1.85 * tr.scale, tr.z);
          dummy.updateMatrix();
          uTrunk.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x, tr.y + 4.1 * tr.scale, tr.z);
          dummy.updateMatrix();
          uCanopy1.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tr.x + 0.35 * tr.scale, tr.y + 4.9 * tr.scale, tr.z - 0.25 * tr.scale);
          dummy.updateMatrix();
          uCanopy2.setMatrixAt(idx, dummy.matrix);
        });
        [uPlanter, uPlanterRim, uTrunk, uCanopy1, uCanopy2].forEach((m) => {
          m.instanceMatrix.needsUpdate = true;
          group.add(m);
        });
      }
    }

    // ================= LIGHTWEIGHT GPU-INSTANCED DIAGONAL RAIN STREAKS =================
    let rainSystem = null;
    if (def.hasRain && quality !== "low") {
      const baseCount = quality === "ultra" ? 360 : quality === "high" ? 240 : 120;
      const dropCount = isExpressway ? baseCount : Math.round(baseCount * 0.72);
      const dropGeo = new THREE.BoxGeometry(0.022, 1.35, 0.022);
      const dropMat = new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: isExpressway ? 0.24 : 0.19,
        depthWrite: false,
      });
      const rainMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
      rainMesh.frustumCulled = false;
      group.add(rainMesh);

      const offsets = [];
      for (let i = 0; i < dropCount; i++) {
        offsets.push({
          ox: (Math.random() - 0.5) * 70,
          oy: Math.random() * 22,
          oz: (Math.random() - 0.5) * 70,
          spd: 24 + Math.random() * 14,
        });
      }
      rainSystem = {
        update(px, py, pz, dt) {
          for (let i = 0; i < dropCount; i++) {
            const d = offsets[i];
            d.oy -= d.spd * dt;
            if (d.oy < 0) d.oy += 22;
            dummy.position.set(px + d.ox, py + d.oy, pz + d.oz);
            dummy.rotation.set(0.14, 0, 0);
            dummy.updateMatrix();
            rainMesh.setMatrixAt(i, dummy.matrix);
          }
          rainMesh.instanceMatrix.needsUpdate = true;
        },
      };
    }

    // ================= COLLECTIBLE 3D APEX STARS (18 per lap across straights & sweeping turns) =================
    const starLayout = [
      { u: 0.06, lat: 0 },
      { u: 0.11, lat: -4.2 },
      { u: 0.16, lat: -7.5 },
      { u: 0.21, lat: 6.2 },
      { u: 0.26, lat: 0 },
      { u: 0.31, lat: -5.0 },
      { u: 0.38, lat: 4.8 },
      { u: 0.43, lat: -4.6 },
      { u: 0.49, lat: -7.2 },
      { u: 0.54, lat: 6.0 },
      { u: 0.60, lat: 0 },
      { u: 0.68, lat: -4.8 },
      { u: 0.74, lat: 7.2 },
      { u: 0.79, lat: -6.8 },
      { u: 0.84, lat: 4.4 },
      { u: 0.89, lat: 0 },
      { u: 0.94, lat: -3.5 },
      { u: 0.97, lat: 3.5 },
    ];

    const stars = starLayout.map((cfg, idx) => {
      const s = samples[Math.floor(cfg.u * SAMPLE_COUNT) % SAMPLE_COUNT];
      const worldPos = s.pos.clone().addScaledVector(s.right, cfg.lat);
      const starObj = createCollectibleStarMesh(THREE);
      starObj.group.position.set(worldPos.x, worldPos.y + 1.15, worldPos.z);
      group.add(starObj.group);
      return {
        id: idx,
        u: cfg.u,
        x: worldPos.x,
        y: worldPos.y + 1.15,
        z: worldPos.z,
        collected: false,
        mesh: starObj,
      };
    });

    function resetStarsForLap() {
      stars.forEach((st) => {
        st.collected = false;
        st.mesh.group.visible = true;
      });
    }

    function triggerGateFlash(gateIdx) {
      const g = sectorGantries[gateIdx];
      if (!g) return;
      g.flashTimer = 1.0;
      g.rippleRing.visible = true;
      g.rippleRing.scale.setScalar(0.5);
    }

    function updateAnimations(elapsedSec, dt, playerState = null) {
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        if (st.collected) continue;
        st.mesh.starBody.rotation.y = elapsedSec * 2.6 + i * 0.4;
        st.mesh.group.position.y = st.y + Math.sin(elapsedSec * 3.4 + i) * 0.28;
        const pulse = 0.92 + Math.sin(elapsedSec * 5 + i) * 0.14;
        st.mesh.auraRing.scale.setScalar(pulse);
        st.mesh.auraRing.rotation.x = Math.sin(elapsedSec * 1.8 + i) * 0.35;
      }

      const wave = Math.floor(elapsedSec * 5) % 3;
      for (const ch of chevronGroups) {
        ch.mat.opacity = ch.phase === wave ? 1.0 : 0.24;
      }

      for (const bb of animatedBillboards) {
        bb.mesh.position.y = bb.baseY + Math.sin(elapsedSec * 1.6 + bb.phase) * 0.35;
      }

      for (const g of sectorGantries) {
        if (g.flashTimer > 0) {
          g.flashTimer = Math.max(0, g.flashTimer - dt * 1.5);
          const prog = 1.0 - g.flashTimer;
          g.rippleRing.scale.setScalar(0.6 + prog * 1.8);
          g.rippleMat.opacity = g.flashTimer * 0.9;
          if (g.flashTimer <= 0) g.rippleRing.visible = false;
        }
      }

      if (speedTrapFlashTimer > 0 && speedTrapNeonMat) {
        speedTrapFlashTimer = Math.max(0, speedTrapFlashTimer - dt * 1.4);
        speedTrapNeonMat.color.setHex(speedTrapFlashTimer > 0.35 ? 0x7dd3fc : 0x38bdf8);
      }

      if (rainSystem && playerState) {
        rainSystem.update(playerState.x, playerState.y, playerState.z, dt);
      }
    }

    function getSampleAtProgress(u) {
      const wrapped = ((u % 1) + 1) % 1;
      const fIdx = wrapped * SAMPLE_COUNT;
      const i0 = Math.floor(fIdx) % SAMPLE_COUNT;
      const i1 = (i0 + 1) % SAMPLE_COUNT;
      const t = fIdx - Math.floor(fIdx);
      const a = samples[i0];
      const b = samples[i1];
      return {
        index: i0,
        u: wrapped,
        pos: new THREE.Vector3().lerpVectors(a.pos, b.pos, t),
        tan: new THREE.Vector3().lerpVectors(a.tan, b.tan, t).normalize(),
        right: new THREE.Vector3().lerpVectors(a.right, b.right, t).normalize(),
      };
    }

    function projectWorldPoint(x, z, hintIndex = null) {
      let bestIdx = 0;
      let bestDistSq = Infinity;

      if (hintIndex !== null && hintIndex >= 0 && hintIndex < SAMPLE_COUNT) {
        const windowSize = 35;
        for (let offset = -windowSize; offset <= windowSize; offset++) {
          const idx = (hintIndex + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
          const sp = samples[idx].pos;
          const dx = x - sp.x;
          const dz = z - sp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            bestIdx = idx;
          }
        }
      }

      if (bestDistSq > 1600 || hintIndex === null) {
        for (let idx = 0; idx < SAMPLE_COUNT; idx++) {
          const sp = samples[idx].pos;
          const dx = x - sp.x;
          const dz = z - sp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            bestIdx = idx;
          }
        }
      }

      const s = samples[bestIdx];
      const dx = x - s.pos.x;
      const dz = z - s.pos.z;
      const segLen = totalLength / SAMPLE_COUNT;
      const along = dx * s.tan.x + dz * s.tan.z;
      const frac = Math.max(-0.5, Math.min(0.5, along / segLen));
      const u = ((bestIdx + frac) / SAMPLE_COUNT + 1) % 1;

      const interp = getSampleAtProgress(u);
      const idxDx = x - interp.pos.x;
      const idxDz = z - interp.pos.z;
      const lateral = idxDx * interp.right.x + idxDz * interp.right.z;

      return {
        index: bestIdx,
        u,
        lateral,
        pos: interp.pos,
        tan: interp.tan,
        right: interp.right,
      };
    }

    function isInsideTunnel(u) {
      return isExpressway && u > 0.025 && u < 0.095;
    }

    return {
      def,
      group,
      samples,
      stars,
      streetlamps: lampPositions,
      speedTrapU: def.speedTrapU || 0.82,
      SAMPLE_COUNT,
      totalLength,
      halfWidth: halfW,
      resetStarsForLap,
      triggerGateFlash,
      triggerSpeedTrapFlash,
      setStartLights,
      updateRacingLine,
      updateAnimations,
      getSampleAtProgress,
      projectWorldPoint,
      isInsideTunnel,
    };
  }

  global.ApexTracks = {
    TRACK_DEFS,
    buildTrack,
  };
})(window);

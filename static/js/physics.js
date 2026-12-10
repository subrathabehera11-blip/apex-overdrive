/**
 * APEX OVERDRIVE — Alpha Horizon Arcade-Sim Physics, Slipstream Drafting,
 * 7-Speed Dual-Clutch Gearbox, SAT OBB Collisions & Dynamic Pack AI Rivals
 */
(function (global) {
  "use strict";

  const AI_ROSTER = [
    {
      name: "V. ROSSI",
      personality: "Apex Hunter",
      carId: "revuelto",
      paint: "#5b21b6",
      underglow: "#f97316",
      skillBias: 1.015,
      lanePref: -4.2,
      targetGapM: 22.0, // Stays cleanly ahead in pack (+14m to +34m)
      index: 0,
    },
    {
      name: "K. TANAKA",
      personality: "Slingshotter",
      carId: "senna",
      paint: "#0d1016",
      underglow: "#ef4444",
      skillBias: 1.00,
      lanePref: 4.2,
      targetGapM: 6.0, // Races wheel-to-wheel right beside & just ahead
      index: 1,
    },
    {
      name: "L. VANCE",
      personality: "Street Charger",
      carId: "chiron",
      paint: "#0e1118",
      underglow: "#d98a5b",
      skillBias: 0.99,
      lanePref: 1.8,
      targetGapM: -10.0, // Hunts mirrors & attacks inside/outside (-19m to +2m)
      index: 2,
    },
  ];

  // Frame-rate-independent exponential smoothing factor
  function damp(k, dt) {
    return 1 - Math.exp(-k * dt);
  }

  // Normalized 7-speed dual-clutch shift points relative to car top speed
  const GEAR_RATIOS = [0.0, 0.16, 0.30, 0.45, 0.60, 0.75, 0.89, 1.06];

  function createRacerState({ id, name, isPlayer, carSpec, track, startGridIndex, aiConfig = null }) {
    // Staggered 2x2 street-racing grid:
    // 0: Ahead Left (V. ROSSI), 1: Door-to-door Right (K. TANAKA), 2: Player Left, 3: Behind Right (L. VANCE)
    const row = Math.floor(startGridIndex / 2);
    const col = startGridIndex % 2 === 0 ? -1 : 1;
    const progOffsets = [-0.008, -0.015, -0.017, -0.025];
    const progOffset = progOffsets[startGridIndex] !== undefined ? progOffsets[startGridIndex] : -0.012 - startGridIndex * 0.01;
    const startU = (1.0 + progOffset + 1) % 1;
    const sample = track.getSampleAtProgress(startU);
    const lateral = startGridIndex === 3 ? 1.6 : col * 3.4;

    const x = sample.pos.x + sample.right.x * lateral;
    const y = sample.pos.y;
    const z = sample.pos.z + sample.right.z * lateral;
    const yaw = Math.atan2(-sample.tan.x, -sample.tan.z);

    return {
      id,
      name,
      isPlayer,
      carSpec,
      aiConfig,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      yaw,
      speed: 0,
      lastAccelMs: 0,
      gear: 1,
      rpm: 1200,
      justShifted: false,
      steerAngle: 0,
      lateralSlip: 0,
      braking: false,
      drafting: false,
      draftStrength: 0,
      nitroMeter: isPlayer ? 40 : 28,
      nitroActive: false,
      nitroTimer: 0,
      hintIndex: sample.index,
      u: startU,
      lateral,
      lap: 1,
      totalProgress: progOffset,
      finished: false,
      finishTime: null,
      lapStartTime: 0,
      bestLapTime: null,
      maxSpeedKmh: 0,
      overtakeCooldown: 0,
      overtakeSurgeTimer: 0,
      launchBoostTimer: 0,
      currentLaneTarget: aiConfig ? aiConfig.lanePref : 0,
      smoothLane: aiConfig ? aiConfig.lanePref : 0,
      _row: row,
    };
  }

  function distPointToSegSqXZ(px, pz, ax, az, bx, bz) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq <= 1e-6) {
      const dx = px - ax;
      const dz = pz - az;
      return dx * dx + dz * dz;
    }
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    const cx = ax + t * abx;
    const cz = az + t * abz;
    const dx = px - cx;
    const dz = pz - cz;
    return dx * dx + dz * dz;
  }

  function stepCountdownRev(racer, throttle, dt, elapsedSec = 0) {
    racer.gear = 1;
    racer.justShifted = false;
    if (throttle) {
      const revLope = Math.sin(elapsedSec * 22) * 180;
      const targetRpm = 7750 + revLope;
      racer.rpm += (targetRpm - racer.rpm) * damp(3.4, dt);
    } else {
      racer.rpm += (1200 - racer.rpm) * damp(5.2, dt);
    }
    racer.rpm = Math.max(1200, Math.min(8200, Math.round(racer.rpm)));
    return racer.rpm / 8000;
  }

  function updateGearbox(racer) {
    const kmh = Math.abs(racer.speed) * 3.6;
    const prevGear = racer.gear;
    racer.justShifted = false;

    if (racer.speed < -0.5) {
      racer.gear = -1;
      racer.rpm = Math.min(6200, 1400 + (kmh / 65) * 4800);
      return;
    }
    if (kmh < 2) {
      racer.gear = 1;
      racer.rpm = 1200;
      return;
    }

    const norm = kmh / (racer.carSpec.topSpeedKmh * 1.15);
    let g = 1;
    for (let i = 1; i <= 7; i++) {
      if (norm >= GEAR_RATIOS[i] && i < 7) {
        g = i + 1;
      } else {
        break;
      }
    }
    racer.gear = g;
    if (g > prevGear && prevGear >= 1) {
      racer.justShifted = true;
    }

    const low = GEAR_RATIOS[g - 1] * 0.72;
    const high = GEAR_RATIOS[g];
    const gearSpan = Math.max(0.05, high - low);
    const ratioInGear = Math.max(0, Math.min(1, (norm - low) / gearSpan));
    racer.rpm = Math.round(2400 + ratioInGear * 6400);
  }

  function checkSlipstream(racer, allRacers) {
    if (!allRacers || !allRacers.length || Math.abs(racer.speed) < 16) return 0;
    let bestDraft = 0;
    for (const other of allRacers) {
      if (other.id === racer.id) continue;
      const du = (other.u - racer.u + 1) % 1;
      if (du > 0.003 && du < 0.044 && Math.abs(other.lateral - racer.lateral) < 3.0) {
        const strength = 1.0 - (du - 0.003) / 0.041;
        if (strength > bestDraft) bestDraft = strength;
      }
    }
    return bestDraft;
  }

  function stepPlayerPhysics(
    racer,
    input,
    track,
    dt,
    sensitivity = 1.0,
    checkpointStopping = false,
    allRacers = null
  ) {
    const spec = racer.carSpec;
    const maxSpeedMs = (spec.topSpeedKmh / 3.6) * 0.88;
    const prevSpeed = racer.speed;

    let throttle = input.throttle ? 1 : 0;
    let brake = input.brake ? 1 : 0;
    let steerIn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    let handbrake = !!input.handbrake;

    if (checkpointStopping) {
      throttle = 0;
      brake = 1;
      steerIn = 0;
      handbrake = false;
    }

    if (!checkpointStopping && input.nitro && racer.nitroMeter > 5 && !racer.nitroActive) {
      racer.nitroActive = true;
      racer.nitroTimer = Math.min(3.2, 0.8 + (racer.nitroMeter / 100) * 2.2);
      if (global.ApexAudio) global.ApexAudio.playNitroActivate();
    }

    if (racer.nitroActive) {
      racer.nitroMeter = Math.max(0, racer.nitroMeter - dt * 32);
      racer.nitroTimer -= dt;
      if (racer.nitroMeter <= 0.2 || racer.nitroTimer <= 0 || checkpointStopping) {
        racer.nitroActive = false;
      }
    }

    const rawDraft = checkpointStopping ? 0 : checkSlipstream(racer, allRacers);
    racer.draftStrength += (rawDraft - racer.draftStrength) * damp(5.5, dt);
    racer.drafting = racer.draftStrength > 0.18 && throttle > 0;

    const fwdX = -Math.sin(racer.yaw);
    const fwdZ = -Math.cos(racer.yaw);
    const rightX = Math.cos(racer.yaw);
    const rightZ = -Math.sin(racer.yaw);

    let vFwd = racer.vx * fwdX + racer.vz * fwdZ;
    let vLat = racer.vx * rightX + racer.vz * rightZ;

    const draftMult = racer.drafting ? 1.0 + racer.draftStrength * 0.11 : 1.0;
    if (racer.launchBoostTimer > 0) {
      racer.launchBoostTimer = Math.max(0, racer.launchBoostTimer - dt);
    }
    const launchTorqueMult = racer.launchBoostTimer > 0 ? 1.18 : 1.0;
    const topMs = (racer.nitroActive ? maxSpeedMs * 1.18 : maxSpeedMs) * draftMult;
    const accel = 34.5 * spec.accelFactor * (racer.nitroActive ? 1.66 : 1.0) * (racer.drafting ? 1.14 : 1.0) * launchTorqueMult;

    if (checkpointStopping) {
      // Smooth limousine-like progressive glide to stop at Math Checkpoint (never jarring snap!)
      const glideRate = Math.max(15.0, Math.abs(vFwd) * 2.15);
      if (Math.abs(vFwd) < 0.75) {
        vFwd = 0;
      } else {
        vFwd -= Math.sign(vFwd) * Math.min(Math.abs(vFwd), glideRate * dt);
      }
      vLat *= Math.exp(-8.5 * dt);
      // Gently align car nose with road tangent while gliding into gate
      const roadSample = track.getSampleAtProgress(racer.u);
      const trackYaw = Math.atan2(-roadSample.tan.x, -roadSample.tan.z);
      let yawErr = trackYaw - racer.yaw;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      racer.yaw += yawErr * damp(4.5, dt);
    } else {
      if (throttle > 0 || racer.nitroActive) {
        const ratio = Math.max(0, vFwd / topMs);
        const pull = accel * (1.0 - 0.52 * ratio * ratio);
        vFwd += pull * dt;
      } else {
        vFwd -= vFwd * 0.42 * dt;
      }

      if (brake > 0) {
        if (vFwd > 1.2) {
          vFwd -= 56.0 * dt;
        } else {
          vFwd = Math.max(-18, vFwd - 20.0 * dt);
        }
      }

      if (handbrake) {
        vFwd -= vFwd * 1.55 * dt;
      }

      if (vFwd > topMs) {
        vFwd = vFwd - (vFwd - topMs) * damp(3.8, dt);
      }
    }

    racer.braking = brake > 0 && vFwd > 1.0;

    // Speed-dependent steering + buttery exponential auto-centering when steering keys released
    const targetSteer = steerIn * 0.74 * sensitivity;
    const steerK = steerIn !== 0 ? 10.5 : 13.5;
    racer.steerAngle += (targetSteer - racer.steerAngle) * damp(steerK, dt);

    const speedAbs = Math.abs(vFwd);
    const speedFactor = Math.min(1.0, speedAbs / 11.0);
    const highSpeedStability = 1.0 / (1.0 + Math.pow(speedAbs / 62.0, 1.35));
    const turnRate =
      2.2 *
      spec.handlingFactor *
      (handbrake ? 1.34 : 1.0) *
      speedFactor *
      (0.45 + 0.55 * highSpeedStability);

    const reverseSign = vFwd >= -0.2 ? 1 : -1;
    racer.yaw += racer.steerAngle * turnRate * reverseSign * dt;

    // Progressive lateral grip + controlled handbrake slip
    const grip = (handbrake ? 2.6 : 9.6) * spec.stabilityFactor;
    vLat *= Math.exp(-grip * dt);
    racer.lateralSlip = Math.min(1, Math.abs(vLat) / 13.0);

    const newFwdX = -Math.sin(racer.yaw);
    const newFwdZ = -Math.cos(racer.yaw);
    const newRightX = Math.cos(racer.yaw);
    const newRightZ = -Math.sin(racer.yaw);

    racer.vx = newFwdX * vFwd + newRightX * vLat;
    racer.vz = newFwdZ * vFwd + newRightZ * vLat;

    racer.x += racer.vx * dt;
    racer.z += racer.vz * dt;
    racer.speed = vFwd;
    racer.lastAccelMs = (vFwd - prevSpeed) / Math.max(0.004, dt);

    updateGearbox(racer);

    const kmh = Math.max(0, (Math.abs(vFwd) / maxSpeedMs) * spec.topSpeedKmh);
    racer.displayKmh = racer.speed >= -0.5 ? kmh : -kmh;
    if (kmh > racer.maxSpeedKmh) racer.maxSpeedKmh = kmh;

    return applyTrackProjectionAndBoundaries(racer, track, dt);
  }

  function stepAIPhysics(racer, allRacers, track, dt, difficultyLevel, raceElapsed = 0, totalLaps = 2) {
    const spec = racer.carSpec;
    const player = allRacers.find((x) => x.isPlayer);
    const diffIdx = Math.max(0, Math.min(3, difficultyLevel - 1));
    const diffScale = [0.89, 0.94, 0.985, 1.025][diffIdx];
    const aggression = [0.65, 0.80, 0.94, 1.08][diffIdx];
    const trackLen = Math.max(400, track.totalLength || 1800);
    const baseMaxMs = (spec.topSpeedKmh / 3.6) * 0.88 * diffScale * racer.aiConfig.skillBias;
    const prevSpeed = racer.speed;

    // Elastic Competitive Pack Pacing (-20m to +45m natural pack, >35m catch-up, >60m ease-off)
    let packPaceMult = 1.0;
    let catchupAccelBoost = 1.0;
    if (player && raceElapsed > 1.2) {
      const idx = racer.aiConfig.index || 0;
      const organicWave = Math.sin(raceElapsed * 0.45 + idx * 2.15) * 8.5;
      let targetGapM = (racer.aiConfig.targetGapM ?? 6.0) + organicWave;

      if (difficultyLevel <= 2 && player.totalProgress > totalLaps - 0.16 && targetGapM > 14) {
        targetGapM = 10;
      }

      const gapM = (racer.totalProgress - player.totalProgress) * trackLen;
      const gapErrM = gapM - targetGapM;

      if (gapM < -24) {
        // Dropped >24m behind (and strongly past 35m) -> smooth natural catch-up torque back into mirrors
        const farBehind = -24 - gapM;
        packPaceMult = Math.min(1.28, 1.12 + farBehind * 0.0055);
        catchupAccelBoost = Math.min(1.38, 1.15 + farBehind * 0.007);
      } else if (gapM > 36) {
        // Pulled >36m ahead -> gently ease pace so 2+ rivals always stay inside -20m..+45m!
        packPaceMult = Math.max(0.58, 1.0 - (gapM - 36) * 0.013);
      } else if (gapErrM > 6) {
        packPaceMult = Math.max(0.80, 1.0 - (gapErrM - 6) * 0.008);
      } else if (gapErrM < -6) {
        packPaceMult = Math.min(1.18, 1.0 + (-gapErrM - 6) * 0.008);
        catchupAccelBoost = Math.min(1.22, 1.0 + (-gapErrM - 6) * 0.006);
      }
    }

    // Active 18m Overtaking & Door-to-Door Parallel Racing (AI vs Player AND AI vs AI)
    let emergencySlow = 1.0;
    racer.overtakeCooldown = Math.max(0, racer.overtakeCooldown - dt);
    racer.overtakeSurgeTimer = Math.max(0, (racer.overtakeSurgeTimer || 0) - dt);
    const roadLimitLat = track.halfWidth - 2.6;

    let frontThreat = null;
    let frontDistM = Infinity;
    for (const other of allRacers) {
      if (other.id === racer.id) continue;
      let duSigned = other.u - racer.u;
      if (duSigned > 0.5) duSigned -= 1.0;
      else if (duSigned < -0.5) duSigned += 1.0;
      const distM = duSigned * trackLen;
      const latGap = Math.abs(other.lateral - racer.lateral);

      // Door-to-door beside another car -> hold clean parallel racing line!
      if (Math.abs(distM) < 7.2 && latGap < 3.6) {
        const pushSide = racer.lateral >= other.lateral ? 1 : -1;
        const safeLat = Math.max(-roadLimitLat, Math.min(roadLimitLat, other.lateral + pushSide * 4.3));
        racer.currentLaneTarget = safeLat;
        racer.overtakeCooldown = 0.65;
        frontThreat = null;
        break;
      }

      // Closing within 18m behind slower car -> choose open lane & initiate slipstream overtake!
      if (distM > 1.2 && distM < 18.5 && latGap < 3.5 && distM < frontDistM) {
        frontDistM = distM;
        frontThreat = other;
      }
    }

    if (frontThreat) {
      if (frontDistM < 6.5) emergencySlow = 0.88;
      if (racer.overtakeCooldown <= 0) {
        const leftClearance = frontThreat.lateral - (-roadLimitLat);
        const rightClearance = roadLimitLat - frontThreat.lateral;
        const passLeft = leftClearance >= rightClearance;
        racer.currentLaneTarget = passLeft
          ? Math.max(-roadLimitLat, frontThreat.lateral - 4.7)
          : Math.min(roadLimitLat, frontThreat.lateral + 4.7);
        racer.overtakeCooldown = 1.35;
        racer.overtakeSurgeTimer = 1.55 * Math.min(1.15, aggression);
      }
    } else if (racer.overtakeCooldown <= 0 && Math.random() < 0.025) {
      const pName = racer.aiConfig.personality;
      if (pName === "Slingshotter" && player) {
        let duP = player.u - racer.u;
        if (duP > 0.5) duP -= 1.0;
        else if (duP < -0.5) duP += 1.0;
        const distP = duP * trackLen;
        if (distP > 10 && distP < 42) {
          racer.currentLaneTarget = player.lateral;
        } else {
          racer.currentLaneTarget = racer.aiConfig.lanePref;
        }
      } else {
        racer.currentLaneTarget = racer.aiConfig.lanePref;
      }
    }

    // Smooth exponential lane damping for liquid side-by-side transitions
    if (typeof racer.smoothLane !== "number") racer.smoothLane = racer.currentLaneTarget;
    racer.smoothLane += (racer.currentLaneTarget - racer.smoothLane) * damp(4.6, dt);

    // Multi-point curvature lookahead
    const lookAheadU = (racer.u + 0.022) % 1;
    const midLookU = (racer.u + 0.048) % 1;
    const farLookU = (racer.u + 0.075) % 1;
    const targetSample = track.getSampleAtProgress(lookAheadU);
    const midSample = track.getSampleAtProgress(midLookU);
    const farSample = track.getSampleAtProgress(farLookU);

    const dot1 = Math.max(-1, Math.min(1, targetSample.tan.x * midSample.tan.x + targetSample.tan.z * midSample.tan.z));
    const dot2 = Math.max(-1, Math.min(1, midSample.tan.x * farSample.tan.x + midSample.tan.z * farSample.tan.z));
    const minDot = Math.min(dot1, dot2);
    const cornerSlow = minDot < 0.94 ? 0.85 : minDot < 0.982 ? 0.93 : 1.0;

    // Tactical AI Nitro burst when overtaking, catching up, or attacking on straights
    if (
      minDot > 0.985 &&
      emergencySlow > 0.9 &&
      racer.nitroMeter > 22 &&
      !racer.nitroActive &&
      (racer.overtakeSurgeTimer > 0.8 || packPaceMult > 1.05 || Math.random() < 0.012 * aggression)
    ) {
      racer.nitroActive = true;
      racer.nitroTimer = 1.45;
    }
    if (racer.nitroActive) {
      racer.nitroMeter = Math.max(0, racer.nitroMeter - dt * 26);
      racer.nitroTimer -= dt;
      if (racer.nitroTimer <= 0 || minDot < 0.95) racer.nitroActive = false;
    } else {
      racer.nitroMeter = Math.min(100, racer.nitroMeter + dt * 2.2);
    }

    const overtakeMult = racer.overtakeSurgeTimer > 0 ? 1.08 : 1.0;
    const targetSpeed =
      baseMaxMs *
      cornerSlow *
      emergencySlow *
      packPaceMult *
      overtakeMult *
      (racer.nitroActive ? 1.12 : 1.0);

    const targetX = targetSample.pos.x + targetSample.right.x * racer.smoothLane;
    const targetZ = targetSample.pos.z + targetSample.right.z * racer.smoothLane;

    const desiredYaw = Math.atan2(-(targetX - racer.x), -(targetZ - racer.z));
    let yawDiff = desiredYaw - racer.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    racer.steerAngle = Math.max(-0.6, Math.min(0.6, yawDiff * 1.8));
    racer.yaw += yawDiff * damp(6.8, dt);

    if (racer.speed < targetSpeed) {
      racer.speed += 30.5 * spec.accelFactor * catchupAccelBoost * dt;
      racer.braking = false;
    } else {
      racer.speed -= 32.0 * dt;
      racer.braking = racer.speed - targetSpeed > 4.5;
    }

    const fwdX = -Math.sin(racer.yaw);
    const fwdZ = -Math.cos(racer.yaw);
    racer.vx = fwdX * racer.speed;
    racer.vz = fwdZ * racer.speed;

    racer.x += racer.vx * dt;
    racer.z += racer.vz * dt;
    racer.lastAccelMs = (racer.speed - prevSpeed) / Math.max(0.004, dt);
    updateGearbox(racer);

    const res = applyTrackProjectionAndBoundaries(racer, track, dt);
    if (!racer.finished && racer.totalProgress >= totalLaps) {
      racer.finished = true;
      racer.finishTime = raceElapsed;
    }
    return res;
  }

  function applyTrackProjectionAndBoundaries(racer, track, dt) {
    const proj = track.projectWorldPoint(racer.x, racer.z, racer.hintIndex);
    racer.hintIndex = proj.index;

    racer.y += (proj.pos.y - racer.y) * damp(18, dt);

    const maxLat = track.halfWidth - 1.45;
    let collidedWall = false;
    let impactStrength = 0;

    if (Math.abs(proj.lateral) > maxLat) {
      collidedWall = true;
      const sign = Math.sign(proj.lateral);
      const excess = Math.abs(proj.lateral) - maxLat;
      racer.x -= proj.right.x * sign * excess;
      racer.z -= proj.right.z * sign * excess;

      const vOut = racer.vx * proj.right.x + racer.vz * proj.right.z;
      if (vOut * sign > 0) {
        impactStrength = Math.min(1, Math.abs(vOut) / 22);
        racer.vx -= proj.right.x * vOut * 1.08;
        racer.vz -= proj.right.z * vOut * 1.08;
        const glanceRatio = Math.min(1, Math.abs(vOut) / Math.max(14, Math.abs(racer.speed)));
        const bleed = 1.0 - 0.14 * glanceRatio;
        racer.vx *= bleed;
        racer.vz *= bleed;
        racer.speed *= bleed;
      }

      const trackYaw = Math.atan2(-proj.tan.x, -proj.tan.z);
      let diff = trackYaw - racer.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      racer.yaw += diff * damp(10.5, dt);
    }

    const prevU = racer.u;
    const nextU = proj.u;
    let du = nextU - prevU;
    if (du < -0.5) du += 1.0;
    else if (du > 0.5) du -= 1.0;

    racer.totalProgress += du;
    racer.u = nextU;
    racer.lateral = Math.max(-maxLat, Math.min(maxLat, proj.lateral));
    const onCurb = Math.abs(proj.lateral) > (track.halfWidth - 2.3) && Math.abs(racer.speed) > 12;

    return { collidedWall, impactStrength, proj, onCurb };
  }

  function getCarAxes(racer) {
    const fx = -Math.sin(racer.yaw);
    const fz = -Math.cos(racer.yaw);
    const rx = Math.cos(racer.yaw);
    const rz = -Math.sin(racer.yaw);
    return { fx, fz, rx, rz, halfW: 1.04, halfL: 2.38 };
  }

  function resolveCarCollisions(racers) {
    const events = [];

    for (let i = 0; i < racers.length; i++) {
      for (let j = i + 1; j < racers.length; j++) {
        const a = racers[i];
        const b = racers[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (dx * dx + dz * dz > 28) continue;

        const obbA = getCarAxes(a);
        const obbB = getCarAxes(b);

        const axes = [
          [obbA.rx, obbA.rz],
          [obbA.fx, obbA.fz],
          [obbB.rx, obbB.rz],
          [obbB.fx, obbB.fz],
        ];

        let minOverlap = Infinity;
        let mtvX = 0;
        let mtvZ = 0;
        let separated = false;

        for (const [ax, az] of axes) {
          const distCenter = Math.abs(dx * ax + dz * az);
          const projA =
            obbA.halfW * Math.abs(obbA.rx * ax + obbA.rz * az) +
            obbA.halfL * Math.abs(obbA.fx * ax + obbA.fz * az);
          const projB =
            obbB.halfW * Math.abs(obbB.rx * ax + obbB.rz * az) +
            obbB.halfL * Math.abs(obbB.fx * ax + obbB.fz * az);
          const overlap = projA + projB - distCenter;
          if (overlap <= 0) {
            separated = true;
            break;
          }
          if (overlap < minOverlap) {
            minOverlap = overlap;
            const dir = dx * ax + dz * az >= 0 ? 1 : -1;
            mtvX = ax * dir;
            mtvZ = az * dir;
          }
        }

        if (separated) continue;

        a.x -= mtvX * minOverlap * 0.52;
        a.z -= mtvZ * minOverlap * 0.52;
        b.x += mtvX * minOverlap * 0.52;
        b.z += mtvZ * minOverlap * 0.52;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relNormal = rvx * mtvX + rvz * mtvZ;
        if (relNormal < 0) {
          const impulse = -relNormal * 0.65;
          a.vx -= mtvX * impulse;
          a.vz -= mtvZ * impulse;
          b.vx += mtvX * impulse;
          b.vz += mtvZ * impulse;

          if (!a.isPlayer) {
            a.speed = Math.max(0, a.speed * 0.92);
            a.currentLaneTarget = Math.max(-7, Math.min(7, a.lateral - 2.5));
          }
          if (!b.isPlayer) {
            b.speed = Math.max(0, b.speed * 0.92);
            b.currentLaneTarget = Math.max(-7, Math.min(7, b.lateral + 2.5));
          }

          if (a.isPlayer || b.isPlayer) {
            events.push({ intensity: Math.min(1, Math.abs(relNormal) / 16) });
          }
        }
      }
    }
    return events;
  }

  function resetRacerToTrack(racer, track) {
    const s = track.getSampleAtProgress(racer.u);
    racer.x = s.pos.x;
    racer.y = s.pos.y;
    racer.z = s.pos.z;
    racer.vx = 0;
    racer.vz = 0;
    racer.speed = 0;
    racer.lastAccelMs = 0;
    racer.gear = 1;
    racer.rpm = 1200;
    racer.steerAngle = 0;
    racer.drafting = false;
    racer.draftStrength = 0;
    racer.yaw = Math.atan2(-s.tan.x, -s.tan.z);
  }

  global.ApexPhysics = {
    AI_ROSTER,
    createRacerState,
    stepCountdownRev,
    distPointToSegSqXZ,
    stepPlayerPhysics,
    stepAIPhysics,
    resolveCarCollisions,
    resetRacerToTrack,
  };
})(window);

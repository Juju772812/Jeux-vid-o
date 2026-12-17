import * as THREE from "three";

const menu = document.querySelector(".hero");
const topbar = document.querySelector(".topbar");
const footer = document.querySelector(".bottom-bar");
const gameScreen = document.querySelector("#game-screen");
const playButton = document.querySelector("#play-button");
const exitButton = document.querySelector("#exit-game");
const canvas = document.querySelector("#game-canvas");
const minimapCanvas = document.querySelector("#minimap-canvas");
const minimapContext = minimapCanvas?.getContext("2d");
const hint = document.querySelector("#game-hint");
const missionButton = document.querySelector("#mission-button");
const missionPanel = document.querySelector("#mission-panel");
const missionStartButton = document.querySelector("#mission-start");
const missionStatus = document.querySelector("#mission-status");
const creditsCounter = document.querySelector("#credits-count");
const gearButton = document.querySelector("#gear-button");
const gearPanel = document.querySelector("#gear-panel");
const gearCurrent = document.querySelector("#gear-current");
const jumpButton = document.querySelector("#jump-button");
const cameraButton = document.querySelector("#camera-button");
const vehicleButton = document.querySelector("#vehicle-button");
const modeLabel = document.querySelector("#mode-label");
const stick = document.querySelector("#move-stick");
const stickKnob = stick?.querySelector(".stick-knob");
let renderer, scene, camera, player, playerBody, playerHead, animationFrame;
let car, carWheels = [], inVehicle = false;
let garagePanel, garageOpen = false;
const garageDoor = new THREE.Vector3(24, 0, -9.5);
let sunLight, hemiLight, dayClock = 0.28;
let weatherClock = 0;
let rainLines, rainPositions, cloudGroup;
const weatherLabel = document.querySelector("#weather-label");
const streetLamps = [];
const trafficSignals = [];
const collectibles = [];
const collectedTokenIds = new Set();
let collectedCount = 0;
let credits = 0;
let missionActive = false;
let missionStage = 0;
let missionComplete = false;
let activeExtraMission = null;
const completedExtraMissions = new Set();
const extraMissionStatus = document.querySelector("#extra-mission-status");
let collectibleCounter = document.querySelector("#collectible-count");
let interiorMode = false;
const shopDoor = new THREE.Vector3(0, 0, 17.5);
const interiorOrigin = new THREE.Vector3(140, 0, 140);
let outsidePosition = new THREE.Vector3(0, 0, 17.5);
const traffic = [];
const pedestrians = [];
let running = false;
let yaw = 0;
let cameraYaw = 0;
let jumpVelocity = 0;
let onGround = true;
let currentGear = "LAMPE";
const keys = new Set();
const moveInput = { x: 0, y: 0 };
const clock = new THREE.Clock();

function material(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addBox(parent, width, height, depth, x, y, z, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createCar() {
  const carGroup = new THREE.Group();
  const bodyMat = material(0x287f78, 0.45);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x29414a, metalness: 0.25, roughness: 0.2 });
  const tireMat = material(0x171b1d);
  const carBody = addBox(carGroup, 2.15, 0.72, 4.1, 0, 0.72, 0, bodyMat);
  carGroup.userData.paintMaterial = bodyMat;
  carGroup.userData.carBody = carBody;
  addBox(carGroup, 1.65, 0.78, 2.15, 0, 1.42, -0.18, glassMat);
  addBox(carGroup, 1.9, 0.13, 0.8, 0, 1.1, 1.55, bodyMat);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0x5c4218 });
  addBox(carGroup, 0.42, 0.2, 0.08, -0.68, 0.82, 2.07, lampMat);
  addBox(carGroup, 0.42, 0.2, 0.08, 0.68, 0.82, 2.07, lampMat);
  for (const x of [-1.08, 1.08]) {
    for (const z of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.45, z);
      wheel.castShadow = true;
      carGroup.add(wheel);
      carWheels.push(wheel);
    }
  }
  carGroup.position.set(4, 0, -4);
  scene.add(carGroup);
  return carGroup;
}

function createTrafficVehicle(color, x, z, direction) {
  const group = new THREE.Group();
  const bodyMat = material(color, 0.48);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x304b55, roughness: 0.25, metalness: 0.15 });
  const tireMat = material(0x171b1d);
  addBox(group, 1.85, 0.62, 3.5, 0, 0.65, 0, bodyMat);
  addBox(group, 1.48, 0.72, 1.8, 0, 1.25, -0.15, glassMat);
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0x55401b });
  addBox(group, 0.32, 0.15, 0.06, -0.58, 0.72, 1.78, lamp);
  addBox(group, 0.32, 0.15, 0.06, 0.58, 0.72, 1.78, lamp);
  const wheels = [];
  for (const wx of [-0.94, 0.94]) for (const wz of [-1.12, 1.12]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.36, wz);
    group.add(wheel);
    wheels.push(wheel);
  }
  group.position.set(x, 0, z);
  group.rotation.y = direction > 0 ? Math.PI / 2 : -Math.PI / 2;
  scene.add(group);
  traffic.push({ group, wheels, direction, speed: 4.2 + traffic.length % 3 * 0.8 });
}

function createPedestrian(x, z, phase) {
  const person = new THREE.Group();
  const colors = [0x9b654d, 0x496b8c, 0x8b8050, 0x765d82];
  const shirt = material(colors[pedestrians.length % colors.length]);
  const skin = material(0xc98e69);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.55, 3, 6), shirt);
  body.position.y = 0.72;
  body.castShadow = true;
  person.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 7), skin);
  head.position.y = 1.28;
  person.add(head);
  person.position.set(x, 0, z);
  scene.add(person);
  pedestrians.push({ person, phase, originX: x, originZ: z });
}

function updateAmbientLife(delta) {
  for (const vehicle of traffic) {
    vehicle.group.position.x += vehicle.direction * vehicle.speed * delta;
    if (vehicle.group.position.x > 108) vehicle.group.position.x = -108;
    if (vehicle.group.position.x < -108) vehicle.group.position.x = 108;
    vehicle.wheels.forEach(wheel => { wheel.rotation.x += vehicle.speed * delta; });
  }
  for (const walker of pedestrians) {
    walker.phase += delta * 0.55;
    walker.person.position.x = walker.originX + Math.sin(walker.phase) * 5.5;
    walker.person.position.z = walker.originZ + Math.cos(walker.phase * 0.7) * 0.65;
    walker.person.rotation.y = Math.cos(walker.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
  }
}



function createCollectibles() {
  const positions = [[0, 0, 14], [18, 0, 0], [-18, 0, 0], [0, 0, -18], [36, 0, 10], [-36, 0, -10], [54, 0, -4], [-54, 0, 4]];
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd45c, metalness: 0.65, roughness: 0.28, emissive: 0x68420a, emissiveIntensity: 0.35 });
  collectedCount = collectedTokenIds.size;
  positions.forEach(([x, y, z], index) => {
    if (collectedTokenIds.has(index)) return;
    const token = new THREE.Group();
    token.userData.tokenId = index;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.16, 10, 20), gold);
    ring.rotation.x = Math.PI / 2;
    token.add(ring);
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16), gold);
    center.rotation.x = Math.PI / 2;
    token.add(center);
    token.position.set(x, 1.15, z);
    token.userData.phase = index * 0.8;
    scene.add(token);
    collectibles.push(token);
  });
  updateCollectibleCounter();
}

function updateCollectibleCounter() {
  if (collectibleCounter) collectibleCounter.textContent = `JETONS : ${collectedCount}/${collectibles.length}`;
}

function updateCollectibles(delta) {
  const collector = inVehicle ? car : player;
  if (!collector || interiorMode) return;
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const token = collectibles[i];
    token.rotation.y += delta * 1.8;
    token.position.y = 1.15 + Math.sin(performance.now() * 0.002 + token.userData.phase) * 0.16;
    if (collector.position.distanceTo(token.position) < 1.8) {
      scene.remove(token);
      collectibles.splice(i, 1);
      collectedTokenIds.add(token.userData.tokenId);
      collectedCount++;
      saveProgress();
      updateCollectibleCounter();
      if (hint) hint.textContent = `Jeton récupéré ! ${collectedCount} sur 8 trouvés.`;
    }
  }
}

function updateCreditsCounter() {
  if (creditsCounter) creditsCounter.textContent = `CRÉDITS : ${credits}`;
}

const SAVE_KEY = "los-santos-reborn-save-v1";

function saveProgress() {
  try {
    const data = {
      credits,
      collectedTokenIds: [...collectedTokenIds],
      missionActive,
      missionStage,
      missionComplete,
      activeExtraMission,
      completedExtraMissions: [...completedExtraMissions]
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("Sauvegarde locale indisponible.", error);
  }
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return;
    credits = Number.isFinite(data.credits) ? Math.max(0, Math.floor(data.credits)) : 0;
    if (Array.isArray(data.collectedTokenIds)) {
      data.collectedTokenIds.forEach(id => {
        if (Number.isInteger(id) && id >= 0 && id < 8) collectedTokenIds.add(id);
      });
    }
    collectedCount = collectedTokenIds.size;
    missionComplete = data.missionComplete === true;
    missionActive = data.missionActive === true && !missionComplete;
    missionStage = missionActive && data.missionStage === 1 ? 1 : 0;
    completedExtraMissions.clear();
    if (Array.isArray(data.completedExtraMissions)) {
      data.completedExtraMissions.forEach(id => {
        if (id === "collect" || id === "explore") completedExtraMissions.add(id);
      });
    }
    activeExtraMission = ["collect", "explore"].includes(data.activeExtraMission) && !completedExtraMissions.has(data.activeExtraMission) && missionComplete
      ? data.activeExtraMission
      : null;
  } catch (error) {
    console.warn("Impossible de lire la sauvegarde locale.", error);
  }
}

function refreshMissionStatus() {
  if (missionStatus) {
    if (missionComplete) missionStatus.textContent = "Mission du quartier terminée ! Récompense déjà obtenue.";
    else if (missionActive) missionStatus.textContent = missionStage === 1 ? "Objectif 2/2 : rends-toi au garage." : "Objectif 1/2 : rends-toi à la boutique du quartier.";
    else missionStatus.textContent = "Prêt à partir ? Lance la mission pour afficher ton objectif.";
  }
  if (extraMissionStatus) {
    if (activeExtraMission === "collect") extraMissionStatus.textContent = "Mission en cours : récupère 4 jetons au total dans la ville.";
    else if (activeExtraMission === "explore") extraMissionStatus.textContent = "Mission en cours : rejoins le carrefour central.";
    else if (completedExtraMissions.size === 2) extraMissionStatus.textContent = "Toutes les missions secondaires sont terminées !";
    else if (!missionComplete) extraMissionStatus.textContent = "Termine la mission du quartier pour débloquer ces deux missions.";
    else extraMissionStatus.textContent = "Missions secondaires débloquées : choisis ton objectif.";
  }
}

function startCityMission() {
  if (missionComplete) {
    if (missionStatus) missionStatus.textContent = "Mission terminée ! Récompense déjà obtenue.";
    return;
  }
  missionActive = true;
  missionStage = 0;
  if (missionStatus) missionStatus.textContent = "Objectif 1/2 : rends-toi à la boutique du quartier.";
  if (hint) hint.textContent = "Mission lancée : visite la boutique, puis le garage.";
  saveProgress();
}

function startExtraMission(id) {
  if (!missionComplete) {
    if (extraMissionStatus) extraMissionStatus.textContent = "Termine d’abord la mission du quartier pour débloquer ces missions.";
    return;
  }
  if (completedExtraMissions.has(id)) {
    if (extraMissionStatus) extraMissionStatus.textContent = "Cette mission est déjà terminée : récompense obtenue.";
    return;
  }
  activeExtraMission = id;
  if (extraMissionStatus) extraMissionStatus.textContent = id === "collect" ? "Objectif : récupère 4 jetons au total dans la ville." : "Objectif : rejoins le carrefour central de la ville.";
  if (hint) hint.textContent = "Nouvelle mission lancée ! Consulte le panneau MISSIONS pour suivre l’objectif.";
  saveProgress();
}

function completeExtraMission(id, reward) {
  activeExtraMission = null;
  completedExtraMissions.add(id);
  credits += reward;
  updateCreditsCounter();
  const label = id === "collect" ? "Collectionneur" : "Retour au centre";
  if (extraMissionStatus) extraMissionStatus.textContent = `${label} terminée ! +${reward} crédits. Récompense obtenue.`;
  if (hint) hint.textContent = `Mission réussie ! +${reward} crédits.`;
  saveProgress();
}

function updateMission() {
  if (!player) return;
  const actor = inVehicle ? car : player;
  if (missionActive && missionStage === 0 && !interiorMode && actor.position.distanceTo(shopDoor) < 5.5) {
    missionStage = 1;
    if (missionStatus) missionStatus.textContent = "Objectif 2/2 : rends-toi au garage.";
    if (hint) hint.textContent = "Bien joué ! Prochaine étape : le garage.";
    saveProgress();
  } else if (missionActive && missionStage === 1 && actor.position.distanceTo(garageDoor) < 7) {
    missionActive = false;
    missionComplete = true;
    credits += 250;
    updateCreditsCounter();
    if (missionStatus) missionStatus.textContent = "Mission réussie ! +250 crédits. Tu peux continuer à explorer.";
    if (hint) hint.textContent = "Mission terminée ! Tu as gagné 250 crédits.";
    saveProgress();
    refreshMissionStatus();
  }
  if (activeExtraMission === "collect" && collectedCount >= 4) completeExtraMission("collect", 150);
  if (activeExtraMission === "explore" && !interiorMode && actor.position.distanceTo(new THREE.Vector3(0, 0, 0)) < 5) completeExtraMission("explore", 200);
}

function updateMinimap() {
  if (!minimapContext || !minimapCanvas || !player) return;
  const ctx = minimapContext;
  const size = minimapCanvas.width;
  const scale = size / 360;
  const point = (x, z) => ({ x: (x + 180) * scale, y: (z + 180) * scale });

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#29463e";
  ctx.fillRect(0, 0, size, size);
  const parkTop = point(-111, 111);
  ctx.fillStyle = "#477b54"; ctx.fillRect(parkTop.x, parkTop.y, 112 * scale, 52 * scale);
  const homesTop = point(108, -55);
  ctx.fillStyle = "#8d9c83"; ctx.fillRect(homesTop.x, homesTop.y, 65 * scale, 110 * scale);

  // Quartiers et rues principales vus du dessus.
  ctx.fillStyle = "#b8b39e";
  ctx.fillRect(0, 171 * scale, size, 18 * scale);
  ctx.fillRect(171 * scale, 0, 18 * scale, size);
  ctx.fillRect(280 * scale, 171 * scale, 75 * scale, 18 * scale);
  ctx.fillRect(171 * scale, 280 * scale, 18 * scale, 75 * scale);
  ctx.fillStyle = "#e7dfc8";
  ctx.fillRect(0, 168 * scale, size, 3 * scale);
  ctx.fillRect(0, 189 * scale, size, 3 * scale);
  ctx.fillRect(168 * scale, 0, 3 * scale, size);
  ctx.fillRect(189 * scale, 0, 3 * scale, size);
  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 1.5 * scale;
  ctx.setLineDash([5 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.moveTo(0, 180 * scale); ctx.lineTo(size, 180 * scale);
  ctx.moveTo(180 * scale, 0); ctx.lineTo(180 * scale, size);
  ctx.stroke();
  ctx.setLineDash([]);

  const dot = (x, z, color, radius = 4) => {
    const p = point(x, z);
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * scale, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5 * scale;
    ctx.strokeStyle = "#f7f5e9";
    ctx.stroke();
  };

  // Points d'intérêt : boutique, garage et jetons encore disponibles.
  dot(0, 25, "#55d8b2", 5);
  dot(24, 0, "#e5a84b", 5);
  dot(-55, 137, "#75c879", 6);
  dot(132, 0, "#b9d1a0", 6);
  for (const token of collectibles) {
    dot(token.position.x, token.position.z, "#ffd45c", 2.8);
  }

  const marker = interiorMode ? point(0, 25) : point(
    (inVehicle ? car : player).position.x,
    (inVehicle ? car : player).position.z
  );
  ctx.save();
  ctx.translate(marker.x, marker.y);
  ctx.rotate(-(inVehicle ? car.rotation.y : player.rotation.y));
  ctx.beginPath();
  ctx.moveTo(0, -7 * scale);
  ctx.lineTo(5 * scale, 5 * scale);
  ctx.lineTo(-5 * scale, 5 * scale);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#153d35";
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();
  ctx.restore();
}

function createWeather() {
  cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xe7eef0, roughness: 1, transparent: true, opacity: 0.78 });
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    const x = (i % 4) * 78 - 117;
    const z = Math.floor(i / 4) * 92 - 92;
    for (let puff = 0; puff < 4; puff++) {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(5 + (puff % 2) * 1.8, 8, 6), cloudMat);
      sphere.position.set((puff - 1.5) * 4.2, (puff % 2) * 1.2, (puff % 3) * 1.4);
      cloud.add(sphere);
    }
    cloud.position.set(x, 43 + (i % 3) * 3, z);
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);

  const count = 360;
  rainPositions = new Float32Array(count * 2 * 3);
  for (let i = 0; i < count; i++) {
    const x = Math.random() * 320 - 160;
    const y = Math.random() * 52;
    const z = Math.random() * 320 - 160;
    const offset = i * 6;
    rainPositions.set([x, y, z, x - 0.45, y - 2.2, z], offset);
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainMaterial = new THREE.LineBasicMaterial({ color: 0xb9d8e8, transparent: true, opacity: 0.62 });
  rainLines = new THREE.LineSegments(rainGeometry, rainMaterial);
  rainLines.visible = false;
  scene.add(rainLines);
}

function updateWeather(delta) {
  weatherClock = (weatherClock + delta) % 90;
  const raining = weatherClock >= 42 && weatherClock < 64;
  if (rainLines) rainLines.visible = raining;
  if (cloudGroup) {
    cloudGroup.children.forEach((cloud, index) => {
      cloud.position.x += delta * (raining ? 1.8 : 0.65);
      if (cloud.position.x > 175) cloud.position.x = -175;
      cloud.position.z = Math.sin(weatherClock * 0.08 + index) * 2 + (Math.floor(index / 4) * 92 - 92);
    });
  }
  if (raining && rainLines) {
    for (let i = 0; i < rainPositions.length; i += 6) {
      rainPositions[i + 1] -= 30 * delta;
      rainPositions[i + 4] -= 30 * delta;
      rainPositions[i + 2] += 3 * delta;
      rainPositions[i + 5] += 3 * delta;
      if (rainPositions[i + 1] < 0) {
        const x = Math.random() * 320 - 160;
        const z = Math.random() * 320 - 160;
        const y = 42 + Math.random() * 12;
        rainPositions[i] = x; rainPositions[i + 1] = y; rainPositions[i + 2] = z;
        rainPositions[i + 3] = x - 0.45; rainPositions[i + 4] = y - 2.2; rainPositions[i + 5] = z;
      }
    }
    rainLines.geometry.attributes.position.needsUpdate = true;
  }
  if (scene) {
    const overcast = raining ? 0.22 : 0;
    scene.background.lerp(new THREE.Color(0x687d8c), overcast * delta);
    scene.fog.color.copy(scene.background);
  }
  if (weatherLabel) weatherLabel.textContent = raining ? "MÉTÉO : PLUIE" : "MÉTÉO : ÉCLAIRCIES";
}

function buildCity() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9bc0c2);
  scene.fog = new THREE.Fog(0x9bc0c2, 85, 330);

  camera = new THREE.PerspectiveCamera(62, 1, 0.1, 440);
  camera.position.set(0, 7, 12);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  hemiLight = new THREE.HemisphereLight(0xd8efff, 0x65705a, 2.0);
  scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xffe0b5, 2.2);
  const sun = sunLight;
  sun.position.set(-35, 65, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -180;
  sun.shadow.camera.right = 180;
  sun.shadow.camera.top = 180;
  sun.shadow.camera.bottom = -180;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), material(0x829b7b));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  createWeather();

  car = createCar();
  createCollectibles();

  const roadMat = material(0x303b40);
  const lineMat = material(0xe4d6a8);
  const sidewalkMat = material(0xb9b4a1);
  // Two crossing avenues and their sidewalks.
  addBox(scene, 18, 0.12, 210, 0, 0.04, 0, roadMat);
  addBox(scene, 210, 0.12, 18, 0, 0.05, 0, roadMat);
  addBox(scene, 0.22, 0.025, 210, 0, 0.11, 0, lineMat);
  addBox(scene, 210, 0.025, 0.22, 0, 0.12, 0, lineMat);
  for (const side of [-1, 1]) {
    addBox(scene, 3.2, 0.3, 210, side * 10.6, 0.15, 0, sidewalkMat);
    addBox(scene, 210, 0.3, 3.2, 0, 0.15, side * 10.6, sidewalkMat);
  }

  // Routes prolongées vers les nouveaux quartiers.
  addBox(scene, 75, 0.12, 18, 137.5, 0.04, 0, roadMat);
  addBox(scene, 18, 0.12, 75, 0, 0.04, 137.5, roadMat);
  addBox(scene, 75, 0.3, 3.2, 137.5, 0.15, 10.6, sidewalkMat);
  addBox(scene, 75, 0.3, 3.2, 137.5, 0.15, -10.6, sidewalkMat);
  addBox(scene, 3.2, 0.3, 75, 10.6, 0.15, 137.5, sidewalkMat);
  addBox(scene, 3.2, 0.3, 75, -10.6, 0.15, 137.5, sidewalkMat);

  const buildingMats = [0xb9a58c, 0x8f9b9b, 0xc3b9a5, 0x788b91, 0xc8a58d, 0x9caaa0].map(c => material(c));
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x263e49, roughness: 0.38, metalness: 0.25 });
  let seed = 41;
  const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

  // Low-rise blocks make a small, walkable downtown around the crossroads.
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) continue;
      const x = gx * 27 + (rand() - 0.5) * 5;
      const z = gz * 27 + (rand() - 0.5) * 5;
      const w = 10 + rand() * 7;
      const d = 10 + rand() * 7;
      const h = 7 + rand() * 22;
      const building = addBox(scene, w, h, d, x, h / 2, z, buildingMats[Math.floor(rand() * buildingMats.length)]);
      // Simple window bands on the visible front face.
      const floors = Math.max(2, Math.floor(h / 3.2));
      for (let floor = 0; floor < floors; floor++) {
        const y = 1.7 + floor * 3;
        if (y > h - 0.7) break;
        for (let col = -1; col <= 1; col++) {
          const win = addBox(scene, 1.35, 1.15, 0.08, x + col * (w / 3.5), y, z + d / 2 + 0.045, windowMat);
          win.castShadow = false;
        }
      }
      building.userData.cityBlock = true;
    }
  }

  // Quartier résidentiel à l'est : maisons, toits et petits jardins.
  const homeMats = [0xc7ad8d, 0xb7c4b0, 0xd1c2a8].map(color => material(color));
  const roofMat = material(0x52676a);
  for (const [hx, hz, tone] of [[116, -27, 0], [148, -27, 1], [116, 27, 2], [148, 27, 0]]) {
    addBox(scene, 15, 7, 15, hx, 3.5, hz, homeMats[tone]);
    addBox(scene, 16, 1.1, 16, hx, 7.55, hz, roofMat);
    addBox(scene, 2.2, 2.8, 0.12, hx, 1.8, hz + 7.58, windowMat);
    addBox(scene, 2.2, 2.8, 0.12, hx - 4.2, 1.8, hz + 7.58, windowMat);
    addBox(scene, 4.2, 0.12, 5, hx - 11, 0.08, hz + 10, material(0x6d9667));
  }

  // Parc au nord : pelouses, chemins, bancs et arbres.
  addBox(scene, 112, 0.08, 52, -55, 0.02, 137, material(0x6f9a68));
  addBox(scene, 100, 0.1, 5, -55, 0.08, 122, material(0xc9bd9e));
  addBox(scene, 5, 0.1, 42, -55, 0.08, 137, material(0xc9bd9e));
  const parkTrunk = material(0x70543a);
  const parkLeaves = [0x47775b, 0x5b845e, 0x718c5c].map(color => material(color));
  for (const [tx, tz] of [[-100, 119], [-82, 151], [-62, 158], [-35, 151], [-12, 158], [-95, 140], [-72, 119], [-42, 119], [-20, 139]]) {
    addBox(scene, 0.65, 3.2, 0.65, tx, 1.6, tz, parkTrunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), parkLeaves[Math.abs(Math.round(tx + tz)) % parkLeaves.length]);
    crown.position.set(tx, 4.3, tz); crown.castShadow = true; scene.add(crown);
  }
  for (const bx of [-88, -48, -8]) {
    addBox(scene, 3.2, 0.35, 0.65, bx, 0.65, 130, material(0x765c43));
    addBox(scene, 3.2, 0.35, 0.35, bx, 1.05, 130.15, material(0x765c43));
  }

  // A small original neighbourhood shop with a clearly visible entrance.
  const shop = new THREE.Group();
  const shopWall = material(0xd0b99a);
  const shopTrim = material(0x365b5c);
  const shopGlass = new THREE.MeshStandardMaterial({ color: 0x6f9da0, roughness: 0.22, metalness: 0.12 });
  addBox(shop, 12, 7, 0.7, 0, 3.5, -4, shopWall);
  addBox(shop, 12, 7, 0.7, 0, 3.5, 4, shopWall);
  addBox(shop, 0.7, 7, 8, -6, 3.5, 0, shopWall);
  addBox(shop, 0.7, 7, 8, 6, 3.5, 0, shopWall);
  addBox(shop, 4.7, 0.7, 0.7, -3.65, 6.65, -4, shopWall);
  addBox(shop, 4.7, 0.7, 0.7, 3.65, 6.65, -4, shopWall);
  addBox(shop, 2.6, 0.7, 0.7, 0, 6.65, -4, shopTrim);
  addBox(shop, 3.8, 0.25, 0.25, 0, 6.1, -4.43, shopTrim);
  addBox(shop, 3.8, 2.5, 0.12, -4.05, 2.4, -4.42, shopGlass);
  addBox(shop, 3.8, 2.5, 0.12, 4.05, 2.4, -4.42, shopGlass);
  addBox(shop, 1.8, 3.3, 0.18, 0, 1.65, -4.42, shopTrim);
  addBox(shop, 0.12, 3.1, 0.08, 0, 1.55, -4.55, shopGlass);
  shop.position.set(0, 0, 25);
  scene.add(shop);
  addBox(scene, 14, 0.25, 10, 0, 0.12, 25, material(0x77766b));

  // Garage de personnalisation, placé sur le côté de l'avenue.
  const garage = new THREE.Group();
  const garageWall = material(0x687b7b);
  const garageTrim = material(0x263c40);
  addBox(garage, 0.6, 6, 16, -6, 3, 0, garageWall);
  addBox(garage, 0.6, 6, 16, 6, 3, 0, garageWall);
  addBox(garage, 12, 6, 0.6, 0, 3, 8, garageWall);
  addBox(garage, 12, 0.6, 16, 0, 6, 0, garageTrim);
  addBox(garage, 12, 0.5, 0.7, 0, 5.7, -8, garageTrim);
  addBox(garage, 0.35, 4.8, 0.35, -5.7, 2.4, -7.5, garageTrim);
  addBox(garage, 0.35, 4.8, 0.35, 5.7, 2.4, -7.5, garageTrim);
  const signMat = new THREE.MeshStandardMaterial({ color: 0x85e0c9, emissive: 0x1b5b4c, emissiveIntensity: 0.6 });
  addBox(garage, 7, 1.1, 0.3, 0, 5.2, -8.35, signMat);
  garage.position.set(24, 0, 0);
  scene.add(garage);


  // A furnished, walkable shop interior in a separate pocket of the map.
  const room = new THREE.Group();
  const floorMat = material(0xb99f7b);
  const insideWall = material(0xe4d8c3);
  addBox(room, 14, 0.25, 10, 0, 0, 0, floorMat);
  addBox(room, 14, 6, 0.3, 0, 3, -5, insideWall);
  addBox(room, 14, 6, 0.3, 0, 3, 5, insideWall);
  addBox(room, 0.3, 6, 10, -7, 3, 0, insideWall);
  addBox(room, 0.3, 6, 10, 7, 3, 0, insideWall);
  addBox(room, 14, 0.2, 10, 0, 6, 0, material(0x9d927f));
  addBox(room, 5.2, 0.8, 1.1, -3.4, 0.55, -2.1, material(0x78583f));
  addBox(room, 4.2, 1.4, 0.35, -3.4, 1.55, -2.45, material(0x527b78));
  addBox(room, 3.6, 0.9, 1.4, 3.1, 0.55, 1.8, material(0x8c6547));
  addBox(room, 2.8, 0.12, 0.8, 3.1, 1.08, 1.8, material(0xd2b47c));
  const warmLamp = new THREE.PointLight(0xffdca6, 18, 18);
  warmLamp.position.set(0, 4.8, 0);
  room.add(warmLamp);
  room.position.copy(interiorOrigin);
  scene.add(room);

  // Passages piétons aux abords du carrefour.
  const crosswalkMat = material(0xf1eee0);
  for (const side of [-1, 1]) {
    for (let stripe = 0; stripe < 7; stripe++) {
      addBox(scene, 1.15, 0.035, 0.55, side * (11.8 + stripe * 0.92), 0.14, -12.1, crosswalkMat);
      addBox(scene, 0.55, 0.035, 1.15, -12.1, 0.14, side * (11.8 + stripe * 0.92), crosswalkMat);
    }
  }

  // Feux tricolores décoratifs avec alternance automatique.
  const poleMat = material(0x343b3c);
  const signalHousing = material(0x202728);
  const signalBulbs = [];
  for (const [sx, sz] of [[-11, -11], [11, 11], [-11, 11], [11, -11]]) {
    const pole = new THREE.Group();
    addBox(pole, 0.18, 5.2, 0.18, 0, 2.6, 0, poleMat);
    addBox(pole, 0.72, 1.9, 0.55, 0, 4.65, 0, signalHousing);
    const bulbs = [];
    for (let i = 0; i < 3; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), new THREE.MeshStandardMaterial({
        color: [0xff3328, 0xffc928, 0x35d46b][i], emissive: [0x000000, 0x000000, 0x000000][i]
      }));
      bulb.position.set(0, 5.25 - i * 0.58, 0.29);
      pole.add(bulb);
      bulbs.push(bulb);
    }
    pole.position.set(sx, 0, sz);
    scene.add(pole);
    trafficSignals.push({ bulbs, offset: trafficSignals.length * 2.2 });
  }

  // Trees and lampadaires équipés d'une lumière qui s'allume le soir.
  const trunkMat = material(0x70543a);
  const leafMats = [material(0x47775b), material(0x5b845e), material(0x718c5c)];
  for (let i = -4; i <= 4; i++) {
    for (const side of [-1, 1]) {
      const x = i * 18 + side * 13.2;
      const z = (i % 2) * 8 - 4;
      addBox(scene, 0.5, 2.5, 0.5, x, 1.25, z, trunkMat);
      if (i % 2 === 0) {
        const lampPost = new THREE.Group();
        addBox(lampPost, 0.16, 5.5, 0.16, 0, 2.75, 0, poleMat);
        addBox(lampPost, 1.1, 0.14, 0.14, 0.45, 5.35, 0, poleMat);
        const shade = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe4a6, emissive: 0xffc66b, emissiveIntensity: 0.0 }));
        shade.position.set(0.9, 5.2, 0);
        lampPost.add(shade);
        const glow = new THREE.PointLight(0xffd58a, 0, 15);
        glow.position.set(0.9, 5.05, 0);
        lampPost.add(glow);
        lampPost.position.set(x + side * 1.2, 0, z);
        scene.add(lampPost);
        streetLamps.push({ shade, glow });
      }
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), leafMats[(i + 4) % leafMats.length]);
      crown.position.set(x, 3.5, z);
      crown.castShadow = true;
      scene.add(crown);
    }
  }

  // Player avatar: a simple, original low-poly explorer.
  player = new THREE.Group();
  player.position.set(0, 0, 4);
  const jacket = material(0x2d756b);
  const skin = material(0xc98e69);
  playerBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.85, 4, 8), jacket);
  playerBody.position.y = 1.05;
  playerBody.castShadow = true;
  player.add(playerBody);
  playerHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), skin);
  playerHead.position.y = 1.95;
  playerHead.castShadow = true;
  player.add(playerHead);
  const backpack = addBox(player, 0.62, 0.72, 0.25, 0, 1.1, -0.48, material(0x263d45));
  backpack.castShadow = true;
  scene.add(player);

  // Calm ambient traffic stays on the main avenue.
  createTrafficVehicle(0xc45c43, -72, -4.7, 1);
  createTrafficVehicle(0xd6b34f, 65, 4.7, -1);
  createTrafficVehicle(0x587f9a, -18, -4.7, 1);
  createTrafficVehicle(0x8b9b8a, 28, 4.7, -1);

  // Pedestrians stroll along the sidewalks, away from the roadway.
  createPedestrian(-20, 10.7, 0.2);
  createPedestrian(18, 10.7, 2.4);
  createPedestrian(-38, -10.7, 4.1);
  createPedestrian(42, -10.7, 1.2);

  resizeGame();
  window.addEventListener("resize", resizeGame);
}

function updateDayNight(delta) {
  dayClock = (dayClock + delta * 0.006) % 1;
  const daylight = Math.max(0, Math.sin(dayClock * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
  const night = 1 - daylight;
  if (sunLight) {
    sunLight.intensity = 0.18 + daylight * 2.15;
    sunLight.color.setHSL(0.11, 0.55, 0.55 + daylight * 0.12);
    sunLight.position.set(Math.cos(dayClock * Math.PI * 2) * 45, 12 + daylight * 55, Math.sin(dayClock * Math.PI * 2) * 35);
  }
  if (hemiLight) hemiLight.intensity = 0.35 + daylight * 1.7;
  if (scene) {
    const sky = new THREE.Color(0x17263d).lerp(new THREE.Color(0x9bc0c2), daylight);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
  }
  streetLamps.forEach(({ shade, glow }) => {
    glow.intensity = night * 1.8;
    shade.material.emissiveIntensity = night * 1.6;
  });
  const phase = (dayClock * 24) % 24;
  trafficSignals.forEach(signal => {
    const green = (phase + signal.offset) % 12 < 6;
    signal.bulbs[0].material.emissive.setHex(green ? 0x000000 : 0x9b1008);
    signal.bulbs[1].material.emissive.setHex(0x000000);
    signal.bulbs[2].material.emissive.setHex(green ? 0x087d2d : 0x000000);
    signal.bulbs.forEach((bulb, i) => {
      bulb.material.emissiveIntensity = (i === 0 && !green) || (i === 2 && green) ? 1.4 : 0.05;
    });
  });
}

function resizeGame() {
  if (!renderer || !camera || !canvas) return;
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function setGameVisible(visible) {
  gameScreen.hidden = !visible;
  menu.hidden = visible;
  topbar.hidden = visible;
  footer.hidden = visible;
  if (visible && !renderer) buildCity();
  if (visible) {
    running = true;
    clock.getDelta();
    animate();
  } else {
    running = false;
    if (animationFrame) cancelAnimationFrame(animationFrame);
  }
}

function animate() {
  if (!running) return;
  animationFrame = requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  updateAmbientLife(delta);
  updateDayNight(delta);
  updateWeather(delta);
  updateCollectibles(delta);
  updateMinimap();
  updateMission();

  let x = moveInput.x;
  let z = moveInput.y;
  if (keys.has("a") || keys.has("arrowleft")) x -= 1;
  if (keys.has("d") || keys.has("arrowright")) x += 1;
  if (keys.has("w") || keys.has("arrowup")) z -= 1;
  if (keys.has("s") || keys.has("arrowdown")) z += 1;
  const length = Math.hypot(x, z);
  if (length > 1) { x /= length; z /= length; }

  if (length > 0.05) {
    const speed = inVehicle ? 13 : (currentGear === "SKATE" ? 11 : 6.2);
    const direction = cameraYaw;
    const worldX = x * Math.cos(direction) + z * Math.sin(direction);
    const worldZ = -x * Math.sin(direction) + z * Math.cos(direction);
    const mover = inVehicle ? car : player;
    mover.position.x += worldX * speed * delta;
    mover.position.z += worldZ * speed * delta;
    yaw = Math.atan2(worldX, worldZ);
    mover.rotation.y = yaw;
    if (inVehicle) {
      player.position.copy(car.position);
      carWheels.forEach(wheel => { wheel.rotation.x += speed * delta * 0.8; });
    }
  }

  if (!onGround) {
    jumpVelocity -= 19 * delta;
    player.position.y += jumpVelocity * delta;
    if (player.position.y <= 0) {
      player.position.y = 0;
      jumpVelocity = 0;
      onGround = true;
    }
  }

  // Keep the explorer inside the playable neighbourhood.
  if (!interiorMode) {
    player.position.x = THREE.MathUtils.clamp(player.position.x, -165, 165);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -165, 165);
  }

  if (interiorMode) {
    player.position.x = THREE.MathUtils.clamp(player.position.x, interiorOrigin.x - 5.8, interiorOrigin.x + 5.8);
    player.position.z = THREE.MathUtils.clamp(player.position.z, interiorOrigin.z - 3.8, interiorOrigin.z + 3.8);
  }
  const distance = 10;
  const targetX = player.position.x - Math.sin(cameraYaw) * distance;
  const targetZ = player.position.z - Math.cos(cameraYaw) * distance;
  camera.position.lerp(new THREE.Vector3(targetX, player.position.y + 6.2, targetZ), 0.09);
  camera.lookAt(player.position.x, player.position.y + 1.1, player.position.z);
  renderer.render(scene, camera);
}


function openGarage() {
  if (!player || inVehicle || interiorMode) {
    if (hint) hint.textContent = "Sors du véhicule et approche-toi du garage.";
    return;
  }
  if (player.position.distanceTo(garageDoor) > 8.5) {
    if (hint) hint.textContent = "Approche-toi du garage pour personnaliser ta voiture.";
    return;
  }
  garageOpen = true;
  if (garagePanel) garagePanel.hidden = false;
  if (hint) hint.textContent = "Garage ouvert : choisis une couleur et un modèle.";
}

function closeGarage() {
  garageOpen = false;
  if (garagePanel) garagePanel.hidden = true;
}

function customizeCarColor(color) {
  if (!car) return;
  car.userData.paintMaterial.color.setHex(Number(color));
  if (hint) hint.textContent = "Nouvelle couleur appliquée à ta voiture !";
}

function customizeCarModel(model) {
  if (!car) return;
  const settings = {
    citadine: { scale: [0.88, 0.9, 0.88], label: "Citadine" },
    berline: { scale: [1, 1, 1], label: "Berline" },
    familiale: { scale: [1.08, 1.08, 1.12], label: "Familiale" }
  };
  const choice = settings[model] || settings.berline;
  car.scale.set(...choice.scale);
  if (hint) hint.textContent = `Modèle ${choice.label} sélectionné !`;
}

function toggleShopInterior() {
  if (!player || inVehicle) return;
  if (interiorMode) {
    interiorMode = false;
    player.position.copy(outsidePosition);
    player.position.y = 0;
    if (hint) hint.textContent = "Tu es ressorti de la boutique. Explore le quartier !";
    return;
  }
  const distance = player.position.distanceTo(shopDoor);
  if (distance > 4.5) {
    if (hint) hint.textContent = "Approche-toi de l'entrée de la boutique pour entrer.";
    return;
  }
  outsidePosition.copy(player.position);
  interiorMode = true;
  player.position.set(interiorOrigin.x, 0, interiorOrigin.z + 3.2);
  player.rotation.y = Math.PI;
  if (hint) hint.textContent = "Bienvenue dans la boutique ! Appuie sur E / ENTRER pour ressortir.";
}

function toggleVehicle() {
  if (!car || !player) return;
  if (inVehicle) {
    inVehicle = false;
    player.visible = true;
    player.position.set(car.position.x + 2.5, 0, car.position.z);
    vehicleButton.textContent = "CONDUIRE";
    modeLabel.textContent = "EN EXPLORATION";
    if (hint) hint.textContent = "Tu es sorti du véhicule. Approche-toi pour reprendre le volant.";
    return;
  }
  const distance = player.position.distanceTo(car.position);
  if (distance > 4.2) {
    if (hint) hint.textContent = "Approche-toi de la voiture pour pouvoir monter.";
    return;
  }
  inVehicle = true;
  player.visible = false;
  vehicleButton.textContent = "SORTIR";
  modeLabel.textContent = "AU VOLANT";
  if (hint) hint.textContent = "Tu conduis ! Utilise le joystick ou WASD pour rouler.";
}

function bindJoystick() {
  if (!stick || !stickKnob) return;
  const maxRadius = 34;
  const update = event => {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const length = Math.hypot(dx, dy);
    if (length > maxRadius) { dx = dx / length * maxRadius; dy = dy / length * maxRadius; }
    moveInput.x = dx / maxRadius;
    moveInput.y = dy / maxRadius;
    stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  stick.addEventListener("pointerdown", event => {
    event.preventDefault();
    stick.setPointerCapture(event.pointerId);
    update(event);
  });
  stick.addEventListener("pointermove", event => { if (stick.hasPointerCapture(event.pointerId)) update(event); });
  const reset = event => {
    if (stick.hasPointerCapture(event.pointerId)) stick.releasePointerCapture(event.pointerId);
    moveInput.x = 0;
    moveInput.y = 0;
    stickKnob.style.transform = "translate(-50%, -50%)";
  };
  stick.addEventListener("pointerup", reset);
  stick.addEventListener("pointercancel", reset);
}

loadProgress();
updateCreditsCounter();
updateCollectibleCounter();
refreshMissionStatus();
window.addEventListener("pagehide", saveProgress);
window.addEventListener("beforeunload", saveProgress);

playButton?.addEventListener("click", () => setGameVisible(true));
exitButton?.addEventListener("click", () => { if (inVehicle) toggleVehicle(); setGameVisible(false); });
vehicleButton?.addEventListener("click", toggleVehicle);
const buildingButton = document.querySelector("#building-button");
const garageButton = document.querySelector("#garage-button");
garagePanel = document.querySelector("#garage-panel");
garageButton?.addEventListener("click", openGarage);
garagePanel?.querySelectorAll("[data-color]")?.forEach(button => button.addEventListener("click", () => customizeCarColor(button.dataset.color)));
garagePanel?.querySelectorAll("[data-model]")?.forEach(button => button.addEventListener("click", () => customizeCarModel(button.dataset.model)));
document.querySelector("#garage-close")?.addEventListener("click", closeGarage);
buildingButton?.addEventListener("click", toggleShopInterior);
missionButton?.addEventListener("click", () => { if (missionPanel) missionPanel.hidden = !missionPanel.hidden; });
missionStartButton?.addEventListener("click", startCityMission);
document.querySelector("#mission-collect-start")?.addEventListener("click", () => startExtraMission("collect"));
document.querySelector("#mission-explore-start")?.addEventListener("click", () => startExtraMission("explore"));
jumpButton?.addEventListener("click", () => {
  if (onGround) { jumpVelocity = 8.5; onGround = false; }
});
cameraButton?.addEventListener("click", () => { cameraYaw += Math.PI / 4; });
gearButton?.addEventListener("click", () => { gearPanel.hidden = !gearPanel.hidden; });
gearPanel?.querySelectorAll("[data-gear]").forEach(button => {
  button.addEventListener("click", () => {
    currentGear = button.dataset.gear;
    gearButton.textContent = currentGear;
    gearCurrent.textContent = `ÉQUIPEMENT : ${currentGear}`;
    gearPanel.hidden = true;
    if (hint) hint.textContent = currentGear === "SKATE" ? "Skate sélectionné : déplacement plus rapide !" : `${currentGear} sélectionné.`;
  });
});
canvas?.addEventListener("pointerdown", event => {
  if (event.clientX > window.innerWidth * 0.48) canvas.dataset.dragX = String(event.clientX);
});
canvas?.addEventListener("pointermove", event => {
  if (canvas.dataset.dragX !== undefined && event.buttons) {
    const previous = Number(canvas.dataset.dragX);
    cameraYaw -= (event.clientX - previous) * 0.006;
    canvas.dataset.dragX = String(event.clientX);
  }
});
canvas?.addEventListener("pointerup", () => { delete canvas.dataset.dragX; });
canvas?.addEventListener("pointercancel", () => { delete canvas.dataset.dragX; });
window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === " " && running && !inVehicle && onGround) { jumpVelocity = 8.5; onGround = false; }
  if (key === "e" && running) {
    if (garageOpen) closeGarage();
    else if (!inVehicle && !interiorMode && player.position.distanceTo(garageDoor) <= 8.5) openGarage();
    else if (interiorMode || player.position.distanceTo(shopDoor) <= 4.5) toggleShopInterior();
    else toggleVehicle();
  }
});
window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
bindJoystick();
console.info("Los Santos Reborn — ville 3D prête.");

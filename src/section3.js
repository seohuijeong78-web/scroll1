import { Application } from '@splinetool/runtime';

const SECTION_3_SCENE_VERSION = 3;
const SECTION_3_SCENE_URL = `https://prod.spline.design/hhEoibGd4EM7RTZu/scene.splinecode?v=${SECTION_3_SCENE_VERSION}`;
const CYLINDER_NAMES = ['Cylinder', 'cylinder', 'Cylinder 1', 'Cylinder1'];
const P_GROUP_NAME = 'p';
const P_OBJECT_NAMES = ['p1', 'p2', 'p3'];
const BC_OBJECT_NAMES = ['bc1', 'bc2', 'bc3', 'bc4'];
const SPLINE_BOX_CONFIG = [
  { name: 'box1', aliases: ['box1', 'Box1', 'box 1', 'Box 1'], cardIndex: 0 },
  { name: 'box 2', aliases: ['box 2', 'Box 2', 'box2', 'Box2'], cardIndex: 1 },
  { name: 'box 3', aliases: ['box 3', 'Box 3', 'box3', 'Box3'], cardIndex: 2 },
  { name: 'box 4', aliases: ['box 4', 'Box 4', 'box4', 'Box4'], cardIndex: 3 },
];
const CYLINDER_SCALE_FACTOR = 2.5;

export const SECTION_3_SCROLL = {
  startVh: 6,
  revealEndVh: 14,
  endVh: 32,
  orbitTurns: 3,
};

export const SCROLL_STAGE_VH = 2600;

const GLASS_ORBIT_RADIUS = 350;
const GLASS_ORBIT_SCRUB = 1;
const BOX1_ORBIT_PX_TO_WORLD = 2;
const BOX1_SCALE_FACTOR = 2.6;
const BOX1_SCALE_Y = 3.5;
const BOX1_DEFAULT_POSITION = { x: -39.5, y: -32.5, z: 300 };
const BOX1_DEFAULT_ROTATION = { x: 0, y: 0, z: 0 };
const BOX_LABEL_WORLD_Y_OFFSET = 130;
const BOX_LABEL_BACK_FACE_SCORE = 0;
const BOX_LABEL_FULL_FACE_SCORE = 0.72;
// 카드 위 글씨 크기: BOX_LABEL_SCREEN_SCALE만 올리면 됨 (회전 각도는 변하지 않음)
// CSS .box-label width/height는 styles.css와 같이 유지
const BOX_LABEL_MATRIX_WIDTH = 260;
const BOX_LABEL_MATRIX_HEIGHT = 120;
const BOX_LABEL_SCREEN_SCALE = 20;
const BOX_HOVER_LIFT_Y = 130;
const BOX_HOVER_SCALE_MAX = 0.16;
const SECTION3_BOX_HOVER_ENABLED = false;

const boxHoverLift = [0, 0, 0, 0];
const boxHoverScaleBoost = [0, 0, 0, 0];
const boxBaseScales = [null, null, null, null];
let boxHoverCardIndex = null;
let section3BoxHitLookup = new Map();

export function getSection3ScrollStart() {
  return window.innerHeight * SECTION_3_SCROLL.startVh;
}

export function getSection3RevealEnd() {
  return window.innerHeight * SECTION_3_SCROLL.revealEndVh;
}

export function getSection3ScrollEnd() {
  return window.innerHeight * SECTION_3_SCROLL.endVh;
}

let section3App = null;
let section3LoadPromise = null;
let section3GlassOrbitReady = false;
let section3GlassOrbitTimeline = null;
let section3ResizeBound = false;
let section3Cylinder = null;
let section3Boxes = [];
let section3Box1Orbit = null;
let section3ScenePrepared = false;
let section3LabelLoopBound = false;

export function getSection3App() {
  return section3App;
}

export function getSection3Boxes() {
  return section3Boxes;
}

function stripMaterialSuffix(name) {
  return normalizeObjectName(name).replace(/\s+material$/, '');
}

function registerBoxHitKey(key, cardIndex) {
  if (key === undefined || key === null || key === '') {
    return;
  }

  section3BoxHitLookup.set(String(key), cardIndex);
  const normalized = stripMaterialSuffix(String(key));
  if (normalized) {
    section3BoxHitLookup.set(normalized, cardIndex);
  }
}

function rebuildSection3BoxHitLookup() {
  section3BoxHitLookup.clear();

  section3Boxes.forEach(({ object, cardIndex }) => {
    if (!object) {
      return;
    }

    for (const node of getObjectTree(object)) {
      [node.uuid, node.id, node.name].filter(Boolean).forEach((key) => {
        registerBoxHitKey(key, cardIndex);
      });
    }
  });

  SPLINE_BOX_CONFIG.forEach(({ name, aliases, cardIndex }) => {
    [name, ...aliases].forEach((alias) => {
      registerBoxHitKey(alias, cardIndex);
    });
  });
}

function lookupBoxCardIndexFromKeys(keys) {
  for (const key of keys) {
    if (key === undefined || key === null || key === '') {
      continue;
    }

    const stringKey = String(key);
    if (section3BoxHitLookup.has(stringKey)) {
      return section3BoxHitLookup.get(stringKey);
    }

    const normalized = stripMaterialSuffix(stringKey);
    if (section3BoxHitLookup.has(normalized)) {
      return section3BoxHitLookup.get(normalized);
    }
  }

  return null;
}

function getBoxCardIndexForSceneNode(node) {
  if (!node) {
    return null;
  }

  let current = node;

  while (current) {
    for (const { object, cardIndex } of section3Boxes) {
      if (object && current === object) {
        return cardIndex;
      }
    }

    current = current.parent;
  }

  return null;
}

export function resolveSection3CardIndexFromTarget(target) {
  if (!target) {
    return null;
  }

  const fromLookup = lookupBoxCardIndexFromKeys([
    target.id,
    target.uuid,
    target.name,
  ]);

  if (fromLookup !== null) {
    return fromLookup;
  }

  const fromParent = getBoxCardIndexForSceneNode(target);
  if (fromParent !== null) {
    return fromParent;
  }

  if (section3App) {
    if (target.id) {
      try {
        const byId = section3App.findObjectById(target.id);
        const byIdIndex = getBoxCardIndexForSceneNode(byId)
          ?? lookupBoxCardIndexFromKeys([byId?.uuid, byId?.name]);
        if (byIdIndex !== null) {
          return byIdIndex;
        }
      } catch {
        // Ignore lookup failures and fall through.
      }
    }

    if (target.name) {
      try {
        const byName = section3App.findObjectByName(target.name);
        const byNameIndex = getBoxCardIndexForSceneNode(byName)
          ?? lookupBoxCardIndexFromKeys([byName?.uuid, byName?.name]);
        if (byNameIndex !== null) {
          return byNameIndex;
        }
      } catch {
        // Ignore lookup failures and fall through.
      }
    }
  }

  return null;
}

export function raycastSection3CardAtClientPoint(clientX, clientY) {
  const canvas = document.getElementById('section3-canvas');
  const camera = findSection3Camera();
  const boxObjects = section3Boxes.map(({ object }) => object).filter(Boolean);
  const manualRaycaster = getSection3ManualRaycaster();

  if (!canvas || !camera || !boxObjects.length || !manualRaycaster) {
    return null;
  }

  const rect = canvas.getBoundingClientRect();

  if (!rect.width || !rect.height) {
    return null;
  }

  const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

  camera.updateMatrixWorld?.(true);
  manualRaycaster.ray.origin.setFromMatrixPosition(camera.matrixWorld);
  manualRaycaster.ray.direction.set(ndcX, ndcY, 0.5)
    .unproject(camera)
    .sub(manualRaycaster.ray.origin)
    .normalize();

  const intersects = [];

  boxObjects.forEach((boxObject) => {
    getObjectTree(boxObject).forEach((node) => {
      if (typeof node?.raycast === 'function') {
        node.raycast(manualRaycaster, intersects);
      }
    });
  });

  intersects.sort((left, right) => left.distance - right.distance);

  for (const hit of intersects) {
    const cardIndex = getBoxCardIndexForSceneNode(hit.object);
    if (cardIndex !== null) {
      return cardIndex;
    }
  }

  return null;
}

export const SECTION_3_BOX_CONFIG = SPLINE_BOX_CONFIG;

export function preloadSection3() {
  section3LoadPromise = loadSection3Scene();
  return section3LoadPromise;
}

export async function initSection3() {
  resetSection3SceneState();
  section3LoadPromise = null;

  try {
    await loadSection3Scene();
  } catch (error) {
    console.error('[section3] Scene load failed:', error);
  }
  resizeSection3Canvas();
  initSection3GlassOrbit();
  bindSection3LabelLoop();
  updateBoxLabels();
  const canvas = document.getElementById('section3-canvas');
  if (canvas) {
    window.gsap?.set(canvas, { opacity: 1 });
  }
  window.ScrollTrigger?.refresh(true);
}

function resetSection3SceneState() {
  section3Cylinder = null;
  section3Boxes = [];
  section3Box1Orbit = null;
  section3ScenePrepared = false;
  section3BoxHitLookup.clear();
  getSection3ManualRaycaster.cache = null;
}

async function loadSection3Scene() {
  const canvas = document.getElementById('section3-canvas');
  if (!canvas) {
    return null;
  }

  if (section3App?.dispose) {
    disposeSection3GlassOrbit();
    window.removeEventListener('resize', resizeSection3Canvas);
    section3ResizeBound = false;
    section3App.dispose();
    section3App = null;
  }

  resetSection3SceneState();

  section3App = new Application(canvas);
  await section3App.load(SECTION_3_SCENE_URL);

  try {
    setupSection3Scene(section3App);
  } catch (error) {
    console.error('[section3] Scene setup failed:', error);
  }

  resizeSection3Canvas();
  bindSection3Resize();
  window.gsap?.set(canvas, { opacity: 1 });

  return section3App;
}

function setupSection3Scene(app) {
  const cylinder = findCylinder(app);
  if (!cylinder) {
    console.warn('[section3] Cylinder not found in scene');
    return false;
  }

  hideSceneContent(app);
  showObjectTree(cylinder);
  hideBcObjects(app);
  hidePGroupObjects(app);

  const section3Frame = findSceneObjectByName(app, 'section3');
  if (section3Frame) {
    showObjectTree(section3Frame);
  }

  section3Cylinder = cylinder;
  resolveSection3Boxes(app);
  setupActiveSplineBoxes(app, cylinder, 0);

  requestAnimationFrame(() => {
    hideBcObjects(app);
    hidePGroupObjects(app);
    setupActiveSplineBoxes(
      app,
      cylinder,
      window.gsap?.getProperty('.section3 .orbit-container', 'rotationY') || 0,
    );
    resizeSection3Canvas();
    updateBoxLabels();
  });
  return true;
}

function findSceneObjectByName(app, name) {
  const byApi = findSplineObject(app, name);
  if (byApi) {
    return byApi;
  }

  const section3Frame = findSplineObject(app, 'section3');
  if (section3Frame) {
    const inSection3 = findChildByName(section3Frame, name);
    if (inSection3) {
      return inSection3;
    }
  }

  const sceneRoot = getSceneRoot(app);
  if (!sceneRoot) {
    return null;
  }

  const target = normalizeObjectName(name);

  return getObjectTree(sceneRoot).find((object) => (
    normalizeObjectName(object.name) === target
  )) || null;
}

function findSceneObjectByAliases(app, aliases) {
  return aliases
    .map((name) => findSceneObjectByName(app, name))
    .find(Boolean) || null;
}

function resolveSection3Boxes(app) {
  section3Boxes = SPLINE_BOX_CONFIG.map(({ name, aliases, cardIndex }) => ({
    name,
    cardIndex,
    object: findSceneObjectByAliases(app, aliases),
  }));
  rebuildSection3BoxHitLookup();
}

function prepareSection3SceneTransforms(cylinder) {
  if (section3ScenePrepared) {
    return;
  }

  scaleCylinder(cylinder, CYLINDER_SCALE_FACTOR);

  section3Boxes.forEach(({ object, cardIndex }) => {
    const target = getTransformTarget(object);
    if (!target?.scale) {
      return;
    }

    target.scale.set(
      (target.scale.x || 1) * BOX1_SCALE_FACTOR,
      (target.scale.y || 1) * BOX1_SCALE_Y,
      (target.scale.z || 1) * BOX1_SCALE_FACTOR,
    );

    boxBaseScales[cardIndex] = {
      x: target.scale.x,
      y: target.scale.y,
      z: target.scale.z,
    };
  });

  section3ScenePrepared = true;
}

function setupActiveSplineBoxes(app, cylinder, orbitAngleDeg) {
  resolveSection3Boxes(app);
  prepareSection3SceneTransforms(cylinder);

  section3Boxes.forEach(({ object, name }) => {
    if (!object) {
      console.warn(
        `[section3] "${name}" not found in scene.splinecode — Spline에서 Export 후 section3/scene.splinecode를 교체해주세요.`,
      );
      return;
    }

    showObjectTree(object);
    revealParents(object);
    resetBoxDefaultPose(object);
  });

  const leadBox = section3Boxes.find(({ object }) => object)?.object;
  section3Box1Orbit = leadBox
    ? setupBox1Orbit(leadBox, cylinder)
    : null;
  syncActiveBoxOrbits(orbitAngleDeg);
}

function getWorldPosition3(object) {
  const target = getTransformTarget(object);
  if (!target?.position?.clone) {
    return null;
  }

  const world = target.position.clone();
  if (typeof target.getWorldPosition === 'function') {
    target.updateMatrixWorld?.(true);
    target.getWorldPosition(world);
  }

  return world;
}

function setPositionFromWorld(object, worldX, worldY, worldZ) {
  const target = getTransformTarget(object);
  if (!target?.position) {
    return;
  }

  if (typeof target.position.clone !== 'function') {
    target.position.x = worldX;
    target.position.y = worldY;
    target.position.z = worldZ;
    return;
  }

  const local = target.position.clone();
  local.set(worldX, worldY, worldZ);

  if (target.parent && typeof target.parent.worldToLocal === 'function') {
    target.parent.updateMatrixWorld?.(true);
    target.parent.worldToLocal(local);
  }

  target.position.copy(local);
}

function resetBoxDefaultPose(box) {
  const target = getTransformTarget(box);
  if (!target?.position || !target?.rotation) {
    return;
  }

  target.position.x = BOX1_DEFAULT_POSITION.x;
  target.position.y = BOX1_DEFAULT_POSITION.y;
  target.position.z = BOX1_DEFAULT_POSITION.z;
  target.rotation.x = BOX1_DEFAULT_ROTATION.x;
  target.rotation.y = BOX1_DEFAULT_ROTATION.y;
  target.rotation.z = BOX1_DEFAULT_ROTATION.z;

  section3App?.requestRender?.();
}

function setupBox1Orbit(box1, cylinder) {
  const boxWorld = getWorldPosition3(box1);
  const pivotWorld = getWorldPosition3(cylinder);

  if (!boxWorld || !pivotWorld) {
    return null;
  }

  const offsetX = boxWorld.x - pivotWorld.x;
  const offsetY = boxWorld.y - pivotWorld.y;
  const offsetZ = boxWorld.z - pivotWorld.z;

  const box = getTransformTarget(box1);

  return {
    offsetY,
    startAngle: Math.atan2(offsetX, offsetZ),
    baseRotationX: box?.rotation?.x ?? BOX1_DEFAULT_ROTATION.x,
    baseRotationY: box?.rotation?.y ?? BOX1_DEFAULT_ROTATION.y,
    baseRotationZ: box?.rotation?.z ?? BOX1_DEFAULT_ROTATION.z,
  };
}

function getGlassOrbitRadius() {
  return Math.min(GLASS_ORBIT_RADIUS, Math.max(400, window.innerWidth * 0.42));
}

function getBox1OrbitRadius() {
  return getGlassOrbitRadius() * BOX1_ORBIT_PX_TO_WORLD;
}

function syncBoxOrbit(box, cardIndex, orbitAngleDeg) {
  if (!section3Box1Orbit || !box || !section3Cylinder) {
    return;
  }

  const {
    offsetY,
    startAngle,
    baseRotationX,
    baseRotationY,
    baseRotationZ,
  } = section3Box1Orbit;
  const radius = getBox1OrbitRadius();
  const totalAngleDeg = orbitAngleDeg + cardIndex * 90;
  const totalAngleRad = (totalAngleDeg * Math.PI) / 180;
  const pivotWorld = getWorldPosition3(section3Cylinder);

  if (!pivotWorld) {
    return;
  }

  const angle = startAngle + totalAngleRad;
  let worldX = pivotWorld.x + radius * Math.sin(angle);
  let worldZ = pivotWorld.z + radius * Math.cos(angle);
  let worldY = pivotWorld.y + offsetY;

  ({ x: worldX, y: worldY, z: worldZ } = applyBoxHoverPush(
    worldX,
    worldY,
    worldZ,
    pivotWorld,
    cardIndex,
  ));

  setPositionFromWorld(box, worldX, worldY, worldZ);

  const target = getTransformTarget(box);
  if (target?.rotation) {
    target.rotation.x = baseRotationX;
    target.rotation.y = baseRotationY + totalAngleRad;
    target.rotation.z = baseRotationZ;
  }

  applyBoxHoverScale(box, cardIndex);
}

function applyBoxHoverScale(box, cardIndex) {
  const target = getTransformTarget(box);
  const baseScale = boxBaseScales[cardIndex];

  if (!target?.scale || !baseScale) {
    return;
  }

  const scaleMultiplier = 1 + (boxHoverScaleBoost[cardIndex] || 0);

  target.scale.set(
    baseScale.x * scaleMultiplier,
    baseScale.y * scaleMultiplier,
    baseScale.z * scaleMultiplier,
  );
}

function getCameraWorldPosition(camera) {
  const position = createThreeVector3(0, 0, 0);
  if (!position || typeof camera?.getWorldPosition !== 'function') {
    return null;
  }

  camera.updateMatrixWorld?.(true);
  camera.getWorldPosition(position);
  return position;
}

function applyBoxHoverPush(worldX, worldY, worldZ, pivotWorld, cardIndex) {
  const push = boxHoverLift[cardIndex] || 0;

  if (push <= 0) {
    return { x: worldX, y: worldY, z: worldZ };
  }

  let x = worldX;
  let y = worldY;
  let z = worldZ;

  const outwardX = worldX - pivotWorld.x;
  const outwardZ = worldZ - pivotWorld.z;
  const outwardLen = Math.hypot(outwardX, outwardZ) || 1;

  x += (outwardX / outwardLen) * push * 0.9;
  z += (outwardZ / outwardLen) * push * 0.9;
  y += push * 0.18;

  const camera = findSection3Camera();
  const cameraPosition = camera ? getCameraWorldPosition(camera) : null;

  if (cameraPosition) {
    const toCameraX = cameraPosition.x - x;
    const toCameraY = cameraPosition.y - y;
    const toCameraZ = cameraPosition.z - z;
    const toCameraLen = Math.hypot(toCameraX, toCameraY, toCameraZ) || 1;

    x += (toCameraX / toCameraLen) * push * 0.55;
    y += (toCameraY / toCameraLen) * push * 0.15;
    z += (toCameraZ / toCameraLen) * push * 0.55;
  }

  return { x, y, z };
}

function syncActiveBoxOrbits(orbitAngleDeg) {
  section3Boxes.forEach(({ object, cardIndex }) => {
    syncBoxOrbit(object, cardIndex, orbitAngleDeg);
  });
  section3App?.requestRender?.();
  updateBoxLabels();
}

export function setSection3BoxHover(cardIndex) {
  if (!SECTION3_BOX_HOVER_ENABLED) {
    const wasActive = boxHoverCardIndex !== null
      || document.body.dataset.section3HoverCard
      || boxHoverLift.some((value) => value > 0)
      || boxHoverScaleBoost.some((value) => value > 0);

    boxHoverCardIndex = null;
    document.body.dataset.section3HoverCard = '';
    boxHoverLift.fill(0);
    boxHoverScaleBoost.fill(0);

    if (wasActive) {
      syncActiveBoxOrbits(getOrbitAngleDeg());
    }

    return;
  }

  const nextIndex = Number.isInteger(cardIndex) ? cardIndex : null;

  if (boxHoverCardIndex === nextIndex) {
    return;
  }

  boxHoverCardIndex = nextIndex;
  document.body.dataset.section3HoverCard = nextIndex === null ? '' : String(nextIndex);

  const gsap = window.gsap;
  const refreshHover = () => {
    syncActiveBoxOrbits(getOrbitAngleDeg());
  };

  if (!gsap) {
    boxHoverLift.fill(0);
    boxHoverScaleBoost.fill(0);
    if (nextIndex !== null) {
      boxHoverLift[nextIndex] = BOX_HOVER_LIFT_Y;
      boxHoverScaleBoost[nextIndex] = BOX_HOVER_SCALE_MAX;
    }
    refreshHover();
    return;
  }

  for (let index = 0; index < 4; index += 1) {
    const isHovered = index === nextIndex;

    gsap.to(boxHoverLift, {
      [index]: isHovered ? BOX_HOVER_LIFT_Y : 0,
      duration: 0.38,
      ease: 'back.out(1.35)',
      overwrite: true,
      onUpdate: refreshHover,
    });

    gsap.to(boxHoverScaleBoost, {
      [index]: isHovered ? BOX_HOVER_SCALE_MAX : 0,
      duration: 0.38,
      ease: 'back.out(1.35)',
      overwrite: true,
      onUpdate: refreshHover,
    });
  }
}

function findSection3Camera() {
  const scene = section3App?._scene;
  if (!scene) {
    return null;
  }

  for (const child of scene.children || []) {
    if (child.activeCamera?.isCamera === true) {
      return child.activeCamera;
    }

    if (child.playCamera?.isCamera === true) {
      return child.playCamera;
    }

    if (child.personalCamera?.isCamera === true) {
      return child.personalCamera;
    }
  }

  const cameraNames = [
    'Camera',
    'camera',
    'Personal Camera',
    'Play Camera',
    'Main Camera',
  ];

  for (const name of cameraNames) {
    const object = scene.getObjectByName?.(name);
    if (object?.isCamera === true) {
      return object;
    }
  }

  let activeCamera = null;
  const visitObject = (object) => {
    if (!activeCamera && object?.isCamera === true) {
      activeCamera = object;
    }
  };

  if (typeof scene.traverseEntity === 'function') {
    scene.traverseEntity(visitObject);
  } else {
    scene.traverse?.(visitObject);
  }

  if (activeCamera) {
    return activeCamera;
  }

  const sceneRoot = getSceneRoot(section3App);
  if (sceneRoot) {
    return getObjectTree(sceneRoot).find((object) => object?.isCamera === true) || null;
  }

  return null;
}

function createThreeVector3(x, y, z) {
  const sources = [
    section3Boxes.find(({ object }) => object)?.object,
    findSection3Camera(),
    section3App?._scene,
  ];

  for (const source of sources) {
    const target = getTransformTarget(source) || source;
    const Vector3 = target?.position?.constructor;

    if (Vector3) {
      return new Vector3(x, y, z);
    }
  }

  return null;
}

function getSection3ManualRaycaster() {
  if (getSection3ManualRaycaster.cache) {
    return getSection3ManualRaycaster.cache;
  }

  const origin = createThreeVector3(0, 0, 0);
  const direction = createThreeVector3(0, 0, -1);

  if (!origin || !direction) {
    return null;
  }

  getSection3ManualRaycaster.cache = {
    ray: { origin, direction },
  };

  return getSection3ManualRaycaster.cache;
}
getSection3ManualRaycaster.cache = null;

function getOrbitAngleDeg() {
  const orbit = document.querySelector('.section3 .orbit-container');
  return window.gsap?.getProperty(orbit, 'rotationY') || 0;
}

function getBoxFaceScoreFromOrbit(cardIndex, orbitAngleDeg) {
  const totalAngleDeg = orbitAngleDeg + cardIndex * 90;
  return Math.cos((totalAngleDeg * Math.PI) / 180);
}

function getBoxLabelBasisVectors(boxObject, cardIndex, orbitAngleDeg) {
  const target = getTransformTarget(boxObject);

  if (target?.matrixWorld) {
    target.updateMatrixWorld(true);
    const matrix = target.matrixWorld.elements;

    return {
      axisX: [matrix[0], matrix[1], matrix[2]],
      axisY: [matrix[4], matrix[5], matrix[6]],
    };
  }

  if (!section3Box1Orbit) {
    return null;
  }

  const {
    baseRotationX,
    baseRotationY,
    baseRotationZ,
  } = section3Box1Orbit;
  const totalAngleRad = ((orbitAngleDeg + cardIndex * 90) * Math.PI) / 180;
  const x = baseRotationX;
  const y = baseRotationY + totalAngleRad;
  const z = baseRotationZ;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);

  return {
    axisX: [
      cy * cz,
      cx * sz + sx * sy * cz,
      sx * sz - cx * sy * cz,
    ],
    axisY: [
      -cy * sz,
      cx * cz - sx * sy * sz,
      sx * cz + cx * sy * sz,
    ],
  };
}

function getBoxLabelAnchorWorld(boxObject) {
  const center = getWorldPosition3(boxObject);

  if (!center) {
    return null;
  }

  return {
    x: center.x,
    y: center.y + BOX_LABEL_WORLD_Y_OFFSET,
    z: center.z,
  };
}

function getBoxLabelPlacement(boxObject, cardIndex, orbitAngleDeg, camera, canvas, labelRoot, labelEl) {
  const basis = getBoxLabelBasisVectors(boxObject, cardIndex, orbitAngleDeg);
  const center = getBoxLabelAnchorWorld(boxObject);

  if (!basis || !center) {
    return null;
  }

  const axisLen = 6;
  const [axisXX, axisXY, axisXZ] = basis.axisX;
  const [axisYX, axisYY, axisYZ] = basis.axisY;
  const edgeX = {
    x: center.x + axisXX * axisLen,
    y: center.y + axisXY * axisLen,
    z: center.z + axisXZ * axisLen,
  };
  const edgeY = {
    x: center.x + axisYX * axisLen,
    y: center.y + axisYY * axisLen,
    z: center.z + axisYZ * axisLen,
  };

  const centerScreen = projectWorldToScreenXY(center, camera, canvas, labelRoot);
  const edgeXScreen = projectWorldToScreenXY(edgeX, camera, canvas, labelRoot);
  const edgeYScreen = projectWorldToScreenXY(edgeY, camera, canvas, labelRoot);

  if (!centerScreen || !edgeXScreen || !edgeYScreen) {
    return null;
  }

  if (!Number.isFinite(centerScreen.x) || !Number.isFinite(centerScreen.y)) {
    return null;
  }

  const vxX = edgeXScreen.x - centerScreen.x;
  const vxY = edgeXScreen.y - centerScreen.y;
  const vyX = edgeYScreen.x - centerScreen.x;
  const vyY = edgeYScreen.y - centerScreen.y;
  const width = Math.max(labelEl.offsetWidth, BOX_LABEL_MATRIX_WIDTH);
  const scale = BOX_LABEL_SCREEN_SCALE;
  // Y축만 부호 보정. refSize 하나로 나눠 위아래 찌그러짐 방지 (vx/vy 방향·회전은 그대로)
  const flipY = -1;
  const refSize = width;

  return {
    x: centerScreen.x,
    y: centerScreen.y,
    a: ((2 * vxX) / refSize) * scale,
    b: ((2 * vxY) / refSize) * scale,
    c: flipY * ((2 * vyX) / refSize) * scale,
    d: flipY * ((2 * vyY) / refSize) * scale,
  };
}

function projectWorldToScreenXY(world, camera, canvas, labelRoot) {
  if (!world || !camera || !canvas || !labelRoot) {
    return null;
  }

  const point = createThreeVector3(world.x, world.y, world.z);
  if (!point) {
    return null;
  }

  camera.updateMatrixWorld?.(true);
  point.project(camera);

  const canvasRect = canvas.getBoundingClientRect();
  const labelRect = labelRoot.getBoundingClientRect();

  return {
    x: canvasRect.left - labelRect.left + (point.x * 0.5 + 0.5) * canvasRect.width,
    y: canvasRect.top - labelRect.top + (-point.y * 0.5 + 0.5) * canvasRect.height,
  };
}

function updateBoxLabels() {
  const labelRoot = document.querySelector('.section3 .box-labels');
  const canvas = document.getElementById('section3-canvas');
  const camera = findSection3Camera();

  if (!labelRoot || !canvas || !camera) {
    return;
  }

  const orbitAngleDeg = getOrbitAngleDeg();

  labelRoot.querySelectorAll('.box-label').forEach((label) => {
    const boxIndex = Number(label.dataset.boxIndex);
    const boxEntry = section3Boxes.find(({ cardIndex }) => cardIndex === boxIndex);

    if (!boxEntry?.object) {
      label.style.visibility = 'hidden';
      label.style.opacity = '0';
      label.classList.remove('is-visible');
      return;
    }

    const faceScore = getBoxFaceScoreFromOrbit(boxIndex, orbitAngleDeg);
    if (faceScore <= BOX_LABEL_BACK_FACE_SCORE) {
      label.style.visibility = 'hidden';
      label.style.opacity = '0';
      label.classList.remove('is-visible');
      return;
    }

    const placement = getBoxLabelPlacement(
      boxEntry.object,
      boxIndex,
      orbitAngleDeg,
      camera,
      canvas,
      labelRoot,
      label,
    );

    if (!placement) {
      label.style.visibility = 'hidden';
      label.style.opacity = '0';
      label.classList.remove('is-visible');
      return;
    }

    const fade = Math.min(
      1,
      Math.max(
        0,
        faceScore / BOX_LABEL_FULL_FACE_SCORE,
      ),
    );

    label.style.visibility = 'visible';
    label.style.opacity = String(fade);
    label.style.left = `${placement.x}px`;
    label.style.top = `${placement.y}px`;
    label.style.zIndex = String(Math.max(1, Math.round(faceScore * 10)));
    label.classList.add('is-visible');
    label.style.transform = [
      'translate(-50%, -50%)',
      `matrix(${placement.a}, ${placement.b}, ${placement.c}, ${placement.d}, 0, 0)`,
    ].join(' ');
  });
}

function findPGroup(app) {
  const sceneRoot = getSceneRoot(app);
  const candidates = [];

  if (sceneRoot) {
    getObjectTree(sceneRoot).forEach((object) => {
      if (normalizeObjectName(object.name) === P_GROUP_NAME) {
        candidates.push(object);
      }
    });
  }

  const byApi = findSplineObject(app, P_GROUP_NAME);
  if (byApi && !candidates.includes(byApi)) {
    candidates.unshift(byApi);
  }

  return candidates[0] || null;
}

function showPGroupObjects(pGroup) {
  hideObjectTree(pGroup);
  pGroup.visible = true;
  setObjectHidden(pGroup, false);
  revealParents(pGroup);

  P_OBJECT_NAMES.forEach((name) => {
    const object = findChildByName(pGroup, name);
    if (object) {
      showObjectTree(object);
    }
  });

  const foundCount = P_OBJECT_NAMES.filter((name) => findChildByName(pGroup, name)).length;
  if (!foundCount) {
    showObjectTree(pGroup);
  }
}

function findPObjects(app) {
  const pGroup = findPGroup(app);
  const byName = P_OBJECT_NAMES
    .map((name) => findSplineObject(app, name) || findChildByName(pGroup, name))
    .filter(Boolean);

  if (byName.length) {
    return byName;
  }

  const sceneRoot = getSceneRoot(app);
  if (!sceneRoot) {
    return [];
  }

  const normalizedNames = new Set(P_OBJECT_NAMES.map((name) => name.toLowerCase()));

  return getObjectTree(sceneRoot).filter((object) => {
    const label = normalizeObjectName(object.name);
    return normalizedNames.has(label);
  });
}

function hidePGroupObjects(app) {
  const pGroup = findPGroup(app);
  const sceneRoot = getSceneRoot(app);
  const normalizedNames = new Set([
    P_GROUP_NAME,
    ...P_OBJECT_NAMES,
  ].map((name) => name.toLowerCase()));

  if (pGroup) {
    hideObjectTree(pGroup);
  }

  P_OBJECT_NAMES.forEach((name) => {
    const object = findSplineObject(app, name) || findChildByName(pGroup, name);
    if (object) {
      hideObjectTree(object);
    }
  });

  if (!sceneRoot) {
    return;
  }

  getObjectTree(sceneRoot).forEach((object) => {
    if (normalizedNames.has(normalizeObjectName(object.name))) {
      hideObjectTree(object);
    }
  });
}

function hideBcObjects(app) {
  const sceneRoot = getSceneRoot(app);
  const normalizedNames = new Set(BC_OBJECT_NAMES.map((name) => name.toLowerCase()));

  BC_OBJECT_NAMES.forEach((name) => {
    const object = findSplineObject(app, name);
    if (object) {
      hideObjectTree(object);
    }
  });

  if (!sceneRoot) {
    return;
  }

  getObjectTree(sceneRoot).forEach((object) => {
    if (normalizedNames.has(normalizeObjectName(object.name))) {
      hideObjectTree(object);
    }
  });
}

function hideSceneContent(app) {
  const sceneRoot = getSceneRoot(app);
  if (!sceneRoot) {
    return;
  }

  getObjectTree(sceneRoot).forEach((object) => {
    if (!isSceneSupportObject(object)) {
      setObjectHidden(object, true);
    }
  });
}

function hideObjectTree(root) {
  getObjectTree(root).forEach((object) => {
    if (!isSceneSupportObject(object)) {
      setObjectHidden(object, true);
    }
  });
}

function setObjectHidden(object, hidden) {
  object.visible = !hidden;

  if ('hidden' in object) {
    object.hidden = hidden;
  }
}

function normalizeObjectName(name) {
  return String(name || '').trim().toLowerCase();
}

function findChildByName(root, name) {
  if (!root) {
    return null;
  }

  const target = normalizeObjectName(name);

  return (root.children || []).find((child) => (
    normalizeObjectName(child.name) === target
  )) || getObjectTree(root).find((object) => (
    normalizeObjectName(object.name) === target
  )) || null;
}

function findCylinder(app) {
  const byName = CYLINDER_NAMES
    .map((name) => findSplineObject(app, name))
    .find(Boolean);

  if (byName) {
    return byName;
  }

  const sceneRoot = getSceneRoot(app);
  if (!sceneRoot) {
    return null;
  }

  return getObjectTree(sceneRoot).find((object) => {
    const label = String(object.name || '').toLowerCase();
    return label.includes('cylinder');
  }) || null;
}

function getSceneRoot(app) {
  const cameraNames = ['Camera', 'camera', 'Play Camera', 'Main Camera'];
  for (const cameraName of cameraNames) {
    const camera = findSplineObject(app, cameraName);
    if (camera?.parent) {
      let root = camera.parent;
      while (root?.parent) {
        root = root.parent;
      }
      return root;
    }
  }

  const anchorNames = ['section3', 'Cylinder', 'box1', 'box 2', 'box 3', 'box 4'];
  for (const anchorName of anchorNames) {
    const anchor = findSplineObject(app, anchorName);
    if (anchor) {
      let root = anchor;
      while (root?.parent) {
        root = root.parent;
      }
      return root;
    }
  }

  return null;
}

function showOnlyObjects(app, visibleRoots) {
  const sceneRoot = getSceneRoot(app);
  const roots = visibleRoots.filter(Boolean);

  if (!sceneRoot) {
    roots.forEach((root) => showObjectTree(root));
    return;
  }

  getObjectTree(sceneRoot).forEach((object) => {
    object.visible = isSceneSupportObject(object);
  });

  roots.forEach((root) => showObjectTree(root));
}

function showObjectTree(root) {
  getObjectTree(root).forEach((object) => {
    setObjectHidden(object, false);
  });
  revealParents(root);
}

function scaleCylinder(cylinder, multiplier) {
  scaleObject(cylinder, multiplier);
}

function scaleObject(object, multiplier) {
  const target = getTransformTarget(object);
  if (!target?.scale) {
    return;
  }

  target.scale.set(
    (target.scale.x || 1) * multiplier,
    (target.scale.y || 1) * multiplier,
    (target.scale.z || 1) * multiplier,
  );
}

function getTransformTarget(object) {
  if (!object) {
    return null;
  }

  if (object.scale) {
    return object;
  }

  return getObjectTree(object).find((node) => node.scale) || null;
}

function isSceneSupportObject(object) {
  const type = String(object.type || '').toLowerCase();
  return type.includes('camera') || type.includes('light');
}

function getObjectTree(root) {
  if (!root) {
    return [];
  }

  const objects = [];
  const stack = [root];

  while (stack.length) {
    const object = stack.shift();
    objects.push(object);
    stack.push(...(object.children || []));
  }

  return objects;
}

function findSplineObject(app, name) {
  try {
    return app.findObjectByName(name);
  } catch {
    return null;
  }
}

function revealParents(object) {
  let current = object.parent;

  while (current) {
    current.visible = true;
    current = current.parent;
  }
}

function resizeSection3Canvas() {
  const canvas = document.getElementById('section3-canvas');
  if (!canvas || !section3App) {
    return;
  }

  const width = Math.max(1, Math.round(canvas.clientWidth));
  const height = Math.max(1, Math.round(canvas.clientHeight));

  if (typeof section3App.setSize === 'function') {
    section3App.setSize(width, height);
  }

  updateBoxLabels();
}

function bindSection3LabelLoop() {
  if (section3LabelLoopBound) {
    return;
  }

  section3LabelLoopBound = true;

  const tick = () => {
    if (section3App) {
      updateBoxLabels();
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function bindSection3Resize() {
  if (section3ResizeBound) {
    return;
  }

  section3ResizeBound = true;
  window.addEventListener('resize', resizeSection3Canvas);
}

function disposeSection3GlassOrbit() {
  section3GlassOrbitReady = false;
  section3GlassOrbitTimeline?.scrollTrigger?.kill();
  section3GlassOrbitTimeline?.kill();
  section3GlassOrbitTimeline = null;
}

function updateSection3OrbitSync() {
  const orbit = document.querySelector('.section3 .orbit-container');
  if (!orbit) {
    return;
  }

  const orbitAngle = window.gsap?.getProperty(orbit, 'rotationY') || 0;
  syncActiveBoxOrbits(orbitAngle);
}

function initSection3GlassOrbit() {
  const { gsap, ScrollTrigger } = window;
  const orbit = document.querySelector('.section3 .orbit-container');

  if (!gsap || !ScrollTrigger || !orbit) {
    return;
  }

  if (section3GlassOrbitReady) {
    updateSection3OrbitSync();
    return;
  }

  updateSection3OrbitSync();

  section3GlassOrbitTimeline = gsap.timeline({
    scrollTrigger: {
      trigger: '.scroll-stage',
      start: getSection3ScrollStart,
      end: getSection3ScrollEnd,
      scrub: GLASS_ORBIT_SCRUB,
      invalidateOnRefresh: true,
      onRefresh: updateSection3OrbitSync,
    },
  });

  section3GlassOrbitTimeline.to(orbit, {
    rotationY: -360 * SECTION_3_SCROLL.orbitTurns,
    ease: 'none',
    onUpdate: updateSection3OrbitSync,
  });

  section3GlassOrbitReady = true;
}

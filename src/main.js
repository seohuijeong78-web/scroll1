import { Application } from '@splinetool/runtime';
import { initSection3 } from './section3.js';
import { initSection3Reveal } from './section3-reveal.js';
import { initSection3Overlays, bindSection3OverlaySplineClick } from './section3-overlays.js';
import { initCapsuleRain } from './capsule-rain.js';
import { initCapsuleWave } from './capsule-wave.js';
import { initBottomLeftPrompt } from './bottom-left-prompt.js';

const SECTION_1_SCENE = 'https://prod.spline.design/hyd1R46fHwFZ5YBn/scene.splinecode';
const SECTION_CLOSED_Y = 115;
const SECTION_PEEK_Y = 100;
const SECTION_ONE_THIRD_Y = 66;
const SECTION_TWO_THIRD_Y = 34;
const SECTION_OPEN_Y = 0;
const SECTION_CLIP_CLOSED = 'polygon(0 -58%, 100% -22%, 100% 100%, 0 100%)';
const SECTION_CLIP_PEEK = 'polygon(0 -50%, 100% -15%, 100% 100%, 0 100%)';
const SECTION_CLIP_ONE_THIRD = 'polygon(0 -40%, 100% -6%, 100% 100%, 0 100%)';
const SECTION_CLIP_TWO_THIRD = 'polygon(0 -30%, 100% 0, 100% 100%, 0 100%)';
const SECTION_CLIP_OPEN = 'polygon(0 -22%, 100% 0, 100% 100%, 0 100%)';
const SECTION_REVEAL_STEPS = [
  {
    yPercent: SECTION_PEEK_Y,
    clipPath: SECTION_CLIP_PEEK,
    duration: 0.8,
  },
  {
    yPercent: SECTION_ONE_THIRD_Y,
    clipPath: SECTION_CLIP_ONE_THIRD,
    duration: 1,
  },
  {
    yPercent: SECTION_TWO_THIRD_Y,
    clipPath: SECTION_CLIP_TWO_THIRD,
    duration: 1.2,
  },
  {
    yPercent: SECTION_OPEN_Y,
    clipPath: SECTION_CLIP_OPEN,
    duration: 1.4,
  },
];
const SECTION_1_HIDDEN_GROUPS = ['p'];
const SECTION_1_VISIBLE_GROUPS = {
  ring: ['f', 'r1', 'r2', 'r3'],
  sun: ['m c', 's'],
};
const SUN_FINAL_REVEAL_NAMES = ['main core'];
const INTRO_CAMERA_START_Z = 300;
const INTRO_CAMERA_END_Z = 1000;
const INTRO_OBJECT_SPIN_Y = Math.PI * 2;
const MAIN_GROUP_NAMES = ['ring', 'sun'];
const INTRO_RISE_OBJECT_NAMES = ['bc1', 'bc2'];
const INTRO_RISE_OFFSET_Y = -520;
const SECTION_1_SCROLL_SPIN_NAMES = ['ring', 'sun', 'c', 'bc1', 'bc2', 'backgroundstars', 'bluelights', 'orbit'];
const SECTION_1_SCROLL_SPIN_EXCLUDE_NAMES = new Set(['bc3', 'bc4']);
const SECTION_1_SCROLL_SCALE_NAMES = ['ring', 'sun', 'c'];
const SECTION_1_SCROLL_MIN_SCALE = 0.58;
let scrollEnabled = false;

const { gsap, ScrollTrigger, Lenis } = window;

gsap.registerPlugin(ScrollTrigger);

const lenis = new Lenis({
  lerp: 0.12,
  smoothWheel: true,
  wheelMultiplier: 0.85,
});

lenis.on('scroll', ScrollTrigger.update);

ScrollTrigger.scrollerProxy(document.documentElement, {
  scrollTop(value) {
    if (arguments.length) {
      lenis.scrollTo(value, { immediate: true });
    }
    return lenis.scroll;
  },
  getBoundingClientRect() {
    return {
      top: 0,
      left: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    };
  },
});

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

gsap.set(['.section2', '.section3'], {
  yPercent: SECTION_CLOSED_Y,
  clipPath: SECTION_CLIP_CLOSED,
  force3D: true,
});
enableScroll();
initCapsuleRain();
initCapsuleWave(lenis);
initBottomLeftPrompt(lenis);

loadSectionOneScene();

async function loadSectionOneScene() {
  const canvas = document.getElementById('section1-canvas');
  const app = new Application(canvas);

  await app.load(SECTION_1_SCENE);
  showOnlySectionOneObjects(app);
  showObjectTree(findSplineObject(app, 'ring'));
  showCGroup(app);
  requestAnimationFrame(() => {
    playSectionOneIntro(app, canvas);
    initSplineScrollSpin(app, { enableScale: true });
    ScrollTrigger.refresh();
  });
}

function showOnlySectionOneObjects(app) {
  SECTION_1_HIDDEN_GROUPS.forEach((groupName) => {
    const group = findSplineObject(app, groupName);

    if (group) {
      hideObjectTree(group);
    }
  });

  Object.entries(SECTION_1_VISIBLE_GROUPS).forEach(([groupName, visibleNames]) => {
    const group = findSplineObject(app, groupName);

    if (group) {
      hideObjectTree(group);
      group.visible = true;
      revealParents(group);
    }

    visibleNames.forEach((name) => {
      const object = findSplineObject(app, name) || findChildByName(group, name);

      if (object) {
        getObjectTree(object).forEach((visibleObject) => {
          visibleObject.visible = true;
        });
        revealParents(object);
      }
    });
  });
}

function showCGroup(app) {
  const cGroup = findSplineObject(app, 'c');

  if (cGroup) {
    showObjectTree(cGroup);
  }
}

function playSectionOneIntro(app, canvas) {
  const camera = findSplineObject(app, 'Camera');
  const sunGroup = findSplineObject(app, 'sun');
  const mainGroups = MAIN_GROUP_NAMES
    .map((name) => findSplineObject(app, name))
    .filter(Boolean);
  const finalRevealObjects = SUN_FINAL_REVEAL_NAMES
    .map((name) => findSplineObject(app, name) || findChildByName(sunGroup, name))
    .filter(Boolean);
  const riseObjects = INTRO_RISE_OBJECT_NAMES
    .map((name) => findSplineObject(app, name))
    .filter(Boolean);
  const mainSpin = createMainSpin(mainGroups);

  gsap.set(canvas, { filter: 'blur(12px)', opacity: 0 });

  finalRevealObjects.forEach((object) => {
    getObjectTree(object).forEach((target) => {
      target.visible = false;
    });
  });

  if (!camera) {
    return;
  }

  camera.visible = true;
  camera.position.x = 0;
  camera.position.y = 0;
  camera.position.z = INTRO_CAMERA_START_Z;
  riseObjects.forEach((object) => {
    object.visible = true;
    object.userData = object.userData || {};
    object.userData.introOriginalY = object.position.y;
    object.position.y = object.userData.introOriginalY + INTRO_RISE_OFFSET_Y;
    revealParents(object);
  });

  const introTimeline = gsap.timeline();

  introTimeline
    .set(canvas, { opacity: 1 }, 0)
    .to(camera.position, {
      z: INTRO_CAMERA_END_Z,
      duration: 4,
      ease: 'power4.out',
    }, 0)
    .to(canvas, {
      filter: 'blur(0px)',
      duration: 4,
      ease: 'power4.out',
    }, 0)
    .to(mainSpin, {
      angle: INTRO_OBJECT_SPIN_Y,
      duration: 4,
      ease: 'power4.out',
      onUpdate: () => {
        updateMainSpin(mainSpin);
      },
      onComplete: () => {
        resetMainSpin(mainSpin);
        finalRevealObjects.forEach((object) => {
          getObjectTree(object).forEach((target) => {
            target.visible = true;
          });
          revealParents(object);
        });
      },
    }, 0);

  if (riseObjects.length) {
    introTimeline.to(riseObjects.map((object) => object.position), {
      y: (index) => riseObjects[index].userData.introOriginalY,
      duration: 0.45,
      ease: 'power3.out',
    }, 0);
  }
}

function createMainSpin(objects) {
  const targets = objects.filter((object) => object.position && object.rotation);
  const pivot = targets.reduce(
    (center, object) => {
      center.x += object.position.x;
      center.z += object.position.z;
      return center;
    },
    { x: 0, z: 0 }
  );

  if (targets.length) {
    pivot.x /= targets.length;
    pivot.z /= targets.length;
  }

  return {
    angle: 0,
    pivot,
    targets: targets.map((object) => ({
      object,
      x: object.position.x,
      z: object.position.z,
      rotationY: object.rotation.y,
    })),
  };
}

function updateMainSpin(spin) {
  const cos = Math.cos(spin.angle);
  const sin = Math.sin(spin.angle);

  spin.targets.forEach(({ object, x, z, rotationY }) => {
    const offsetX = x - spin.pivot.x;
    const offsetZ = z - spin.pivot.z;

    object.position.x = spin.pivot.x + offsetX * cos - offsetZ * sin;
    object.position.z = spin.pivot.z + offsetX * sin + offsetZ * cos;
    object.rotation.y = rotationY + spin.angle;
  });
}

function resetMainSpin(spin) {
  spin.targets.forEach(({ object, x, z, rotationY }) => {
    object.position.x = x;
    object.position.z = z;
    object.rotation.y = rotationY;
  });
}

function initSplineScrollSpin(app, { enableScale = true } = {}) {
  const spinTargets = SECTION_1_SCROLL_SPIN_NAMES
    .map((name) => findSplineObject(app, name))
    .filter((object) => object && object.rotation && !SECTION_1_SCROLL_SPIN_EXCLUDE_NAMES.has(object.name))
    .map((object) => ({
      object,
      rotationY: object.rotation.y,
    }));

  const scaleTargets = enableScale
    ? SECTION_1_SCROLL_SCALE_NAMES
      .map((name) => findSplineObject(app, name))
      .filter((object) => object && object.scale)
      .map((object) => ({
        object,
        scaleX: object.scale.x,
        scaleY: object.scale.y,
        scaleZ: object.scale.z,
      }))
    : [];

  if (!spinTargets.length && !scaleTargets.length) {
    return;
  }

  const scrollState = enableScale ? { angle: 0, scale: 1 } : { angle: 0 };

  function applyScrollState() {
    spinTargets.forEach(({ object, rotationY }) => {
      object.rotation.y = rotationY + scrollState.angle;
    });

    if (enableScale) {
      scaleTargets.forEach(({ object, scaleX, scaleY, scaleZ }) => {
        object.scale.x = scaleX * scrollState.scale;
        object.scale.y = scaleY * scrollState.scale;
        object.scale.z = scaleZ * scrollState.scale;
      });
    }
  }

  function resetScrollState() {
    spinTargets.forEach(({ object, rotationY }) => {
      object.rotation.y = rotationY;
    });

    if (enableScale) {
      scaleTargets.forEach(({ object, scaleX, scaleY, scaleZ }) => {
        object.scale.x = scaleX;
        object.scale.y = scaleY;
        object.scale.z = scaleZ;
      });
    }
  }

  const tweenVars = {
    angle: Math.PI * 2,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-stage',
      start: () => window.innerHeight,
      end: () => window.innerHeight * 4,
      scrub: 1.5,
      invalidateOnRefresh: true,
    },
    onUpdate: applyScrollState,
    onComplete: resetScrollState,
    onReverseComplete: resetScrollState,
  };

  if (enableScale) {
    tweenVars.scale = SECTION_1_SCROLL_MIN_SCALE;
  }

  gsap.to(scrollState, tweenVars);
}

function pauseSectionOneIntro(canvas) {
  gsap.set(canvas, { clearProps: 'filter' });
  enableScroll();
}

function enableScroll() {
  if (scrollEnabled) {
    return;
  }

  scrollEnabled = true;
  unlockPageScroll();
  lenis.start();
  initScrollAnimations();
  requestAnimationFrame(() => {
    ScrollTrigger.refresh(true);
  });
}

window.addEventListener('load', () => {
  ScrollTrigger.refresh(true);
});

function initScrollAnimations() {
  createSectionReveal('.section2', () => window.innerHeight * 3, () => window.innerHeight * 5.4);
  initSection3Reveal(
    {
      selector: '.section3',
      steps: SECTION_REVEAL_STEPS,
      closedState: {
        yPercent: SECTION_CLOSED_Y,
        clipPath: SECTION_CLIP_CLOSED,
      },
      openState: {
        yPercent: SECTION_OPEN_Y,
        clipPath: SECTION_CLIP_OPEN,
      },
    },
    lenis,
  );
  initSection3Overlays(lenis);
  initSection3()
    .then(() => {
      bindSection3OverlaySplineClick();
    })
    .catch((error) => {
      console.error('[section3]', error);
    });
}

function createSectionReveal(sectionSelector, start, end) {
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '.scroll-stage',
      start,
      end,
      scrub: 1.5,
      invalidateOnRefresh: true,
    },
  });

  SECTION_REVEAL_STEPS.forEach((step) => {
    timeline.to(sectionSelector, {
      yPercent: step.yPercent,
      clipPath: step.clipPath,
      force3D: true,
      ease: 'none',
      duration: step.duration,
    });
  });
}

function lockPageScroll() {
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
}

function unlockPageScroll() {
  document.documentElement.style.overflow = '';
  document.body.style.overflow = '';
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

function hideObjectTree(root) {
  getObjectTree(root).forEach((object) => {
    if (!isSceneSupportObject(object)) {
      object.visible = false;
    }
  });
}

function showObjectTree(root) {
  getObjectTree(root).forEach((object) => {
    object.visible = true;
  });
  revealParents(root);
}

function findChildByName(root, name) {
  return getObjectTree(root).find((object) => String(object.name || '').trim() === name);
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

// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|kitchen|end|caught (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import {
  BEST_DISTANCE_KEY, BEST_KEY, LIVES, STEP, STREAK_KEY,
} from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BOSS_DODGED, EVENT_BOSS_SPOTTED, EVENT_CORN, EVENT_DASH, EVENT_ESCAPED,
  EVENT_HIDE, EVENT_HIT, EVENT_OVER_CAUGHT, EVENT_POWER, EVENT_SHIELD_BLOCK, EVENT_SPOTTED,
  EVENT_STAGE,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_DASH, ACTION_HIDE, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_OVER_CAUGHT, SCREEN_OVER_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readNumber(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveNumber(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): records then last this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: false }, 8);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readNumber(BEST_KEY);
  let bestDistance = readNumber(BEST_DISTANCE_KEY);
  let streak = readNumber(STREAK_KEY);
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.startMusic();
    audio.gobble();
    announce(`Playing. ${LIVES} lives. Run ${300} metres to escape!`);
  }

  function endGame(escaped) {
    const score = Math.floor(world.state.score);
    const distance = Math.floor(world.state.distance);
    if (score > best) {
      best = score;
      saveNumber(BEST_KEY, best);
    }
    if (distance > bestDistance) {
      bestDistance = distance;
      saveNumber(BEST_DISTANCE_KEY, bestDistance);
    }
    if (escaped) {
      streak += 1;
      saveNumber(STREAK_KEY, streak);
      screen = SCREEN_OVER_ESCAPED;
      audio.win();
      announce(`Escaped! Score ${score}. Escape streak ${streak}.`);
    } else {
      streak = 0;
      saveNumber(STREAK_KEY, streak);
      screen = SCREEN_OVER_CAUGHT;
      audio.lose();
      announce(`Caught for dinner. Score ${score}. Best ${best}.`);
    }
    audio.stopMusic();
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER_CAUGHT || screen === SCREEN_OVER_ESCAPED)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      audio.startMusic();
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_JUMP) audio.jump();
    const events = world.step(STEP, input.direction(), actions, false);
    if (events & EVENT_ESCAPED) {
      endGame(true);
      return;
    }
    if (events & EVENT_OVER_CAUGHT) {
      endGame(false);
      return;
    }
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_SHIELD_BLOCK) {
      audio.power();
      announce('Shield blocked the hit!');
    }
    if (events & EVENT_CORN) audio.pickup();
    if (events & EVENT_POWER) audio.power();
    if (events & EVENT_DASH) audio.whoosh();
    if (events & EVENT_HIDE) {
      audio.gobble();
      announce('Hidden in the haystack. The farmer is searching…');
    }
    if (events & EVENT_SPOTTED) {
      audio.alarm();
      announce('Spotted! Run!');
    }
    if (events & EVENT_BOSS_SPOTTED) {
      audio.chefShout();
      announce('The boss chef is charging!');
    }
    if (events & EVENT_BOSS_DODGED) {
      audio.power();
      announce('Dodged the chef! +50 points.');
    }
    if (events & EVENT_STAGE) {
      audio.gobble();
      announce(`Stage ${world.state.stage + 1}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += dt;
    last = now;
    clock += dt;
    // One-shot presses are taken once per frame; the gameplay ones (jump/dash/hide)
    // ride into the first fixed step only, so a press is never lost or doubled.
    const actions = input.takeActions();
    handleActions(actions);
    let pending = actions & (ACTION_JUMP | ACTION_DASH | ACTION_HIDE);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(pending);
        pending = 0;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { muted }, clock);
  }

  // Leaving the tab pauses a running game rather than letting knives fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  announce('The Great Turkey Escape v2. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

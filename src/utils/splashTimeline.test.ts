import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPLASH_FADE_OUT_MS,
  SPLASH_SCENES,
  SPLASH_TOTAL_DURATION_MS,
  getSplashProgress,
  getSplashScene,
  getSplashSceneIndex,
  isSplashExiting,
  shouldAutoShowSplash,
} from './splashTimeline';

test('splash scenes cover the full 8.2s timeline with exact color sequence', () => {
  assert.equal(SPLASH_TOTAL_DURATION_MS, 8200);
  assert.equal(SPLASH_FADE_OUT_MS, 700);
  assert.equal(SPLASH_SCENES.length, 4);
  assert.deepEqual(
    SPLASH_SCENES.map((s) => s.accentHex),
    ['#14B8A6', '#06B6D4', '#10B981', '#14B8A6']
  );
  assert.equal(SPLASH_SCENES[0].startMs, 0);
  assert.equal(SPLASH_SCENES[0].endMs, 2200);
  assert.equal(SPLASH_SCENES[1].startMs, 2200);
  assert.equal(SPLASH_SCENES[1].endMs, 4200);
  assert.equal(SPLASH_SCENES[2].startMs, 4200);
  assert.equal(SPLASH_SCENES[2].endMs, 6200);
  assert.equal(SPLASH_SCENES[3].startMs, 6200);
  assert.equal(SPLASH_SCENES[3].endMs, 8200);
});

test('getSplashSceneIndex maps boundary timestamps to the exact scene', () => {
  assert.equal(getSplashSceneIndex(-100), 0);
  assert.equal(getSplashSceneIndex(0), 0);
  assert.equal(getSplashSceneIndex(2199), 0);
  assert.equal(getSplashSceneIndex(2200), 1);
  assert.equal(getSplashSceneIndex(4199), 1);
  assert.equal(getSplashSceneIndex(4200), 2);
  assert.equal(getSplashSceneIndex(6199), 2);
  assert.equal(getSplashSceneIndex(6200), 3);
  assert.equal(getSplashSceneIndex(8200), 3);
  assert.equal(getSplashScene(3100).id, 'saude');
  assert.equal(getSplashScene(5100).id, 'meio_ambiente');
  assert.equal(getSplashScene(7100).id, 'brand');
});

test('getSplashProgress clamps between 0 and 1 and detects 700ms exit window', () => {
  assert.equal(getSplashProgress(-50), 0);
  assert.equal(getSplashProgress(0), 0);
  assert.equal(getSplashProgress(4100), 0.5);
  assert.equal(getSplashProgress(8200), 1);
  assert.equal(getSplashProgress(9900), 1);

  assert.equal(isSplashExiting(6200), false);
  assert.equal(isSplashExiting(7499), false);
  assert.equal(isSplashExiting(7500), true);
  assert.equal(isSplashExiting(8100), true);
});

test('shouldAutoShowSplash enforces session flag, diretoria mode, and autostart', () => {
  assert.equal(
    shouldAutoShowSplash({
      isDiretoriaMode: false,
      search: '',
      hasSeenInSession: false,
    }),
    true
  );
  assert.equal(
    shouldAutoShowSplash({
      isDiretoriaMode: false,
      search: '',
      hasSeenInSession: true,
    }),
    false
  );
  assert.equal(
    shouldAutoShowSplash({
      isDiretoriaMode: true,
      search: '?modo=diretoria',
      hasSeenInSession: false,
    }),
    false
  );
  assert.equal(
    shouldAutoShowSplash({
      isDiretoriaMode: false,
      search: '?modo=diretoria',
      hasSeenInSession: false,
    }),
    false
  );
  assert.equal(
    shouldAutoShowSplash({
      isDiretoriaMode: false,
      search: '?autostart=1',
      hasSeenInSession: false,
    }),
    false
  );
});

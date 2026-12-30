import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODULE_THEMES,
  getModuleTheme,
  resolveActiveThemeKey,
} from './moduleThemes';
import type { ModuleKey } from '../types/sst';

test('MODULE_THEMES maps every SMS module and pillar to its exact accent hex and color token', () => {
  const expected: Record<ModuleKey, { colorName: string; hex: string }> = {
    overview: { colorName: 'teal', hex: '#14B8A6' },
    diretoria: { colorName: 'indigo', hex: '#818CF8' },
    acidentes: { colorName: 'rose', hex: '#F43F5E' },
    cipa: { colorName: 'emerald', hex: '#10B981' },
    epi: { colorName: 'yellow', hex: '#EAB308' },
    manutencao: { colorName: 'orange', hex: '#F97316' },
    nr23: { colorName: 'red', hex: '#EF4444' },
    brigadistas: { colorName: 'red', hex: '#EF4444' },
    treinamentos: { colorName: 'sky', hex: '#38BDF8' },
    saude: { colorName: 'cyan', hex: '#06B6D4' },
    meio_ambiente: { colorName: 'green', hex: '#22C55E' },
  };

  for (const [key, exp] of Object.entries(expected)) {
    const theme = getModuleTheme(key as ModuleKey);
    assert.equal(theme.colorName, exp.colorName, `colorName mismatch for ${key}`);
    assert.equal(theme.hex, exp.hex, `hex mismatch for ${key}`);
    assert.ok(theme.rgb.split(',').length === 3, `valid rgb triplet for ${key}`);
    assert.ok(theme.primaryButtonClass.length > 0);
    assert.ok(theme.sidebarActiveClass.length > 0);
    assert.ok(theme.sidebarIndicatorClass.length > 0);
    assert.ok(theme.headerBorderClass.length > 0);
  }

  assert.equal(Object.keys(MODULE_THEMES).length, 11);
});

test('resolveActiveThemeKey prioritizes standalone diretoria, portal home, expansion pillars, and active module', () => {
  assert.equal(resolveActiveThemeKey(null, 'overview', true), 'diretoria');
  assert.equal(resolveActiveThemeKey('seguranca', 'manutencao', true), 'diretoria');
  assert.equal(resolveActiveThemeKey(null, 'manutencao', false), 'overview');
  assert.equal(resolveActiveThemeKey('saude', 'overview', false), 'saude');
  assert.equal(resolveActiveThemeKey('meio_ambiente', 'overview', false), 'meio_ambiente');
  assert.equal(resolveActiveThemeKey('seguranca', 'manutencao', false), 'manutencao');
  assert.equal(resolveActiveThemeKey('seguranca', 'acidentes', false), 'acidentes');
  assert.equal(resolveActiveThemeKey('seguranca', 'brigadistas', false), 'nr23');
});

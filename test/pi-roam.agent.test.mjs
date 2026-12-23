import assert from 'node:assert/strict';
import test from 'node:test';
import { agent, connect, _internal } from '../pi-roam.agent.js';

const gw = { v1: 'http://127.0.0.1:3425/v1', key: 'test-key' };

test('agent metadata identifies Pi Roam and its models.json', () => {
  assert.equal(agent.id, 'pi-roam');
  assert.equal(agent.name, 'Pi Roam');
  assert.equal(agent.config, '~/.config/pi/server/default/models.json');
  assert.deepEqual(agent.merge, ['providers']);
  assert.equal(agent.icon, 'https://radius.earendil.com/assets/pi/favicon.svg');
});

test('connect writes only providers.magpie with Magpie gateway info', () => {
  const out = connect({
    gateway: gw,
    models: [
      { id: 'group/deepseek-flash', name: 'Deepseek-Flash · routing group' },
      { id: 'wegent/deepseek-v4.1-flash' },
      { id: '' },
      null,
    ],
  });
  assert.deepEqual(out, {
    providers: {
      magpie: {
        baseUrl: gw.v1,
        api: 'openai-completions',
        apiKey: gw.key,
        models: [
          { id: 'group/deepseek-flash', name: 'Deepseek-Flash · routing group' },
          { id: 'wegent/deepseek-v4.1-flash' },
        ],
      },
    },
  });
});

test('model metadata maps context, output, images, thinking levels and pricing', () => {
  const out = connect({
    gateway: gw,
    models: [
      {
        id: 'wegent/moonshot-kimi-k3.1-pro',
        name: 'Kimi K3.1 Pro',
        context: 262144,
        output: 32768,
        images: true,
        efforts: ['low', 'medium', 'high'],
        pricing: {
          prompt: '0.000001',
          completion: '0.000002',
          input_cache_read: '0.0000001',
          input_cache_write: '0.0000025',
        },
      },
    ],
  });
  assert.deepEqual(out.providers.magpie.models, [
    {
      id: 'wegent/moonshot-kimi-k3.1-pro',
      name: 'Kimi K3.1 Pro',
      contextWindow: 262144,
      maxTokens: 32768,
      input: ['text', 'image'],
      reasoning: true,
      thinkingLevelMap: {
        off: null,
        minimal: null,
        low: 'low',
        medium: 'medium',
        high: 'high',
        xhigh: null,
        max: null,
      },
      cost: { input: 1, output: 2, cacheRead: 0.1, cacheWrite: 2.5 },
    },
  ]);
});

test('output is capped by context window and invalid numbers are dropped', () => {
  const entry = _internal.modelEntry({
    id: 'm',
    context: 8000,
    output: 32000,
    efforts: [],
    pricing: { prompt: 'abc', completion: '0' },
  });
  assert.equal(entry.contextWindow, 8000);
  assert.equal(entry.maxTokens, 8000);
  assert.equal(entry.reasoning, undefined);
  assert.equal(entry.cost, undefined);
});

test('thinking levels handles none/light/extra_high aliases', () => {
  assert.deepEqual(_internal.thinkingLevels(['none', 'light', 'extra_high']), {
    off: 'none',
    minimal: null,
    low: 'light',
    medium: null,
    high: null,
    xhigh: 'extra_high',
    max: null,
  });
});

test('ids are trimmed, empty and duplicate entries are skipped', () => {
  const models = _internal.entries([
    { id: ' a ' },
    { id: 'a' },
    { id: '   ' },
    { id: 'b' },
  ]);
  assert.deepEqual(models.map((m) => m.id), ['a', 'b']);
});

test('no models throws so Magpie leaves the previous models.json intact', () => {
  assert.throws(() => connect({ gateway: gw, models: [] }), /No models visible/);
  assert.throws(() => _internal.entries(undefined), /No models visible/);
});

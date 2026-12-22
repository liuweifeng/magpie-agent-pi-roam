import assert from 'node:assert/strict';
import test from 'node:test';
import { agent, connect, _internal } from '../pi-roam.agent.js';

test('agent metadata identifies Pi Roam and its models.json', () => {
  assert.equal(agent.id, 'pi-roam');
  assert.equal(agent.name, 'Pi Roam');
  assert.equal(agent.config, '~/.config/pi/server/default/models.json');
  assert.deepEqual(agent.merge, ['providers']);
  assert.equal(agent.icon, 'https://radius.earendil.com/assets/pi/favicon.svg');
});

test('connect writes only providers.magpie with Magpie gateway info', () => {
  const out = connect({
    gateway: { v1: 'http://127.0.0.1:3425/v1', key: 'test-key' },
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
        baseUrl: 'http://127.0.0.1:3425/v1',
        api: 'openai-completions',
        apiKey: 'test-key',
        models: [
          { id: 'group/deepseek-flash', name: 'Deepseek-Flash · routing group' },
          { id: 'wegent/deepseek-v4.1-flash' },
        ],
      },
    },
  });
});

test('no models still produces a valid empty provider', () => {
  const out = connect({ gateway: { v1: 'http://127.0.0.1:3425/v1', key: 'k' }, models: [] });
  assert.deepEqual(out.providers.magpie.models, []);
  assert.deepEqual(_internal.entries(undefined), []);
});

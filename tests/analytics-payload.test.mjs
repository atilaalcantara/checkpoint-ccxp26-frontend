import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeAnalyticsEvent } from '../src/scripts/analytics-payload.ts';

test('adds environment and removes identifying or content-bearing event properties', () => {
  const event = { event: '$autocapture', properties: {
    '$event_type': 'click', '$pathname': '/', '$current_url': 'https://example.test/?email=a%40b.test#private',
    '$elements': [{ text: 'private answer', attr__aria_label: 'send a photo' }], '$utm_campaign': 'visitor@example.test',
    '$ip': '192.0.2.1', '$geoip_country_name': 'United States', '$raw_user_agent': 'browser-specific string',
    '$referring_domain': 'example.test', 'title': 'private title', '$browser': 'Chrome', '$device_type': 'Mobile',
  } };

  const result = sanitizeAnalyticsEvent(event, 'hlg');

  assert.equal(result.properties.environment, 'hlg');
  assert.equal(result.properties.$geoip_disable, true);
  assert.equal(result.properties.$event_type, 'click');
  assert.equal(result.properties.$pathname, '/');
  assert.equal('$current_url' in result.properties, false);
  assert.equal('$elements' in result.properties, false);
  assert.equal('$utm_campaign' in result.properties, false);
  assert.equal('$ip' in result.properties, false);
  assert.equal('$geoip_country_name' in result.properties, false);
  assert.equal('$raw_user_agent' in result.properties, false);
  assert.equal('$referring_domain' in result.properties, false);
  assert.equal('title' in result.properties, false);
  assert.equal(result.properties.$browser, 'Chrome');
  assert.equal(result.properties.$device_type, 'Mobile');
});

test('keeps the event absent when PostHog supplies no event', () => {
  assert.equal(sanitizeAnalyticsEvent(null, 'prd'), null);
});

test('archive: adiciona edition/mode sem reintroduzir propriedades removidas', () => {
  const event = { event: 'section_view', properties: { section: 'enquete', title: 'x', mode: 'forjado' } };
  const result = sanitizeAnalyticsEvent(event, 'prd', { edition: '2026', mode: 'archive' });
  assert.equal(result.properties.edition, '2026');
  assert.equal(result.properties.mode, 'archive');
  assert.equal('title' in result.properties, false);
});

import type { PostHog } from 'posthog-js';
import { sanitizeAnalyticsEvent } from './analytics-payload';

const consentKey = 'checkpoint-analytics-consent-v1';
const enabled = import.meta.env.PUBLIC_ANALYTICS_ENABLED === 'true' &&
  (import.meta.env.PUBLIC_ANALYTICS_ENV === 'hlg' || import.meta.env.PUBLIC_ANALYTICS_ENV === 'prd') &&
  Boolean(import.meta.env.PUBLIC_POSTHOG_TOKEN);
let client: PostHog | null = null;
let loading: Promise<void> | null = null;

function capture(name: string, properties: Record<string, string | number | boolean> = {}) {
  try { client?.capture(name, properties); } catch { /* Analytics must never block participation. */ }
}

async function enableAnalytics() {
  if (!enabled || client || loading) return loading;
  loading = import('posthog-js').then(({ default: posthog }) => {
    if (localStorage.getItem(consentKey) !== 'accepted') { loading = null; return; }
    const environment = import.meta.env.PUBLIC_ANALYTICS_ENV;
    posthog.init(import.meta.env.PUBLIC_POSTHOG_TOKEN, {
      api_host: 'https://us.i.posthog.com',
      defaults: '2026-08-30',
      autocapture: false,
      mask_all_text: true,
      mask_all_element_attributes: true,
      capture_pageview: 'history_change',
      capture_pageleave: 'if_capture_pageview',
      capture_dead_clicks: false,
      rageclick: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_feature_flags: true,
      capture_performance: false,
      person_profiles: 'never',
      property_denylist: ['$ip', '$geoip_city_name', '$geoip_country_name', '$geoip_country_code', '$geoip_continent_name', '$geoip_continent_code', '$geoip_postal_code', '$geoip_time_zone'],
      respect_dnt: true,
      before_send: event => sanitizeAnalyticsEvent(event, environment, import.meta.env.PUBLIC_MODE === 'archive' ? { edition: '2026', mode: 'archive' } : {}),
    });
    client = posthog;
    if (posthog.has_opted_out_capturing()) {
      posthog.opt_in_capturing();
    }
    document.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;
      const target = event.target.closest('a, button');
      if (!target || target.closest('.ph-no-autocapture, [data-ph-no-autocapture], [data-analytics-exclude]')) return;
      const section = target.closest<HTMLElement>('section[id]')?.id;
      capture('ui_click', { element: target.localName, ...(section ? { section } : {}) });
    }, { capture: true, passive: true });
    const seen = new Set<string>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const section = (entry.target as HTMLElement).id;
        if (!entry.isIntersecting || seen.has(section)) continue;
        seen.add(section);
        capture('section_view', { section });
      }
    }, { threshold: 0.5 });
    document.querySelectorAll<HTMLElement>('#inicio, #enquete, #fotos').forEach(section => observer.observe(section));
  }).catch(() => { loading = null; });
  return loading;
}

function saveConsent(value: 'accepted' | 'rejected') {
  try { localStorage.setItem(consentKey, value); } catch { return; }
  document.querySelector<HTMLElement>('[data-analytics-consent]')?.setAttribute('hidden', '');
  document.querySelector<HTMLElement>('[data-analytics-settings]')?.removeAttribute('hidden');
  if (value === 'accepted') {
    if (client) client.opt_in_capturing();
    else void enableAnalytics();
  }
  else client?.opt_out_capturing();
}

if (enabled) {
  const choice = (() => { try { return localStorage.getItem(consentKey); } catch { return null; } })();
  if (choice === 'accepted') void enableAnalytics();
  else if (choice !== 'rejected') document.querySelector<HTMLElement>('[data-analytics-consent]')?.removeAttribute('hidden');
  if (choice === 'accepted' || choice === 'rejected') document.querySelector<HTMLElement>('[data-analytics-settings]')?.removeAttribute('hidden');
  document.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-analytics-choice]');
    if (button?.dataset.analyticsChoice === 'accepted' || button?.dataset.analyticsChoice === 'rejected') {
      saveConsent(button.dataset.analyticsChoice);
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === consentKey && event.newValue === 'rejected') client?.opt_out_capturing();
    if (event.key === consentKey && event.newValue === 'accepted') {
      if (client) client.opt_in_capturing();
      else void enableAnalytics();
    }
  });
}

export const analytics = {
  capture,
  enabled,
  photoSource(source: 'camera' | 'gallery') { capture('photo_source_selected', { source }); },
  photoStarted() { capture('photo_upload_started'); },
  photoCompleted() { capture('photo_upload_completed'); },
  photoCancelled() { capture('photo_upload_cancelled'); },
  photoFailed(category: string) { capture('photo_upload_failed', { category }); },
  photoOpened() { capture('recent_photo_opened'); },
  voteStarted() { capture('poll_vote_started'); },
  voteCompleted() { capture('poll_vote_completed'); },
  error(feature: 'poll' | 'photo' | 'participation', code: string) { capture('interaction_error', { feature, code }); },
};

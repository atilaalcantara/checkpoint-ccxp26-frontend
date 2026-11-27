export function sanitizeAnalyticsEvent<T extends { properties: Record<string, unknown> }>(event: T | null, environment: string): T | null {
  if (!event) return null;
  event.properties.environment = environment;
  for (const key of Object.keys(event.properties)) {
    if (/text|title|label|value|email|phone|message|content|file|clipboard|url|href|referr|utm|campaign|gclid|fbclid|msclkid|ttclid|elements|user_agent|timezone|language|\$ip|\$geoip/i.test(key))
      delete event.properties[key];
  }
  event.properties.$geoip_disable = true;
  return event;
}

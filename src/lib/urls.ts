import { FREDERICK_VENUE } from "@/lib/constants";

const MARKETING_REF = "sammorrispb";
const UTM_SOURCE = "sammorrispb";

export type FamilyDest = "nga" | "ld";

const FAMILY_BASES: Record<FamilyDest, string> = {
  nga: "https://nextgenpbacademy.com",
  // www, not the apex: the apex 301s to http://www.linkanddink.com (an extra,
  // briefly-insecure hop) and serves the agent frontend, not the main site.
  ld: "https://www.linkanddink.com",
};

export function familyMarketingRef(dest: FamilyDest): string {
  return `sammorrispb_footer_${dest}`;
}

export function familySiteUrl(
  dest: FamilyDest,
  path: string = "/",
  opts?: { campaign?: string; content?: string },
): string {
  const url = new URL(path, FAMILY_BASES[dest]);
  url.searchParams.set("utm_source", UTM_SOURCE);
  url.searchParams.set("utm_medium", "cross_family_nav");
  url.searchParams.set("utm_campaign", opts?.campaign ?? "family_reciprocal");
  url.searchParams.set("utm_content", opts?.content ?? `footer_${dest}`);
  url.searchParams.set("ref", familyMarketingRef(dest));
  return url.toString();
}

export { MARKETING_REF, UTM_SOURCE };

/**
 * Deep link to a single dated session on The Pickl Park's booking platform.
 *
 * Podplay mints a NEW uuid for every occurrence — there is no stable per-class
 * or per-series URL, and the public listing only exposes a rolling ~2-week
 * window — so these ids are dated data, not permanent constants. See the
 * PICKL_PARK_SESSIONS note in programs/pickl-park/page.tsx for the refresh
 * routine and the fallback behaviour when one goes stale.
 */
export function picklParkEventUrl(eventId: string): string {
  return `${FREDERICK_VENUE.eventUrlBase}/${eventId}`;
}

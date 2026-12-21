import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as cheerio from "cheerio";
import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { COACH_REQUEST_URL, GAME_ON_COACH_EMAIL, LESSON_HANDOFF_NOTE } from "@/lib/constants";
import { COACHING_FAQS } from "@/lib/coachingFaq";
import { generateDripEmail } from "@/lib/emailTemplates";
import { faqJsonLd } from "@/lib/seo";
import { LessonLink } from "@/components/LessonLink";

vi.stubGlobal("React", React);

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
const RETIRED_HOSTS = /coach\.(?:linkanddink|sammorrispb)\.com/i;

function collectSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return collectSourceFiles(full);
    return /\.(ts|tsx)$/.test(entry) ? [full] : [];
  });
}

const SOURCES = new Map(collectSourceFiles(SRC).map((file) => [
  path.relative(SRC, file).split(path.sep).join("/"), readFileSync(file, "utf8"),
]));

describe("adult lesson requests use the Game On inbox, not a booking page", () => {
  it("prefills only a subject, with no tracking headers or player data", () => {
    const url = new URL(COACH_REQUEST_URL);
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe("sam.morris@gameonsports.club");
    expect(url.pathname).toBe(GAME_ON_COACH_EMAIL);
    expect([...url.searchParams]).toEqual([["subject", "Game On adult lesson inquiry"]]);
    expect(LESSON_HANDOFF_NOTE).toMatch(/email app.*Game On/);
  });

  it.each([1, 2, 3])("adult drip step %s uses the Game On email but preserves the youth destination", (step) => {
    const optout = "https://example.test/unsubscribe";
    const adult = generateDripEmail(step, "Private Lesson", "Test", optout).body;
    const youth = generateDripEmail(step, "Youth Programs", "Test", optout).body;
    expect(adult).toContain(GAME_ON_COACH_EMAIL);
    expect(adult).toContain(optout);
    expect(adult).not.toMatch(RETIRED_HOSTS);
    expect(youth).toContain("https://nextgenpbacademy.com");
    expect(youth).not.toContain(GAME_ON_COACH_EMAIL);
  });
});

describe("<LessonLink> always renders the email action and its handoff", () => {
  const BTN = "btn-gradient px-8";

  it.each([
    undefined,
    { event: "external_link", label: "Request a Lesson", page: "coaching" } as const,
    { event: "cta_click", label: "Request a Lesson", page: "programs", section: "footer_cta" } as const,
  ])("renders one direct email anchor with no new tab (%j)", (tracking) => {
    const $ = cheerio.load(renderToStaticMarkup(
      <LessonLink className={BTN} tracking={tracking}>Request a private lesson</LessonLink>,
    ));
    expect($("a")).toHaveLength(1);
    const a = $("a").first();
    expect(a.attr("href")).toBe(COACH_REQUEST_URL);
    expect(a.text()).toBe("Request a private lesson");
    expect(a.attr("class")).toBe(BTN);
    expect(a.attr("target")).not.toBe("_blank");
    const note = $("[data-lesson-handoff]");
    expect(note).toHaveLength(1);
    expect(note.text()).toBe(LESSON_HANDOFF_NOTE);
    expect(note.attr("id")).toBeTruthy();
    expect(a.attr("aria-describedby")).toBe(note.attr("id"));
  });

  it("wrapperClassName replaces the default wrapper layout", () => {
    const $ = cheerio.load(renderToStaticMarkup(
      <LessonLink className={BTN} wrapperClassName="flex flex-col items-stretch gap-2">x</LessonLink>,
    ));
    expect($("[data-lesson-link]").attr("class")).toBe("flex flex-col items-stretch gap-2");
  });
});

describe("lesson handoff and paused cohort coverage", () => {
  it("all lesson links share the one destination and neither retired host is present", () => {
    expect(SOURCES.size).toBeGreaterThan(40);
    expect(SOURCES.get("lib/constants.ts")).toContain("export const COACH_REQUEST_URL");
    const permitted = [
      "lib/constants.ts", "components/LessonLink.tsx", "components/Nav.tsx",
      "components/MobileCTA.tsx", "components/Footer.tsx", "components/QuizClient.tsx", "lib/quiz.ts",
    ];
    expect([...SOURCES].filter(([, s]) => /COACH_REQUEST_URL/.test(s)).map(([f]) => f).sort()).toEqual(permitted.sort());
    expect([...SOURCES].filter(([, s]) => RETIRED_HOSTS.test(s)).map(([f]) => f)).toEqual([]);
  });

  it("keeps every in-body lesson action and renders no cohort signup CTA", () => {
    const actual: Record<string, number> = {};
    for (const [file, source] of SOURCES) {
      if (file === "components/LessonLink.tsx" || !file.endsWith(".tsx")) continue;
      const count = source.match(/<LessonLink\b/g)?.length ?? 0;
      if (count > 0) actual[file] = count;
    }
    expect(actual).toEqual({
      "app/about/page.tsx": 1,
      "app/programs/coaching/page.tsx": 4,
      "app/programs/page.tsx": 2,
      "app/programs/pickl-park/page.tsx": 1,
    });
    const cohort = SOURCES.get("app/programs/cohort/page.tsx") ?? "";
    expect(cohort).toContain("Cohort signup is paused.");
    expect(cohort).not.toMatch(/join the cohort pool|new cohorts launch monthly|reserve before/i);
    expect(cohort).not.toMatch(/href=["'][^"']*\/signup/);
  });

  it("FAQ structured data uses the same Game On email and no retired host", () => {
    const booking = COACHING_FAQS.find((f) => f.question === "How do I book a private pickleball lesson?");
    expect(booking?.answer).toContain(GAME_ON_COACH_EMAIL);
    expect(JSON.stringify(faqJsonLd(COACHING_FAQS))).not.toMatch(RETIRED_HOSTS);
    const page = SOURCES.get("app/programs/coaching/page.tsx") ?? "";
    expect(page).toMatch(/faqJsonLd\(\s*COACHING_FAQS\s*\)/);
    expect(page).not.toContain('"FAQPage"');
  });
});

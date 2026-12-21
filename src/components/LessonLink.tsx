import { useId, type ReactNode } from "react";
import { TrackedLink } from "@/components/TrackedLink";
import { TrackedExternalLink } from "@/components/TrackedExternalLink";
import { COACH_REQUEST_URL, LESSON_HANDOFF_NOTE } from "@/lib/constants";

/** Renders an adult lesson inquiry link and its email handoff note together. */
type Tracking =
  // Preserve click attribution without adding headers to the mailto URL.
  | { event: "external_link"; label: string; page: string }
  // Fires `cta_click` with the link as `destination` (TrackedLink).
  | { event: "cta_click"; label: string; page: string; section: string };

type LessonLinkProps = {
  tracking?: Tracking;
  /** Classes for the button itself. */
  className: string;
  /** Layout of the button plus line. Replaces the centered default. */
  wrapperClassName?: string;
  children: ReactNode;
};

const DEFAULT_WRAPPER = "flex flex-col items-center gap-2";

export function LessonLink({
  tracking,
  className,
  wrapperClassName = DEFAULT_WRAPPER,
  children,
}: LessonLinkProps) {
  const noteId = useId();
  const href = COACH_REQUEST_URL;

  let link: ReactNode;
  if (tracking?.event === "external_link") {
    link = (
      <TrackedExternalLink
        href={href}
        label={tracking.label}
        target="_self"
        page={tracking.page}
        className={className}
        aria-describedby={noteId}
      >
        {children}
      </TrackedExternalLink>
    );
  } else if (tracking?.event === "cta_click") {
    link = (
      <TrackedLink
        href={href}
        className={className}
        aria-describedby={noteId}
        eventProps={{
          label: tracking.label,
          page: tracking.page,
          section: tracking.section,
          destination: href,
        }}
      >
        {children}
      </TrackedLink>
    );
  } else {
    link = (
      <a
        href={href}
        className={className}
        aria-describedby={noteId}
      >
        {children}
      </a>
    );
  }

  return (
    <div data-lesson-link="lesson" className={wrapperClassName}>
      {link}
      <p id={noteId} data-lesson-handoff className="text-text-muted text-xs leading-snug">
        {LESSON_HANDOFF_NOTE}
      </p>
    </div>
  );
}

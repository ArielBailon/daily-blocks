import { ViewTransition, type ReactNode } from "react";

// Tab changes (40): the screen's <main> slides toward the chosen tab
// ("nav-forward" / "nav-back" from the tab links). A screen that appears
// without a tab type (a loaded screen replacing its skeleton, browser back)
// only fades in. The skeleton fades out when the content replaces it. The
// classes are defined in globals.css; fixed bars stay outside the <main>.
const NAV = { "nav-forward": "nav-forward", "nav-back": "nav-back" } as const;

const SCREEN = {
  enter: { ...NAV, default: "screen-reveal" },
  exit: { ...NAV, default: "none" },
};

const SKELETON = {
  enter: { ...NAV, default: "none" },
  exit: { ...NAV, default: "screen-fade-out" },
};

export function ScreenTransition({
  skeleton = false,
  children,
}: {
  skeleton?: boolean;
  children: ReactNode;
}) {
  const { enter, exit } = skeleton ? SKELETON : SCREEN;
  return (
    <ViewTransition enter={enter} exit={exit} default="none">
      {children}
    </ViewTransition>
  );
}

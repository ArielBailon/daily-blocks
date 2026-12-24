# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner of the instance (Ariel), using it daily as an installable mobile web app. Two scenes dominate:

- **During the day:** planning the day in 30-minute blocks and ticking blocks off as they happen, often in a few seconds between other tasks.
- **At the gym:** logging sets between rests, with little time, one hand and divided attention.

The project is open source, one instance per user, but the design target is this single user.

## Product Purpose

Kairos replaces rewriting a Deep-Work-style time-block schedule by hand every day, and keeps an immutable record of how much of each day's plan actually got done. On top of the planner it tracks gym workouts with progression and Pomodoro focus sessions, and Biblioteca keeps the user's books, entertainment and links. Success: planning and ticking a day takes seconds, logging a set never slows the workout, and the history honestly shows progress.

## Positioning

Workout progression advice comes only from the user's own logged sessions. Nothing is entered twice.

## Operating Context

- Day: 30-minute blocks from a start to an end time (only :00/:30), free-text activity, optional tag (Deep, Gym, Caminata, Job Hunting, Pantallas), auto-saved checkbox. Future days can be planned but not checked; past days are read-only snapshots.
- Templates load into empty blocks when generating a day.
- Fitness: a weekly routine (Push, Pull, Legs A, Upper, Legs B, rest days with a walk), active session with sets, rest timer, substitutes, elbow-pain check and a post-session walk; history, per-session summary with next-session recommendations, weekly sets per muscle and per-exercise progress.
- Biblioteca: three lists edited in place, Libros, Entertainment (series, films, anime, manga) and Resources (links that open in a new tab).
- Block-change push notifications, configurable per tag.

## Capabilities and Constraints

- Next.js + Prisma/Postgres, deployed on Vercel; single-password login.
- Every default must be configurable in Ajustes, never hard-coded.
- Business logic lives in pure, tested functions; UI only orchestrates.
- Out of scope: in-app routine editor, multi-user accounts, native wrappers.

## Brand Commitments

- Name: Kairos. Interface language: Spanish.
- A user-chosen colour palette is a wanted capability for the minimalist direction: the user picks background, text and accent freely, and the app only warns when contrast fails.

## Evidence on Hand

Real data in the user's database: day blocks and tags, 12+ workout sessions with PRs, weekly sets per muscle. Screenshots of every current view: `.playwright-mcp/shots/`. No testimonials or third-party claims exist; none should be invented.

## Product Principles

1. Seconds, not minutes: the most frequent actions (tick a block, log a set) take one tap.
2. Honest record: what was planned and what was done are never blurred.
3. Configurable, not prescribed: defaults live in settings.
4. One hand, divided attention: primary actions sit in thumb reach and read at arm's length.

## Accessibility & Inclusion

No product-specific requirement established beyond WCAG AA contrast, 44 px touch targets and reduced-motion respect.

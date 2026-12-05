---
name: Depth30
description: Mobile day-planner in 30-minute blocks plus a gym log; exploration of five candidate worlds on one shared skeleton, pending choice.
colors:
  # A · Esencial (pinned). bg/fg/ac are user-chosen; values below are the shipped default ("Grafito"). The rest is derived.
  a-bg: "#101012"
  a-fg: "#ededf0"
  a-ac: "#5b93ff"
  a-mu: "#99999c"
  a-ln: "#2f2f31"
  a-acf: "#000000"
  a-arc-partial: "#365289"
  a-arc-miss: "#1b2436"
  # B · Partitura
  b-lacquer: "#0d0c0b"
  b-surface: "#171513"
  b-ivory: "#efe9dc"
  b-muted: "#aaa294"
  b-line: "#2c2925"
  b-felt-red: "#c8323a"
  b-brass: "#c9a227"
  b-arc-miss: "#3a3631"
  # C · Aeropuerto amarillo
  c-black: "#111111"
  c-surface: "#1b1b1b"
  c-white: "#f5f5f0"
  c-muted: "#b4b4ad"
  c-line: "#2f2f2f"
  c-signal-yellow: "#ffcc00"
  c-arc-partial: "#8a8a84"
  # D · Cuaderno Deep Work
  d-paper: "#ffffff"
  d-graphite: "#2a2a2a"
  d-muted: "#5f6368"
  d-line: "#cddcec"
  d-grid: "#dce8f5"
  d-marker: "#e3f04a"
  d-marker-ink: "#1d1d1d"
  d-pen-red: "#c62828"
  d-ok-green: "#1e7a34"
  d-tag-blue: "#2557a7"
  d-tag-red: "#b3261e"
  d-tag-violet: "#6b4fa0"
  # E · Mixtape
  e-card: "#fefefe"
  e-ink-blue: "#1f3a93"
  e-muted: "#56648a"
  e-line: "#d3e0ee"
  e-rule: "#e3ebf4"
  e-stripe-red: "#d7262e"
  e-pencil: "#4a4a50"
  e-arc-partial: "#8e9bbd"
typography:
  display:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  title:
    fontFamily: "var(--hf)"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "15px"
    fontWeight: 400
  meta:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "13px"
    fontWeight: 400
    fontFeature: "tnum"
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "13px"
    fontWeight: 700
  tag:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "11px"
    fontWeight: 700
  nav-label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "11px"
    fontWeight: 600
rounded:
  c: "2px"
  b-d: "4px"
  a-e: "6px"
  pill: "999px"
spacing:
  screen-x: "20px"
  content-x: "16px"
  list-x: "12px"
  header-top: "56px"
  target: "44px"
  row-dense: "44px"
  row-open: "48px"
  nav-height: "80px"
components:
  button-primary:
    backgroundColor: "var(--ac)"
    textColor: "var(--acf)"
    rounded: "var(--r)"
    height: "48px"
    padding: "0 20px"
  button-secondary:
    backgroundColor: "var(--sf)"
    textColor: "var(--fg)"
    rounded: "var(--r)"
    height: "44px"
    padding: "0 16px"
  block-row:
    height: "var(--rowh)"
    padding: "0 4px 0 12px"
  check:
    width: "44px"
    height: "44px"
    rounded: "var(--ckr)"
  nav-tab:
    textColor: "var(--mu)"
    typography: "{typography.nav-label}"
    height: "48px"
  nav-tab-active:
    textColor: "var(--navac)"
---

# Design System: Depth30

> **Exploration — pending choice.** Five candidate worlds (A Esencial, B Partitura, C Aeropuerto amarillo, D Cuaderno Deep Work, E Mixtape) are built on one shared skeleton across 12 views each. A is pinned by the user; none is chosen. The shared skeleton and state rules below are normative for any direction; the per-world values are candidates. Source: `.playwright-mcp/d30/project/NuevaA–E.dc.html`.

## Overview

**Creative North Star: "Read it, thumb it, done"**

One-handed, glance-first: the current block and the next decision must be readable and markable in seconds, between sets or on the move. Every world shares the same mobile skeleton (one-line header with progress, dense list of 44 px rows, check on the right, fixed five-tab bar) and expresses itself only through tokens and one signature move. Worlds swap CSS custom properties on a wrapper; markup is identical.

**Key Characteristics:**
- One skeleton, five token sets; a world is a `vars` object, not a layout.
- 44 px minimum touch target everywhere a thumb lands; checks are 44 × 44 hit areas around a 22–24 px box.
- Flat surfaces separated by 1 px lines; the only shadow is the floating rest timer.
- Tabular numerals for every time, weight, and rep.
- Past blocks collapse behind a single "N bloques hechos · Mostrar" row so the first viewport starts one block before now.

## Colors

Every world fills the same role names; values differ per world (frontmatter is normative).

### Token roles (shared)
- `--bg` screen, `--sf` surface (lists, cards), `--fg` primary text, `--mu` secondary text (≥ 4.5:1 on `--bg`), `--ln` hairlines and borders.
- `--ac` / `--acf` primary action fill and its text. `--ck` / `--ckf` checked-box fill and glyph (defaults to `--ac` / `--acf`; C overrides to off-white/black so yellow stays reserved; D overrides to graphite/white so checks pass 3:1 on paper).
- `--nowbg` current-block row tint (default `--ac` at 16 %; D uses marker yellow at 80 %).
- `--donec` text of done items (default `--mu`; E uses blue ink). `--pending` text of not-yet items (default `--fg`; E uses pencil grey). `--strike` line-through color for done.
- `--ok` / `--wa` / `--bad` Winter Arc cumplido / parcial / no; `--okText` readable form of ok; `--t1..--t3` tag (Deep / Gym / Pantallas) colors.
- `--nav` / `--navac` tab bar fill and active tab. `--paper` / `--papersz` list texture, `--screenpaper` full-screen texture, `--stripe` 10 px top band (transparent unless the world owns one).

### Candidate worlds
- **A · Esencial (pinned):** user picks Fondo, Texto, Acento freely (presets Grafito, Papel, Bosque, Ámbar, Rosa). Derived: `--sf = --bg`; `--mu` = fg→bg mix stepped until ≥ 4.5:1; `--ln` = 14 % fg into bg; `--acf` = black or white, whichever contrasts more with the accent; arc states are accent intensities (100 / 50 / 15 %). A live contrast readout (AA / solo grande / falla) sits in Ajustes.
- **B · Partitura:** piano lacquer, ivory text, felt red as action, playhead, strike and check; brass for records and partial days.
- **C · Aeropuerto amarillo:** black and off-white only; signal yellow is reserved for now/next and the primary action.
- **D · Cuaderno Deep Work:** white paper with an 11 px pale-blue grid, graphite text, fluorescent marker for now, red pen circling records.
- **E · Mixtape:** ruled white card (rule every 44 px), blue ballpoint ink for text and done, pencil grey for pending, red brand stripe on top and on the active tab.

### Named Rules
**The Three-Inputs Rule (A).** Esencial stores only bg, fg, accent; every other color is derived and contrast-checked, never hand-set.

**The Reserved Signal Rule.** In C, signal yellow marks now/next and the primary action only; checks use the neutral `--ck` (off-white).

## Typography

**Body Font:** system-ui stack in A, B, D, E; Hind in C.
**Display Font:** per world via `--hf` (A system-ui 600, B Bodoni Moda 600, C Hind 700, D Patrick Hand 400, E Kalam 700).
**Hand Font:** `--hand` (D Patrick Hand, E Kalam) for written content only: block names, tramos, track times. UI chrome stays in the body font.

### Hierarchy
- **Display** (`--hw`, `--hs`, 1.05): screen title only. Sizes: A 26, B 36, C 34, E 38, D 40 px.
- **Title** (`--hw`, 19 px, 1.2): section headings inside a screen.
- **Body / item** (`--itemfs`): block names. A, B 15; C 16; E 18 uppercase hand; D 20 hand.
- **Meta** (400, 13–14 px, tabular): times, subtitles, "Anterior" values.
- **Label** (700, 13 px, `--mu`): section labels, collapsed-history row.
- **Tag / nav** (700 / 600, 11 px): block tag, tab labels.
- **Monument** (C only, 700, 52–64 px, tabular): the band's current time and countdown.

### Named Rules
**The Hand-Only-For-Writing Rule.** Hand faces carry what the user "wrote"; controls, labels and numbers in tables stay in the body font.

## Layout

Phone frame 390 × 844. Header: 56 px top, 20 px sides, title + one-line progress subtitle, optional secondary action right-aligned. Lists inset 12 px; other content padded 16 px with 14–22 px vertical gaps. Fixed bottom nav 80 px (48 px tab targets, 22 px bottom safe area); scroll area pads 104 px so the last row clears it. Rows are `--rowh` (44 px in A, D, E; 48 px in B, C), grid `50px | 1fr | tag | 44px check`. Fitness views add a four-tab underline segmented control (Resumen, Rutina, Historial, Progreso). Active-workout view docks a rest timer 12 px from the edges, 92 px above the bottom.

### Named Rules
**The Start-at-Now Rule.** Hoy opens one block before now; earlier blocks fold into one 44 px "N hechos · Mostrar" row.

## Elevation & Depth

Flat. Depth is lines (`--bw` 1 px) and the `--nowbg` tint. The single shadow is the floating rest timer (`0 10px 28px rgba(0,0,0,0.28)`), which inverts to `--fg` fill on `--bg` text so it reads as a layer above the set table.

## Shapes

Corners per world via `--r` (C 2 px, B/D 4 px, A/E 6 px) and check corners via `--ckr` (A 4 px, C 2 px, D/E 3 px, B round). Pills (999 px) only for session badges. D draws a left bracket (2 px graphite, 4 px corner radius) spanning each tramo.

## Components

### Buttons
- **Primary:** `--ac` fill, `--acf` text, 700 15 px, 48 px min height (56 px for "Empezar"), 0 20 px padding.
- **Secondary:** `--sf` fill, 1 px `--ln` border, `--fg` 600 14 px, 44 px min height.

### Block row and check
- Time (13 px tabular, bold on the hour), name (ellipsis), tag (11 px, tag color), 44 × 44 check holding a 22 px box with 2 px border.
- **States:** pending = `--mu` border, empty; done = `--ck` fill, `--ckf` glyph, name in `--donec` with 2 px `--strike` line-through; now = row background `--nowbg`; "Libre" = `--mu` text.

### Navigation
Five tabs (Hoy, Historial, Winter Arc, Fitness, Más), 24 px line icon over 11 px label; inactive `--mu`, active `--navac`; 1 px top border `--ln`. Hidden on Entrar (login).

### Inputs
48 px min height, `--bg` fill, 1 px `--ln` border, `--r` radius, 16 px text. Set-table kg/reps fields are 44 px tall, centered, `--ckr` radius.

### Signature moves (one per world)
- **A:** palette panel in Ajustes: three swatches with hex and live contrast ratio badge.
- **B:** day staff above the list: one measure per hour, notes on their tag's line, filled = done, hollow = partial, red playhead at now; Winter Arc as 90 measures.
- **C:** fixed yellow signage band: black pictogram tile, current block in 30 px, time in 64 px, next block under a 3 px black rule; reused on Arc, Fitness, Rutina, Entreno.
- **D:** tramos on graph paper with hand-written names, left brackets, marker band on now, pencil strike on done; records circled in 2 px red pen.
- **E:** Cara A / Cara B switch (56 px, total duration each, active side gets a 2 px accent border) over a ruled tracklist with hand times right-aligned and "· suena" on the playing track.

## Do's and Don'ts

### Do:
- **Do** keep every tappable control at 44 px minimum; checks are a 44 × 44 target regardless of box size.
- **Do** express a world through the token roles above; markup stays shared.
- **Do** keep `--mu` at ≥ 4.5:1 against `--bg`; in A, derive it and show the ratio to the user.
- **Do** use tabular numerals for times, kilos, reps and durations.

### Don't:
- **Don't** add cards with shadows or decorative containers; surfaces are flat and separated by 1 px lines.
- **Don't** spend C's signal yellow on checks, tags or decoration.
- **Don't** set block names or UI chrome in a hand face outside D and E's written content.

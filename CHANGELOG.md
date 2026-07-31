# @responsivevoice/features

## 2.1.2

### Patch Changes

- Updated dependencies:
  - @responsivevoice/text@2.1.0

## 2.1.1

### Patch Changes

- Qualify the web player attribution links with `rel="nofollow"`.

## 2.1.0

### Minor Changes

- Add a "Powered by ResponsiveVoice" attribution line to the web player, toggled via `controls.brand.poweredBy` (the `brand` control now accepts `boolean | { icon, poweredBy }`).

### Patch Changes

- Balance web player pill edge spacing for any last control when others are turned off.
- Updated dependencies:
  - @responsivevoice/types@2.1.0

## 2.0.2

### Patch Changes

- Updated dependencies:
  - @responsivevoice/types@2.0.2

## 2.0.1

### Patch Changes

- Updated dependencies:
  - @responsivevoice/types@2.0.1

## 2.0.0

First public release of the rebuilt ResponsiveVoice — a complete, TypeScript-first rewrite of the original library, now split into focused, independently-versioned packages.

`@responsivevoice/features` is a collection of drop-in accessibility and engagement plugins for sites using ResponsiveVoice.

### Highlights

- Inline web player with playback controls and paragraph navigation
- Welcome, inactivity, end-of-page, and exit-intent spoken messages
- Speak-on-select and speak-links-on-hover
- Keyboard paragraph and tab navigation with speech

Documentation: https://docs.responsivevoice.org

import { afterEach, describe, expect, it } from 'vitest';
import {
  averageColorLuminance,
  classifyAttributionBackground,
  colorAlpha,
  parseColor,
  readEffectiveBackground,
  relativeLuminance,
  unreadableBackgroundTone,
} from '../../features/web-player/contrast';

const mounted: Element[] = [];

/** Append a styled `<div>` (optionally nested under `parent`) for computed-style reads. */
function box(style: string, parent: Element = document.body): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('style', style);
  parent.appendChild(el);
  mounted.push(el);
  return el;
}

afterEach(() => {
  for (const el of mounted.splice(0)) el.remove();
  document.body.removeAttribute('style');
});

describe('parseColor', () => {
  it('parses rgb(), rgba(), and space/slash notation to a triple', () => {
    expect(parseColor('rgb(156, 163, 175)')).toEqual([156, 163, 175]);
    expect(parseColor('rgba(0, 0, 0, 0.5)')).toEqual([0, 0, 0]);
    expect(parseColor('rgb(0 0 0 / 0.5)')).toEqual([0, 0, 0]);
  });

  it('parses #rgb and #rrggbb, trimming whitespace', () => {
    expect(parseColor('#9ca3af')).toEqual([156, 163, 175]);
    expect(parseColor('#fff')).toEqual([255, 255, 255]);
    expect(parseColor('  #000  ')).toEqual([0, 0, 0]);
  });

  it('returns null for named colors, malformed hex, and non-numeric or short channel lists', () => {
    expect(parseColor('transparent')).toBeNull();
    expect(parseColor('#12')).toBeNull();
    expect(parseColor('rgb(1, 2)')).toBeNull();
    expect(parseColor('rgb(a, b, c)')).toBeNull();
  });
});

describe('colorAlpha', () => {
  it('returns the alpha channel of rgba() including slash notation', () => {
    expect(colorAlpha('rgba(0, 0, 0, 0.5)')).toBe(0.5);
    expect(colorAlpha('rgb(0 0 0 / 0.25)')).toBe(0.25);
  });

  it('returns 1 for opaque rgb(), hex, and named colors', () => {
    expect(colorAlpha('rgb(0, 0, 0)')).toBe(1);
    expect(colorAlpha('#000')).toBe(1);
    expect(colorAlpha('transparent')).toBe(1);
  });
});

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance([0, 0, 0])).toBe(0);
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 5);
  });

  it('uses the linear segment for very low channels', () => {
    // 8/255 ≈ 0.0314 ≤ 0.03928 → linear branch (v / 12.92).
    expect(relativeLuminance([8, 8, 8])).toBeCloseTo(8 / 255 / 12.92, 6);
  });

  it('uses the gamma segment for mid channels', () => {
    expect(relativeLuminance([156, 163, 175])).toBeCloseTo(0.363, 2);
  });
});

describe('readEffectiveBackground', () => {
  it('returns the nearest opaque solid background', () => {
    expect(readEffectiveBackground(box('background: #9ca3af'))).toEqual([156, 163, 175]);
  });

  it('returns null when a gradient/image background intervenes first', () => {
    const grad = box('background: linear-gradient(120deg, #0f172a, #334155)');
    expect(readEffectiveBackground(box('background: transparent', grad))).toBeNull();
  });

  it('skips translucent backgrounds and keeps walking to an opaque ancestor', () => {
    const solid = box('background: #ffffff');
    const translucent = box('background: rgba(0, 0, 0, 0.5)', solid);
    expect(readEffectiveBackground(translucent)).toEqual([255, 255, 255]);
  });

  it('returns null for a null start and when nothing opaque is found', () => {
    expect(readEffectiveBackground(null)).toBeNull();
    expect(readEffectiveBackground(box('background: transparent'))).toBeNull();
  });
});

describe('classifyAttributionBackground', () => {
  it('bands solid backgrounds into dark / mid / light', () => {
    expect(classifyAttributionBackground(box('background: #0f172a'))).toBe('dark');
    expect(classifyAttributionBackground(box('background: #9ca3af'))).toBe('mid');
    expect(classifyAttributionBackground(box('background: #ffffff'))).toBe('light');
  });

  it('reports gradient/image and null starts as unreadable', () => {
    expect(
      classifyAttributionBackground(box('background: linear-gradient(120deg, #7c3aed, #f59e0b)'))
    ).toBe('unreadable');
    expect(classifyAttributionBackground(null)).toBe('unreadable');
  });

  it('honors custom band thresholds', () => {
    // #9ca3af (L ≈ 0.36) is 'mid' by default but 'dark' when darkMax is raised past it.
    expect(classifyAttributionBackground(box('background: #9ca3af'), 0.4, 0.9)).toBe('dark');
  });
});

describe('averageColorLuminance', () => {
  it('averages the color tokens in a gradient value', () => {
    expect(averageColorLuminance('linear-gradient(120deg, #000000, #ffffff)')).toBeCloseTo(0.5, 5);
    expect(averageColorLuminance('linear-gradient(120deg, #0f172a, #334155)')).toBeLessThan(0.35);
  });

  it('returns null when there are no color tokens or none parse', () => {
    expect(averageColorLuminance('none')).toBeNull();
    expect(averageColorLuminance('url("bg.png")')).toBeNull();
    // Token matches the loose regex but is not a valid 3/6-digit hex → filtered out.
    expect(averageColorLuminance('linear-gradient(#12345, #12345)')).toBeNull();
  });
});

describe('unreadableBackgroundTone', () => {
  it("returns 'dark' for a dark gradient and 'light' for a light one", () => {
    expect(
      unreadableBackgroundTone(box('background: linear-gradient(120deg, #0f172a, #334155)'))
    ).toBe('dark');
    expect(
      unreadableBackgroundTone(box('background: linear-gradient(120deg, #f8fafc, #e2e8f0)'))
    ).toBe('light');
  });

  it("returns 'light' for images with no parseable colors and when no gradient ancestor exists", () => {
    expect(unreadableBackgroundTone(box('background-image: url("bg.png")'))).toBe('light');
    expect(unreadableBackgroundTone(box('background: #9ca3af'))).toBe('light');
  });

  it('honors a custom darkness threshold', () => {
    // A threshold of 0 can never be undercut, so even a dark gradient reads as 'light'.
    expect(
      unreadableBackgroundTone(box('background: linear-gradient(120deg, #0f172a, #334155)'), 0)
    ).toBe('light');
  });
});

// Publication-grade SVG Bass Clef ("Clé de Fa" 𝄢) Staff Renderer for 4-String Bass
// Supports 6–7 note sight-reading measures with proportional accidental spacing,
// conservatory measure-accidental rules (♯, ♭, ♮), active-note halo, and read-note captions.

import {
  LETTERS_SOLFEGE,
  LETTERS_ANGLO,
  NATURAL_SEMITONES,
  mod,
  pitchClassToPos,
  formatAccidental
} from './theory.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) {
      el.setAttribute(k, String(v));
    }
  }
  return el;
}

/**
 * Converts a Bass Clef diatonic `step` (where 0 = bottom line Sol2/G2, 6 = 4th line Fa3/F3)
 * and `acc` (-1 = ♭, 0 = natural, +1 = ♯) into exact musical note + sounding bass MIDI.
 *
 * Electric bass sounds 1 octave lower than written (8vb):
 * - step -2 (1st ledger below) = open Mi / E1 (sounding MIDI 28)
 * - step  1 (1st space)        = open La / A1 (sounding MIDI 33)
 * - step  4 (3rd line, middle) = open Ré / D2 (sounding MIDI 38)
 * - step  6 (4th line, 𝄢 dots) = Fa / F2      (sounding MIDI 41)
 * - step  7 (4th space)        = open Sol/ G2 (sounding MIDI 43)
 * - step 10 (1st ledger above) = Do4 / Middle C written (sounding MIDI 48)
 */
export function bassStaffStepToNote(step, acc = 0) {
  const diatonicFromC1 = 4 + step; // step -2 is Mi1 (MIDI 28)
  const octaveOffset = Math.floor(diatonicFromC1 / 7);
  const letter = mod(diatonicFromC1, 7);
  const soundingMidi = 24 + octaveOffset * 12 + NATURAL_SEMITONES[letter] + acc;
  const pc = mod(soundingMidi, 12);
  const pos = pitchClassToPos(pc);

  return {
    step,
    letter,
    acc,
    pc,
    pos,
    midi: soundingMidi,
    solfege: `${LETTERS_SOLFEGE[letter]}${formatAccidental(acc)}`,
    letterName: `${LETTERS_ANGLO[letter]}${formatAccidental(acc)}`
  };
}

// Letter indices (0=Do/C .. 6=Si/B) in standard key-signature order:
const SHARP_LETTER_ORDER = [3, 0, 4, 1, 5, 2, 6]; // Fa Do Sol Ré La Mi Si
const FLAT_LETTER_ORDER = [6, 2, 5, 1, 4, 0, 3];  // Si Mi La Ré Sol Do Fa

// Standard Bass Clef Key Signature staff step positions:
const BASS_SHARP_STEPS = [6, 3, 7, 4, 1, 5];
const BASS_FLAT_STEPS = [2, 5, 1, 4, 0, 3];

export function keySigDefaultAccForLetter(letter, keySig = { count: 0, sign: '' }) {
  if (!keySig || !keySig.count) return 0;
  if (keySig.sign === '♯') {
    return SHARP_LETTER_ORDER.slice(0, keySig.count).includes(letter) ? 1 : 0;
  }
  if (keySig.sign === '♭') {
    return FLAT_LETTER_ORDER.slice(0, keySig.count).includes(letter) ? -1 : 0;
  }
  return 0;
}

/**
 * Computes measure-accurate inline accidentals (`'♯' | '♭' | '♮' | ''`) across a bar of notes,
 * respecting both the active key signature and prior inline accidentals on the same staff step.
 */
export function prepareStaffMeasureNotes(rawNotes, keySig = { count: 0, sign: '' }) {
  const activeStepAcc = new Map();
  return rawNotes.map((item, idx) => {
    const step = item.step;
    const acc = item.acc || 0;
    const letter = mod(4 + step, 7);
    const currentAcc = activeStepAcc.has(step)
      ? activeStepAcc.get(step)
      : keySigDefaultAccForLetter(letter, keySig);

    let accGlyph = '';
    if (acc !== currentAcc) {
      accGlyph = acc > 0 ? '♯' : acc < 0 ? '♭' : '♮';
      activeStepAcc.set(step, acc);
    }

    return {
      step,
      acc,
      accGlyph,
      showAccidental: accGlyph !== '',
      doneLabel: item.doneLabel || '',
      state: item.state || (idx === 0 ? 'active' : 'default')
    };
  });
}

function drawSharpGlyph(parent, x, y, scale = 1, className = 'st-acc') {
  const g = svgEl('g', {
    transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`,
    class: className
  });
  g.appendChild(svgEl('line', { x1: -2.3, y1: -8.5, x2: -2.3, y2: 9, 'stroke-width': 1.35 }));
  g.appendChild(svgEl('line', { x1: 2.3, y1: -9, x2: 2.3, y2: 8.5, 'stroke-width': 1.35 }));
  g.appendChild(svgEl('line', { x1: -5.2, y1: -2.2, x2: 5.2, y2: -4.2, 'stroke-width': 2.2 }));
  g.appendChild(svgEl('line', { x1: -5.2, y1: 4.2, x2: 5.2, y2: 2.2, 'stroke-width': 2.2 }));
  parent.appendChild(g);
}

function drawFlatGlyph(parent, x, y, scale = 1, className = 'st-acc') {
  const g = svgEl('g', {
    transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`,
    class: className
  });
  g.appendChild(
    svgEl('line', {
      x1: -3.2,
      y1: -11.5,
      x2: -3.2,
      y2: 4.5,
      'stroke-width': 1.45,
      'stroke-linecap': 'round'
    })
  );
  g.appendChild(
    svgEl('path', {
      d: 'M -3.2 -2.2 C 3.8 -5.2, 5.2 1.8, -3.2 4.6',
      fill: 'none',
      'stroke-width': 1.85,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );
  parent.appendChild(g);
}

function drawNaturalGlyph(parent, x, y, scale = 1, className = 'st-acc') {
  const g = svgEl('g', {
    transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`,
    class: className
  });
  g.appendChild(svgEl('line', { x1: -2.4, y1: -9, x2: -2.4, y2: 4.2, 'stroke-width': 1.35 }));
  g.appendChild(svgEl('line', { x1: 2.4, y1: -4.2, x2: 2.4, y2: 9, 'stroke-width': 1.35 }));
  g.appendChild(svgEl('line', { x1: -2.6, y1: -2.2, x2: 2.6, y2: -3.8, 'stroke-width': 2.05 }));
  g.appendChild(svgEl('line', { x1: -2.6, y1: 3.8, x2: 2.6, y2: 2.2, 'stroke-width': 2.05 }));
  parent.appendChild(g);
}

function drawBassClefGlyph(parent, xOrigin, yLine4) {
  const g = svgEl('g', { class: 'st-clef' });

  g.appendChild(
    svgEl('circle', {
      cx: xOrigin,
      cy: yLine4,
      r: 3.6,
      class: 'st-clef-fill'
    })
  );

  const d = [
    `M ${xOrigin - 2.7} ${yLine4}`,
    `C ${xOrigin - 3.4} ${yLine4 - 8.5}, ${xOrigin + 3.8} ${yLine4 - 11}, ${xOrigin + 10.2} ${yLine4 - 9.5}`,
    `C ${xOrigin + 18} ${yLine4 - 7.5}, ${xOrigin + 19} ${yLine4 + 4}, ${xOrigin + 12.6} ${yLine4 + 14.5}`,
    `C ${xOrigin + 7.8} ${yLine4 + 22.5}, ${xOrigin + 0.5} ${yLine4 + 27.5}, ${xOrigin - 5.8} ${yLine4 + 30.5}`
  ].join(' ');

  g.appendChild(
    svgEl('path', {
      d,
      class: 'st-clef-stroke'
    })
  );

  g.appendChild(
    svgEl('circle', {
      cx: xOrigin + 21.8,
      cy: yLine4 - 4.8,
      r: 2.0,
      class: 'st-clef-fill'
    })
  );
  g.appendChild(
    svgEl('circle', {
      cx: xOrigin + 21.8,
      cy: yLine4 + 4.8,
      r: 2.0,
      class: 'st-clef-fill'
    })
  );

  parent.appendChild(g);
}

/**
 * Renders an engraved Clé de Fa (Bass Clef) staff SVG inside `container`.
 *
 * Options:
 * - `notes`: Array of `{ step, acc, accGlyph, showAccidental, doneLabel, state: 'default' | 'active' | 'done' }`
 * - `keySig`: `{ count: 0..5, sign: '♯' | '♭' | '' }`
 * - `highlightFaLine`: boolean (subtly tints Line 4 Fa for landmark drills)
 */
export function renderBassStaff(
  container,
  {
    notes = [],
    keySig = { count: 0, sign: '' },
    highlightFaLine = false
  } = {}
) {
  container.textContent = '';

  const width = 356;
  const height = 112;
  const staffLeft = 14;
  const staffRight = 342;
  const yLine1 = 72; // step 0 (Sol2 / G2)
  const stepY = (st) => yLine1 - st * 5;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'staff-svg',
    role: 'img',
    'aria-label': 'Bass clef music staff (Clé de Fa)'
  });

  // Warm sheet-music card backdrop
  svg.appendChild(
    svgEl('rect', {
      x: 5,
      y: 4,
      width: width - 10,
      height: height - 8,
      rx: 10,
      class: 'st-paper'
    })
  );

  // 5 Staff Lines (steps 0, 2, 4, 6, 8)
  for (const st of [0, 2, 4, 6, 8]) {
    const y = stepY(st);
    const isFa = st === 6 && highlightFaLine;
    svg.appendChild(
      svgEl('line', {
        x1: staffLeft,
        y1: y,
        x2: staffRight,
        y2: y,
        class: isFa ? 'st-line st-line-fa' : 'st-line'
      })
    );
  }

  // Left & right barlines
  svg.appendChild(
    svgEl('line', {
      x1: staffLeft,
      y1: stepY(8),
      x2: staffLeft,
      y2: stepY(0),
      class: 'st-barline'
    })
  );
  svg.appendChild(
    svgEl('line', {
      x1: staffRight,
      y1: stepY(8),
      x2: staffRight,
      y2: stepY(0),
      class: 'st-barline'
    })
  );

  // Engraved Bass Clef (Clé de Fa) anchored on Line 4 (step 6)
  drawBassClefGlyph(svg, 29, stepY(6));

  // Key Signature after the clef
  let noteAreaStart = 64;
  if (keySig && keySig.count > 0) {
    const stepsArr = keySig.sign === '♯' ? BASS_SHARP_STEPS : BASS_FLAT_STEPS;
    const count = Math.min(keySig.count, stepsArr.length);
    for (let i = 0; i < count; i++) {
      const x = 62 + i * 10.2;
      const y = stepY(stepsArr[i]);
      if (keySig.sign === '♯') {
        drawSharpGlyph(svg, x, y, 0.84, 'st-acc st-keysig');
      } else {
        drawFlatGlyph(svg, x, y, 0.86, 'st-acc st-keysig');
      }
    }
    noteAreaStart = 61 + count * 10.2 + 13;
  }

  if (notes.length > 0) {
    const isDense = notes.length >= 5;
    const headRx = isDense ? 5.5 : 6.2;
    const headRy = isDense ? 3.95 : 4.35;
    const stemDx = isDense ? 5.0 : 5.6;
    const stemLen = isDense ? 27 : 30;
    const ledgerHalf = isDense ? 9.2 : 11.2;
    const accScale = isDense ? 0.82 : 0.92;
    const accOffset = isDense ? 12.6 : 15.0;

    // Resolve accidental glyph for each note & compute proportional horizontal positions
    const resolvedGlyphs = notes.map((n) => {
      if (n.accGlyph !== undefined) return n.accGlyph;
      if (n.showAccidental && n.acc !== 0) return n.acc > 0 ? '♯' : '♭';
      return '';
    });

    const usableEnd = staffRight - 11;
    const usableSpan = usableEnd - noteAreaStart;
    const leadWeights = resolvedGlyphs.map((g) => (g ? 0.36 : 0));
    const totalUnits = notes.length + leadWeights.reduce((a, b) => a + b, 0);

    let cursorUnits = 0;
    const xCoords = notes.map((_, idx) => {
      if (notes.length === 1) {
        return Math.max(noteAreaStart + 36, 192);
      }
      cursorUnits += leadWeights[idx] + 0.5;
      const x = noteAreaStart + (cursorUnits / totalUnits) * usableSpan;
      cursorUnits += 0.5;
      return x;
    });

    notes.forEach((n, idx) => {
      const x = xCoords[idx];
      const y = stepY(n.step);
      const state = n.state || 'default';
      const glyph = resolvedGlyphs[idx];

      // Active spotlight halo for multi-note sight-reading
      if (notes.length > 1 && state === 'active') {
        svg.appendChild(
          svgEl('ellipse', {
            cx: x.toFixed(1),
            cy: y.toFixed(1),
            rx: '10.2',
            ry: '7.6',
            class: 'st-active-halo'
          })
        );
      }

      // Ledger lines below staff (step <= -2)
      if (n.step <= -2) {
        for (let ls = -2; ls >= n.step; ls -= 2) {
          const ly = stepY(ls);
          svg.appendChild(
            svgEl('line', {
              x1: (x - ledgerHalf).toFixed(1),
              y1: ly,
              x2: (x + ledgerHalf).toFixed(1),
              y2: ly,
              class: 'st-ledger'
            })
          );
        }
      }

      // Ledger lines above staff (step >= 10, where 10 = Do4 / Middle C)
      if (n.step >= 10) {
        for (let ls = 10; ls <= n.step; ls += 2) {
          const ly = stepY(ls);
          svg.appendChild(
            svgEl('line', {
              x1: (x - ledgerHalf).toFixed(1),
              y1: ly,
              x2: (x + ledgerHalf).toFixed(1),
              y2: ly,
              class: 'st-ledger'
            })
          );
        }
      }

      // Inline accidental (♯, ♭, or ♮)
      if (glyph) {
        const accCls = `st-acc st-acc-${state}`;
        if (glyph === '♯') {
          drawSharpGlyph(svg, x - accOffset, y, accScale, accCls);
        } else if (glyph === '♭') {
          drawFlatGlyph(svg, x - (accOffset - 0.8), y, accScale + 0.02, accCls);
        } else if (glyph === '♮') {
          drawNaturalGlyph(svg, x - (accOffset - 1.2), y, accScale, accCls);
        }
      }

      const noteGroup = svgEl('g', { class: `st-note is-${state}` });

      // Stem: up on right if step < 4, down on left if step >= 4
      if (n.step < 4) {
        noteGroup.appendChild(
          svgEl('line', {
            x1: (x + stemDx).toFixed(1),
            y1: (y - 1).toFixed(1),
            x2: (x + stemDx).toFixed(1),
            y2: (y - stemLen).toFixed(1),
            class: 'st-stem'
          })
        );
      } else {
        noteGroup.appendChild(
          svgEl('line', {
            x1: (x - stemDx).toFixed(1),
            y1: (y + 1).toFixed(1),
            x2: (x - stemDx).toFixed(1),
            y2: (y + stemLen).toFixed(1),
            class: 'st-stem'
          })
        );
      }

      // Tilted engraved quarter-note head
      noteGroup.appendChild(
        svgEl('ellipse', {
          cx: '0',
          cy: '0',
          rx: String(headRx),
          ry: String(headRy),
          transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(-19)`,
          class: 'st-head'
        })
      );

      svg.appendChild(noteGroup);

      // Bottom-margin sight-reading feedback (zero spoiler on unread notes!)
      if (notes.length > 1) {
        if (state === 'done' && n.doneLabel) {
          const caption = svgEl('text', {
            x: x.toFixed(1),
            y: '101.5',
            'text-anchor': 'middle',
            class: 'st-note-caption'
          });
          caption.textContent = n.doneLabel;
          svg.appendChild(caption);
        } else if (state === 'active') {
          svg.appendChild(
            svgEl('polygon', {
              points: `${x.toFixed(1)},94.5 ${(x - 3.6).toFixed(1)},100.5 ${(x + 3.6).toFixed(1)},100.5`,
              class: 'st-active-caret'
            })
          );
        }
      }
    });
  }

  container.appendChild(svg);
}

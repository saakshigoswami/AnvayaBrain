import type { Patient } from '../types';
import { daysBetween, type Trial, type Translate } from './journey';
import type { VisitStory } from './story';

/**
 * The storyboard: every visit becomes one stop on the board, told in plain sentences.
 * Everything here compares values already in the record. Nothing is inferred, and nothing
 * says whether a medicine worked.
 */

export type Tone = 'severe' | 'moderate' | 'mild' | 'none';

export interface StoryFacility { name: string; uhid?: string; visits: number }

export interface StoryStop {
  visit: VisitStory;
  facilityIndex: number;
  title: string;
  chips: string[];
  lines: string[];
  tone: Tone;
}

export interface StoryBoard {
  stops: StoryStop[];
  facilities: StoryFacility[];
  scale?: string;
  takeaways: string[];
}

/** Colour band for a recorded severity label. Unknown labels stay neutral rather than being guessed. */
export function toneOf(severity?: string): Tone {
  if (!severity) return 'none';
  if (/severe/i.test(severity)) return 'severe';
  if (/moderate/i.test(severity)) return 'moderate';
  if (/mild|minimal|normal|none/i.test(severity)) return 'mild';
  return 'none';
}

/** Facility names often end in a full stop ("O.P.D."); drop it so a sentence does not end in "..". */
const bare = (s?: string) => (s ?? '').replace(/\.+$/, '');

function joinList(items: string[], and: string): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}

export function buildBoard(patient: Patient, visits: VisitStory[], t: Translate, fmt: (iso: string) => string): StoryBoard {
  const and = t('st.and');
  const list = (xs: string[]) => joinList(xs, and);
  const facilities: StoryFacility[] = [];
  const facIndex = (name?: string) => {
    if (!name) return -1;
    let i = facilities.findIndex(f => f.name === name);
    if (i < 0) { facilities.push({ name, uhid: undefined, visits: 0 }); i = facilities.length - 1; }
    return i;
  };
  visits.forEach(v => {
    const i = facIndex(v.facility);
    if (i >= 0) { facilities[i].visits++; if (!facilities[i].uhid && v.uhid) facilities[i].uhid = v.uhid; }
  });

  // The scale with the most readings is the one the story follows.
  const counts = new Map<string, number>();
  visits.forEach(v => { if (v.scale) counts.set(v.scale.name, (counts.get(v.scale.name) ?? 0) + 1); });
  let scale: string | undefined;
  let best = 0;
  counts.forEach((c, k) => { if (c > best) { best = c; scale = k; } });

  const scored = visits.map((v, i) => ({ i, s: v.scale && v.scale.name === scale ? v.scale.score : undefined }));
  let biggest = { i: -1, d: 0 };
  for (let k = 1; k < scored.length; k++) {
    const a = scored[k - 1].s;
    const b = scored[k].s;
    if (a !== undefined && b !== undefined && Math.abs(b - a) > Math.abs(biggest.d)) biggest = { i: k, d: b - a };
  }
  const values = scored.map(x => x.s).filter((x): x is number => x !== undefined);
  const hi = values.length ? Math.max(...values) : undefined;
  const hiIdx = hi === undefined ? -1 : scored.findIndex(x => x.s === hi);

  const seen = new Set<number>();
  const stops: StoryStop[] = visits.map((v, i) => {
    const prev = visits[i - 1];
    const f = facIndex(v.facility);
    const pf = prev ? facIndex(prev.facility) : -1;
    const lines: string[] = [];
    const chips: string[] = [];
    let title = '';
    const started = v.medicines.filter(m => m.isNew);
    const name = bare(v.facility);

    if (i === 0) {
      title = t('st.t.first');
      if (v.diagnosis) lines.push(t('st.l.diagnosis', { diagnosis: v.diagnosis }));
      if (v.facility) lines.push(v.uhid ? t('st.l.firstSeen', { facility: name, uhid: v.uhid }) : t('st.l.seenAt', { facility: name }));
      if (v.medicines.length) lines.push(t('st.l.prescribed', { list: list(v.medicines.map(m => `${m.molecule} ${m.dose}`)) }));
    } else if (f >= 0 && pf >= 0 && f !== pf) {
      const back = seen.has(f);
      title = t(back ? 'st.t.back' : 'st.t.new', { facility: name });
      chips.push(t(back ? 'st.c.back' : 'st.c.new'));
      if (back) lines.push(t('st.l.back', { to: name, from: bare(prev!.facility) }));
      else lines.push(v.uhid ? t('st.l.moved', { from: bare(prev!.facility), to: name, uhid: v.uhid }) : t('st.l.movedNoUhid', { from: bare(prev!.facility), to: name }));
    }

    if (i > 0 && started.length) {
      chips.push(t('st.c.started'));
      if (started.length === 1 && v.notRepeated.length === 1) {
        lines.push(t('st.l.swap', { from: v.notRepeated[0], to: `${started[0].molecule} ${started[0].dose}` }));
        title ||= t('st.t.swap', { from: v.notRepeated[0], to: started[0].molecule });
      } else {
        lines.push(t('st.l.started', { list: list(started.map(m => `${m.molecule} ${m.dose}`)) }));
        if (v.notRepeated.length) lines.push(t('st.l.notRepeated', { list: list(v.notRepeated) }));
        title ||= t('st.t.added', { name: started[0].molecule });
      }
    } else if (i > 0 && v.notRepeated.length) {
      chips.push(t('st.c.stopped'));
      lines.push(t('st.l.notRepeated', { list: list(v.notRepeated) }));
      title ||= t('st.t.stopped', { name: v.notRepeated[0] });
    }

    if (v.scale) {
      const s = v.scale;
      const sev = s.severity ? ` (${s.severity})` : '';
      lines.push(s.previous !== undefined
        ? t('st.l.scorePrev', { scale: s.name, score: s.score, previous: s.previous, severity: sev })
        : t('st.l.score', { scale: s.name, score: s.score, severity: sev }));
    }
    if (i === biggest.i && scale) {
      chips.push(t('st.c.biggest'));
      title ||= t(biggest.d < 0 ? 'st.t.falls' : 'st.t.rises', { scale, n: Math.abs(biggest.d) });
    }
    if (i === hiIdx && i > 0 && scale) {
      chips.push(t('st.c.highest', { scale }));
      title ||= t('st.t.highest', { scale });
    }
    if (v.weight && v.weight.previous !== undefined && Math.abs(v.weight.value - v.weight.previous) >= 1) {
      lines.push(t('st.l.weight', { a: v.weight.previous, b: v.weight.value }));
    }
    if (i === visits.length - 1 && i > 0) {
      chips.push(t('st.c.latest'));
      title ||= t('st.t.latest');
    }
    title ||= t('st.t.followup');
    if (f >= 0) seen.add(f);
    return { visit: v, facilityIndex: f, title, chips, lines, tone: toneOf(v.scale?.severity) };
  });

  // Takeaways: counts and comparisons only.
  const takeaways: string[] = [];
  if (visits.length) {
    const first = visits[0];
    const last = visits[visits.length - 1];
    const months = Math.max(Math.round(daysBetween(first.ms, last.ms) / 30.4), 0);
    const moves = visits.filter((v, i) => i > 0 && v.facility && visits[i - 1].facility && v.facility !== visits[i - 1].facility).length;
    takeaways.push(t(facilities.length > 1 ? 'st.k.span' : 'st.k.spanOne', { visits: visits.length, months, facilities: facilities.length, moves }));
    const numbered = facilities.filter(x => x.uhid);
    if (numbered.length > 1) takeaways.push(t('st.k.numbers', { list: numbered.map(x => x.uhid!).join(', ') }));
    const sc = visits.filter(v => v.scale && v.scale.name === scale);
    if (sc.length >= 2) {
      const a = sc[0].scale!;
      const b = sc[sc.length - 1].scale!;
      takeaways.push(t('st.k.scale', { scale: scale!, a: a.score, b: b.score, sa: a.severity ? ` (${a.severity})` : '', sb: b.severity ? ` (${b.severity})` : '' }));
    }
    if (biggest.i > 0) {
      const a = visits[biggest.i - 1];
      const b = visits[biggest.i];
      takeaways.push(t('st.k.biggest', { a: a.scale!.score, b: b.scale!.score, from: fmt(a.date), to: fmt(b.date) }));
    }
    visits.forEach((v, i) => {
      const s = v.medicines.filter(m => m.isNew);
      if (i > 0 && s.length === 1 && v.notRepeated.length === 1) takeaways.push(t('st.k.swap', { from: v.notRepeated[0], to: s[0].molecule, date: fmt(v.date) }));
    });
    const w = visits.filter(v => v.weight);
    if (w.length >= 2) takeaways.push(t('st.k.weight', { a: w[0].weight!.value, b: w[w.length - 1].weight!.value }));
  }

  return { stops, facilities, scale, takeaways };
}

export interface TrialEvidence {
  trial: Trial;
  scale?: string;
  first?: number;
  last?: number;
  readings: number;
}

const DAY = 86400000;

/**
 * The scores recorded while each medicine was prescribed. This is evidence placed side by side,
 * not a statement of response: other medicines usually overlap, and response is a clinical judgement.
 */
export function buildTrialEvidence(patient: Patient, trials: Trial[], scale?: string): TrialEvidence[] {
  const scores = [...(patient.scaleScores ?? [])]
    .filter(s => !scale || s.scale === scale)
    .map(s => ({ ...s, ms: new Date(s.date).getTime() }))
    .sort((a, b) => a.ms - b.ms);
  return trials.map(trial => {
    const series = scores.filter(s => s.ms >= trial.startMs - DAY && s.ms <= trial.endMs + DAY);
    return {
      trial,
      scale,
      readings: series.length,
      first: series.length >= 2 ? series[0].score : undefined,
      last: series.length >= 2 ? series[series.length - 1].score : undefined,
    };
  });
}

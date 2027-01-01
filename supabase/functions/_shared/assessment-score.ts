export type Persona = 'already_investing' | 'ready_to_start' | 'casual_interest' | 'not_ready';

export type Question = {
  id: string;
  type: 'single' | 'multi';
  options: { id: string; scores?: Record<string, number> }[];
  exclusive_option?: string;
};

const DIMS = [
  'spend_level',
  'commitment',
  'activity',
  'supplement_sophistication',
  'price_sensitivity',
  'retail_preference',
] as const;

type Dim = (typeof DIMS)[number];

function emptyDims(): Record<Dim, number> {
  return {
    spend_level: 0,
    commitment: 0,
    activity: 0,
    supplement_sophistication: 0,
    price_sensitivity: 0,
    retail_preference: 0,
  };
}

function addScores(raw: Record<Dim, number>, scores: Record<string, number> | undefined) {
  if (!scores) return;
  for (const k of DIMS) {
    const v = scores[k];
    if (typeof v === 'number') raw[k] += v;
  }
}

function normalize(raw: Record<Dim, number>, maxRaw: number): Record<Dim, number> {
  const out = { ...raw };
  for (const k of DIMS) {
    let n = (raw[k] / maxRaw) * 100;
    if (k === 'price_sensitivity' || k === 'retail_preference') {
      n = Math.max(0, n);
    } else {
      n = Math.max(0, Math.min(100, n));
    }
    out[k] = Math.round(n);
  }
  return out;
}

export function scoreAssessment(
  questions: Question[],
  answers: Record<string, string | string[] | { selected: string[]; other?: string }>,
  scoringJson: { supplement_cap_q3?: number; normalize_max_raw?: number },
): { persona: Persona; dimension_scores_json: Record<Dim, number> } {
  const raw = emptyDims();
  const capQ3 = scoringJson.supplement_cap_q3 ?? 40;
  const maxRaw = scoringJson.normalize_max_raw ?? 100;
  let q3Supp = 0;

  for (const q of questions) {
    const ans = answers[q.id];
    if (ans == null) continue;

    if (q.type === 'single' && typeof ans === 'string') {
      const opt = q.options.find((o) => o.id === ans);
      addScores(raw, opt?.scores);
    } else if (q.type === 'multi') {
      const selected = Array.isArray(ans)
        ? ans
        : typeof ans === 'object' && ans && 'selected' in ans
          ? (ans as { selected: string[] }).selected
          : [];
      if (q.exclusive_option && selected.includes(q.exclusive_option)) {
        continue;
      }
      for (const id of selected) {
        const opt = q.options.find((o) => o.id === id);
        if (q.id === 'q3') {
          const before = raw.supplement_sophistication;
          addScores(raw, opt?.scores);
          q3Supp += raw.supplement_sophistication - before;
        } else {
          addScores(raw, opt?.scores);
        }
      }
    }
  }

  if (q3Supp > capQ3) {
    raw.supplement_sophistication -= q3Supp - capQ3;
  }

  const dims = normalize(raw, maxRaw);
  const persona = pickPersona(dims);
  return { persona, dimension_scores_json: dims };
}

function pickPersona(d: Record<Dim, number>): Persona {
  if (d.commitment <= 25 || (d.price_sensitivity >= 70 && d.spend_level <= 30 && d.supplement_sophistication <= 20)) {
    return 'not_ready';
  }
  if (d.spend_level >= 65 && (d.activity >= 50 || d.supplement_sophistication >= 60) && d.commitment >= 40) {
    return 'already_investing';
  }
  if (d.commitment >= 60 && d.spend_level >= 35) {
    return 'ready_to_start';
  }
  return 'casual_interest';
}

export const PERSONA_LABELS: Record<Persona, string> = {
  already_investing: 'Already investing in your health',
  ready_to_start: 'Ready to get serious',
  casual_interest: 'Casual interest',
  not_ready: 'Not ready yet',
};

type QuestionDisplay = {
  id: string;
  type: string;
  prompt: string;
  options?: { id: string; label: string }[];
};

export function formatAnswersForDisplay(
  questions: QuestionDisplay[],
  answers: Record<string, unknown>,
): { question: string; answer: string }[] {
  const rows: { question: string; answer: string }[] = [];
  for (const q of questions) {
    const raw = answers[q.id];
    if (raw == null || raw === '') continue;
    let text = '';
    if (q.type === 'single' && typeof raw === 'string') {
      text = q.options?.find((o) => o.id === raw)?.label || raw;
    } else if (q.type === 'multi' && Array.isArray(raw)) {
      text = raw.map((id) => q.options?.find((o) => o.id === id)?.label || id).filter(Boolean).join(', ');
    } else {
      text = String(raw);
    }
    rows.push({ question: q.prompt, answer: text || '—' });
  }
  return rows;
}

export const PERSONA_INSIGHTS: Record<Persona, string> = {
  already_investing:
    "You're already putting real effort into your health. Your guide will reach out with ideas that match someone who values quality and consistency—not a one-size-fits-all pitch.",
  ready_to_start:
    "You're motivated and looking for structure. Your guide will help you build a clear starting plan that fits your life.",
  casual_interest:
    "A simple, value-minded approach can still make a difference. Your guide will focus on practical options that don't overwhelm your budget.",
  not_ready:
    "No pressure—you're in an explore phase. Your guide can share light education and check in when timing is better.",
};
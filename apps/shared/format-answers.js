/** Format assessment answers_json for display (browser-safe, no imports). */

export function formatAnswersForDisplay(questions, answers) {
  if (!questions || !answers) return [];
  const rows = [];
  for (const q of questions) {
    const raw = answers[q.id];
    if (raw == null || raw === '') continue;
    let text = '';
    if (q.type === 'single' && typeof raw === 'string') {
      const opt = q.options?.find((o) => o.id === raw);
      text = opt?.label || raw;
    } else if (q.type === 'multi') {
      const ids = Array.isArray(raw) ? raw : [];
      const labels = ids
        .map((id) => q.options?.find((o) => o.id === id)?.label || id)
        .filter(Boolean);
      text = labels.length ? labels.join(', ') : '—';
    } else {
      text = String(raw);
    }
    rows.push({ question: q.prompt, answer: text });
  }
  return rows;
}
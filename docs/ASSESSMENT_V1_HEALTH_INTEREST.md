# Health Interest Assessment — v1 (draft for approval)

**Status:** Awaiting McKinley approval before database seed / live prospect links.

**Goals:** Under ~2 minutes, mobile-first, four personas, includes current supplements question.

---

## Personas (output)

| Key | Label shown to prospect | IBO talk track (summary) |
|-----|-------------------------|---------------------------|
| `already_investing` | Already investing in your health | Membership / deep partnership; they spend time and money on wellness |
| `ready_to_start` | Ready to get serious | Guided start; structured program + core nutrition |
| `casual_interest` | Casual interest | Entry products, value, simple routine |
| `not_ready` | Not ready yet | Nurture only; education, no pressure |

---

## Scoring dimensions (internal, 0–100 each after normalization)

| Dimension | High signal means |
|-----------|-------------------|
| `spend_level` | Already spends on health (supplements, apps, coaching) |
| `commitment` | Motivated to change now |
| `activity` | Exercises 3+ times/week or active lifestyle |
| `supplement_sophistication` | Multiple products / intentional stack |
| `price_sensitivity` | **High score = more price-sensitive** (budget shopper) |
| `retail_preference` | Shops discount / mass retail for wellness (Walmart-style) |

**Persona rules (v1 thresholds — tunable):**

1. **`not_ready`:** `commitment` ≤ 25 OR (`price_sensitivity` ≥ 70 AND `spend_level` ≤ 30 AND `supplement_sophistication` ≤ 20)
2. **`already_investing`:** `spend_level` ≥ 65 AND (`activity` ≥ 50 OR `supplement_sophistication` ≥ 60) AND `commitment` ≥ 40
3. **`ready_to_start`:** `commitment` ≥ 60 AND `spend_level` ≥ 35 AND NOT matched above
4. **`casual_interest`:** default if none of the above

Evaluate in order: `not_ready` → `already_investing` → `ready_to_start` → `casual_interest`.

---

## Question flow (10 scored steps + contact gate)

### Welcome (not scored)

**Headline:** Your 2-minute wellness check  
**Sub:** A few quick questions so {IBO First L.} can personalize the conversation—not medical advice.  
**CTA:** Start

---

### Q1 — Primary goal (single choice, cards)

**Prompt:** What’s the main thing you want help with right now?

| Option | `commitment` | `spend_level` |
|--------|--------------|---------------|
| Feel better day to day | +15 | +5 |
| More energy | +20 | +5 |
| Weight / body composition | +25 | +10 |
| Sports / performance | +20 | +15 |
| “I should do something” but unsure | +5 | 0 |
| Just browsing | +0 | 0 |

---

### Q2 — How ready are you to invest? (single choice, slider-style cards)

**Prompt:** How ready are you to invest time or money in your health **in the next 90 days**?

| Option | `commitment` | `price_sensitivity` |
|--------|--------------|---------------------|
| Very ready—I want a clear plan | +35 | −10 |
| Somewhat ready—need guidance | +25 | 0 |
| Curious but cautious | +10 | +15 |
| Not planning to spend much | +5 | +35 |
| Not looking to change right now | +0 | +20 |

---

### Q3 — Current supplements (multi-select + other) **required**

**Prompt:** What vitamins, supplements, or similar are you **currently taking**? (Select all that apply)

| Option | `supplement_sophistication` | `spend_level` |
|--------|----------------------------|---------------|
| None | 0 (exclusive—clears others) | 0 |
| Multivitamin | +15 | +10 |
| Protein / sports nutrition | +20 | +15 |
| Omega / fish oil | +15 | +10 |
| Gut / probiotics | +20 | +15 |
| Energy / pre-workout | +15 | +10 |
| Weight management | +20 | +15 |
| “I take several things regularly” | +35 | +25 |
| Other (short text) | +15 | +10 |

Cap sophistication contribution from this question at 40 points before normalization.

---

### Q4 — Monthly spend on wellness (single choice)

**Prompt:** Roughly how much do you spend per month on supplements, protein, vitamins, or wellness apps?

| Option | `spend_level` | `price_sensitivity` |
|--------|---------------|---------------------|
| $0 | 0 | +10 |
| $1–$25 | +15 | +15 |
| $26–$75 | +35 | 0 |
| $76–$150 | +55 | −10 |
| $150+ | +75 | −15 |
| Prefer not to say | +20 | 0 |

---

### Q5 — Exercise frequency (single choice)

**Prompt:** How often do you exercise or train in a typical week?

| Option | `activity` |
|--------|------------|
| Rarely | +0 |
| 1–2 times | +20 |
| 3–4 times | +50 |
| 5+ times | +70 |
| I’m active all day (work / kids / job) | +40 |

---

### Q6 — Paid health tools (multi-select)

**Prompt:** Do you use any **paid** health or fitness tools?

| Option | `spend_level` | `activity` |
|--------|---------------|------------|
| None | 0 | 0 |
| Gym / studio membership | +20 | +25 |
| Fitness app or coaching | +25 | +15 |
| Meal kit / nutrition program | +25 | +10 |
| Wearable (Whoop, Apple Watch fitness, etc.) | +20 | +15 |
| Multiple of the above | +35 | +20 |

---

### Q7 — Shopping habits (single choice)

**Prompt:** Where do you usually shop for vitamins or supplements?

| Option | `retail_preference` | `price_sensitivity` |
|--------|---------------------|---------------------|
| Grocery / mass retail (Walmart, Costco, etc.) | +70 | +25 |
| Drug store / chain | +40 | +15 |
| Online (Amazon, etc.) | +30 | +10 |
| Specialty / health store | +10 | −10 |
| Mostly brands recommended by someone I trust | +5 | 0 |

---

### Q8 — Business interest (single choice)

**Prompt:** Have you ever thought about earning from wellness or sharing products you believe in?

| Option | `commitment` | `spend_level` |
|--------|--------------|---------------|
| Yes, seriously | +25 | +20 |
| Maybe someday | +15 | +10 |
| No—only personal use | 0 | 0 |
| Not sure what that means | +5 | 0 |

*(Supports membership-forward conversation for `already_investing` without asking “join Amway” on the form.)*

---

### Q9 — Support style (single choice)

**Prompt:** What kind of help sounds best?

| Option | Notes for persona tie-break |
|--------|----------------------------|
| A simple starter plan | nudge `casual_interest` |
| Someone to walk me step by step | nudge `ready_to_start` |
| Deep dive—I already know a lot | nudge `already_investing` |
| Just send me info for later | nudge `not_ready` |

Add +10 `commitment` for “step by step”, +10 `supplement_sophistication` for “deep dive”.

---

### Contact gate (required before results)

**Prompt:** Where should we send your summary and how can {IBO First L.} reach you?

- First name (required)
- Last name (optional)
- Phone **or** email (at least one required)
- Short line: “By continuing, you agree that {IBO First L.} may contact you about nutrition and wellness.”

---

## Prospect results copy (templates)

**Already investing:**  
“You’re already putting real effort into your health. {IBO First L.} will reach out with ideas that match someone who values quality and consistency—not a one-size-fits-all pitch.”

**Ready to start:**  
“You’re motivated and looking for structure. {IBO First L.} will help you build a clear starting plan that fits your life.”

**Casual interest:**  
“A simple, value-minded approach can still make a difference. {IBO First L.} will focus on practical options that don’t overwhelm your budget.”

**Not ready:**  
“No pressure—you’re in an explore phase. {IBO First L.} can share light education and check in when timing is better.”

**Summary download:** On-screen printable summary + persona label + 3–5 bullet insights from top answers (e.g. goals, supplements, spend band)—no product SKUs.

---

## IBO-only hints (not shown on public results)

- Persona badge + dimension bars (0–100)
- Highlight: supplements answer, spend band, business-interest answer
- Suggested opener line per persona (static v1)

---

## Approval

Reply **Questionnaire approved**, or send edits per question number. After approval, content is seeded as `health_interest` assessment version `1`.
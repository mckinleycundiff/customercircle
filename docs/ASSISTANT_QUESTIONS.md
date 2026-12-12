# IBO assistant — question catalog

Grounded answers use data already in CustomerCircle (`customers`, `activities`, `reminders`, purchase `amount` / `pv`, `customer_type`, Amway membership). No Amway order/renewal APIs. Missing fields are named; nothing is invented.

## Design tiers

| Tier | How | When |
|------|-----|------|
| **A — Local patterns** | Regex + `runQuery(spec)` | Default; fast, no quota |
| **B — Catalog synonyms** | Map utterances → `QuerySpec` | Same engine, wider phrasing |
| **C — Grok classifier** | Edge function returns `QuerySpec` only | Odd phrasing; still grounded execution |

Unmatched assistant questions are logged to `feedback` as `[assistant-unanswered]` for product iteration.

---

## ~20 core questions

| # | Example phrasing | Query kind | Status |
|---|------------------|------------|--------|
| 1 | Who have I reached out to this past week? | `reached_in_range` | Shipped |
| 2 | What customers have I talked with this month? | `reached_in_range` | Shipped (synonym fix) |
| 3 | When was the last time I contacted Jane? | `last_contact` | Shipped |
| 4 | What did I last talk to Sarah about? | `last_activity_detail` | Shipped |
| 5 | How many calls did I log this month? | `activity_count` | Shipped |
| 6 | Who needs attention? | command `attention` (Reminders + Going quiet, deduped) | Shipped (not assistant) |
| 7 | Who haven't I contacted in 30 days? | `not_contacted_in` | Shipped |
| 8 | How many customers do I have? | `customer_count` | Shipped |
| 9 | What reminders are due today? | `reminders_due` | Shipped |
| 10 | When is my reminder for Mike? | `reminder_for` | Shipped |
| 11 | Who did I sample this month? | `reached_in_range` + Sample types | Shipped |
| 12 | Who purchased something this month? | `reached_in_range` + Purchase | Shipped |
| 13 | How did I meet Tom? | `customer_info` (how_met) | Shipped |
| 14 | What's Jane's preferred way to contact? | `customer_info` (preferred) | Shipped |
| 15 | Who have I never contacted? | `never_contacted` | Shipped |
| 16 | How many people did I reach out to this week? | `reach_count` | Shipped |
| 17 | List everyone I emailed last month | `reached_in_range` + Email filter | Partial (month + type in text) |
| 18 | Who should I follow up with today? | `reminders_due` + `staleCustomers` | See Follow up tab |
| 19 | What products should I suggest for Jane? | command `suggest` | Placeholder |
| 20 | Summarize my week | `week_summary` | v2 (aggregate + optional Grok tone) |

## beta 2.1 circle facts

Answered locally from loaded data, before the command parser. Odd phrasing can be classified by `smooth-function` with `mode: "classify-question"` (a query kind only). The answer is still `runQuery`. Writes still wait for Confirm.

| # | Example | Kind |
|---|---------|------|
| 1 | When did I last contact Sarah? | `last_contact` (outreach, not a purchase) |
| 2 | Who have I talked to this week? | `reached_in_range` |
| 3 | Who haven't I contacted in 30 days? | `not_contacted_in` |
| 4 | What reminders are due today? | `reminders_due` |
| 5 | What's coming up this week? | `coming_up` |
| 6 | How did I meet Sarah? | `customer_info` `how_met` |
| 7 | How does Wes prefer to be contacted? | `customer_info` `preferred` |
| 8 | Is Carter a prospect or a customer? | `customer_type` |
| 9 | Who are my Amway members? | `amway_members` |
| 10 | When is Mike's membership anniversary? | `membership_anniversary` |
| 11 | What did Mike buy, and what was the PV? | `purchases_for` |
| 12 | Which orders did I log this month? | `orders_in_range` |
| 13 | Who became a customer this month? | `became_customers` |
| 14 | Which prospects have I not followed up with? | `prospects_no_followup` |
| 15 | What did I log for Sarah last time? | `last_activity_detail` |

"Became a customer" is people added in the window already marked Customer. A first logged purchase in that window for someone added earlier is reported separately, because there is no became-a-customer date.

### v2 (needs more data or logic)

- Customers with upcoming birthdays (needs field)
- Downline order / renewal status (Amway APIs, not in app)
- Compare this month vs last month outreach
- "Who referred whom" (needs referral graph)

---

## Outreach vs all activity

Default **outreach**: Call, Text, Email, Meeting, Follow-up.  
Phrases **"any activity"**, **"purchased"**, **"sampled"** narrow or widen types in `activityTypesForQuery()`.

---

## Making it feel intelligent

1. **Answer first** — lead with names and dates, not "try these examples."
2. **Tappable names** — reuse `whoLink` everywhere.
3. **Honest limits** — "I don't track Amway orders yet; I can see logged Purchase activities."
4. **Learn from gaps** — `logUnansweredAssistant()` writes to `feedback` for triage.
5. **Phase C** — Grok maps unknown wording to existing `QuerySpec` kinds only (no free-form facts).

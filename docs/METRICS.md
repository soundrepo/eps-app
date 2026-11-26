# Learner metrics — definitions

Every number on the dashboard and progress screens is computed from the learner's own recorded
activity. Nothing is estimated, typed in or shown for a learner with no history (they see empty
states instead). Days are Kathmandu calendar days (Asia/Kathmandu, UTC+05:45); midnight in Nepal
is 18:15 UTC.

Results made while offline (review ratings and game results waiting in the browser's outbox) are
counted when they reach the app, on that day, and only once each.

| Metric | Definition | Source |
|---|---|---|
| Study minutes | Active time per day: games and lessons as measured; exams = time used inside the section limits; reviews = each card's answer time, capped at 60 s per card | `study_sessions` (one `review` session per day accumulates review time; exams add one `exam` session on submit) |
| Active day / streak | A day with at least one lesson, review, game or submitted test. The streak counts consecutive days ending today, or yesterday if today has no activity yet | `study_sessions.local_date`; `domain/progress/streak.ts` |
| Longest streak | Longest run of consecutive active days ever | `domain/progress/motivation.ts` |
| Reviews done | Spaced-repetition ratings (games are logged separately and not counted here) | `review_logs` (source `srs`) |
| Mock score | Correct answers × points per question (2.5 marks); unanswered = 0, no negative marking. A practice score only — never a pass prediction | `test_attempts` |
| Accuracy (section / question type) | Correct ÷ questions in submitted attempts | `attempt_items` |
| Words mastered | Korean→Nepali vocabulary cards in review with FSRS stability ≥ 21 days (each word counted once) | `review_cards` |
| XP | review 2 (cap 100/day), game 10 (cap 30), full mock 50 (cap 100), other test/practice 15 (cap 45), lesson finished 25 (cap 100). Recomputed from history, so it cannot be earned twice | `domain/progress/motivation.ts` (`XP_RULES`) |
| Level | Level n starts at 50·n·(n−1) XP: 0, 100, 300, 600, 1000 … | `levelFor` |
| Badges | first review; first full mock; 7-day streak; 25 and 100 words mastered; 500 reviews; a later full mock ≥ 10 marks above the first. Stored once earned (`profile_achievements`), so they are not lost if a word later slips | `earnedBadges`, `services/motivation.ts` |
| Recommendations | Up to three, in order: reviews due; a question type with ≥ 5 answers and < 60 % correct; open mistakes; first full mock (if the bank has questions); the daily minutes goal (continue the lesson in progress if any) | `recommend` |

Changing a rule: edit the constants in `src/domain/progress/motivation.ts` (XP, badges,
recommendations) or `src/config/revision.ts` (daily new cards), update this file and the in-app
definitions (`ne.progress.def*`), and adjust `tests/unit/motivation.test.ts`.

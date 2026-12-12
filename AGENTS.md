# EventVerse working conventions

Read [the plan](PLAN.md), [API contract](docs/api-contract.md) and [data model](docs/data-model.md) before changing behavior. This directory is the intended root of a fresh assessment repository. The Incubyte brief and the user's instructions govern the work. Confirm any conflict before changing scope.

## Review gates

Planning is the current stage. Wait for explicit approval before starting the first Red. Approval covers one stage at a time. Stop after **each Red, each Green and each Refactor**, including when a stage is short. The next step requires the user's review and approval. A question or silence does not grant approval.

1. **Red** — Choose one observable behavior. State the expectation, write the smallest meaningful test and run it against the current system. Show the command, exit status and actual failure. Fix broken test setup first. A missing dependency, broken import, dead database or unrelated failure does not establish Red. If the test passes, investigate before changing production code. Stop.
2. **Green** — After approval, implement just enough to meet the tested behavior. Run the same test and relevant regression tests. Report actual outcomes, outstanding failures and changed files. Leave unrelated cleanup for review. Stop.
3. **Refactor** — After approval, improve clarity, duplication or boundaries without changing behavior. Rerun the relevant suite and project checks. If no improvement is justified, say so and record the rerun. Never manufacture a change or empty commit. Stop before another Red.

At each handoff explain why the test matters, what was observed, and what the next approval would allow. Preserve any existing user edits. Keep setup changes distinguishable from behavior. Record genuine stage evidence in the history as work proceeds. Never invent commands, passing tests, coverage, screenshots, dates or commits.

## Engineering boundaries

- Use strict TypeScript. Keep React, Vite, HTML5, CSS3, Tailwind CSS and shadcn/ui in the SPA. Use one Express API backed by PostgreSQL through Prisma. Keep features in modules with explicit public interfaces.
- Controllers translate validated HTTP input and output. Services own use cases, authorization rules and transaction scope. Repositories alone issue database queries, using the supplied transaction client for every step of a write. Keep framework objects out of service logic. Use clear names, small interfaces and comments that explain important decisions.
- Validate route parameters, queries and bodies with Zod. Reject unknown write fields. Derive identity from verified JWTs and privileges from the trusted account. Public registration always creates a regular user. Hash passwords with bcrypt. Never expose hashes, credentials, tokens in logs, SQL errors or stack traces.
- Protect event reads and every booking route. Enforce admin actions and booking ownership on the server. Use the documented error envelope. Keep the HTTP contract and Swagger documentation aligned.
- Store money as exact decimals and times as instants. Serialize inventory writes on the event row, recheck time after locking and use conditional updates. Commit the inventory and booking change together. Only a successful owner transition from confirmed to cancelled may return tickets, once. Keep the booking price immutable.
- Exercise persistence and concurrency against isolated real PostgreSQL with migrations. Use Vitest, Supertest, React Testing Library and Playwright at their appropriate boundaries. Test keyboard use, focus, responsive layouts, accessible status messages and failure states. Never point tests or seeds at production.

## Git and AI transparency

Start a new Git repository for this kata with a genuine first commit after receipt. Do not reuse earlier assessments, copy another submission, backdate changes, or rewrite history to simulate TDD. Make small, descriptive commits as stages happen. Preserve the failing test before its fix and keep actual refactors separate. Do not publish, submit or share externally without authorization.

For **every AI-assisted commit**, including planning, setup, tests, debugging, documentation and CI, describe the assistance accurately. End the message with **two completely empty lines** followed by the co-author trailer. The assessment's template is `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>`. Use the actual tool name. For this session use the following trailer.

```text
Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>
```

Use a prepared message with `git commit --cleanup=verbatim -F <message-file>` to preserve spacing. Inspect the stored message with `git log -1 --format=%B`. Review staged files and diffs before committing. Never stage secrets, real environment files, signing material, database dumps or raw authentication traces. Use placeholder configuration and disposable test credentials.

Keep **every** assessment session, starting with planning, in root `prompts/`. Preserve native exports exactly as saved or record authorized public share links. If export or storage is unavailable, paste the complete conversation verbatim in a file naming the tool. Include follow-ups and failed attempts. Never summarize, edit, convert or reconstruct missing messages. Only credentials, personal information and local file paths may be redacted. Check for those before staging. Flag any gap before submission.

Maintain a detailed `My AI Usage` section in `README.md` with tools, actual examples and the candidate's own reflection on impact. Do not invent a personal reflection. Be ready to discuss decisions, corrections and verification in the interview. Before delivery verify the actual test report, real screenshots, setup instructions, session history, commit trailers and chosen submission format against the checklist.

# Share agent conventions

## Project Structure

- Follow the existing architecture. Put reusable UI in `components/`, feature logic in `features/`, shared integrations in `lib/`, providers in `providers/`, and shared client state in `stores/`.
- Create folders when they contain implementation files.

## Atomic Design

- Atoms are basic UI elements. Molecules combine elements. Organisms form larger sections. Templates define layouts.
- Reuse existing components and shadcn primitives before creating new ones.

## State Management

- Use TanStack Query for server state, TanStack Form for form state, Zod for validation, Zustand for shared client state, and React useState for local state.
- Avoid duplicating state across libraries. Create stores only when needed and avoid mutable server module state.

## Next.js

- Prefer Server Components. Add `"use client"` only where required.
- Keep server-only code out of client bundles and follow App Router conventions.

## Styling

- Share is dark mode only. Keep the default theme dark on every page and component. Do not add light mode, system theme switching, or a theme toggle unless the user explicitly changes this rule.

- Use Tailwind CSS and design tokens. Maintain consistent typography and spacing.
- Support responsive layouts and accessibility. Use a spacing scale of 0.25, 0.5, 0.75, 1, 1.5, 2 and 3 rem.

## Supabase

- Use shared client factories. Keep credentials secure and never expose service role keys.
- Apply Row Level Security when introducing tables. Keep database operations in feature services.

## Development Workflow

- Inspect existing code and follow its conventions before making changes.
- Keep changes within scope and avoid unrelated edits.
- Run relevant validation commands and report the results.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Formatting

- Use Prettier for project-owned source and configuration files. Run `npm run format` after editing and `npm run format:check` before finishing.
- Keep installed vendor skills in `.agents/` unchanged.

# Share

## Project Overview

Share will let users share text and links across devices, view recent items, copy or open them, and delete them. Supabase Realtime will synchronize changes. This repository currently contains the project foundation.

## Tech Stack

- Next.js App Router, React and strict TypeScript for the application.
- Node.js and npm for the runtime and package management. ESLint checks code quality.
- Tailwind CSS, shadcn/ui and Lucide React for styling, UI primitives and icons.
- TanStack Form and Zod for form state and validation.
- TanStack Query and its development tools for server state.
- Zustand for shared client state when needed.
- Supabase JavaScript and SSR clients for future backend integration.

## Installation

Use Node.js 20.9 or newer. Run `npm install` and `npm run dev`, then open http://localhost:3000.

## Commands

- `npm install` installs dependencies.
- `npm run dev` starts the development server.
- `npm run lint` runs ESLint.
- `npm run typecheck` checks TypeScript without emitting files.
- `npm run format` formats project files with Prettier.
- `npm run format:check` verifies project formatting.
- `npm run build` creates a production build.
- `npm run start` serves the production build.

## Folder Structure

```text
src/
  app/                 App Router layout, page and global styles
  lib/                 Shared utilities and environment validation
    supabase/          Browser and server client factories
  providers/           Application and query providers
```

Planned folders are created when they have implementation files. `components/ui/` holds shadcn primitives. `components/atoms/`, `molecules/`, `organisms/` and `templates/` hold reusable UI at increasing levels of composition. `features/auth/` and `features/inbox/` contain feature-specific components, hooks, schemas, services and types. Shared hooks, types, configuration, styles and client stores can live in `hooks/`, `types/`, `config/`, `styles/` and `stores/` when needed.

## Architecture

Atomic Design guides reusable UI composition. Atoms are basic elements, molecules combine them, organisms form larger sections, and templates define layouts. Reuse shadcn primitives without adding wrappers unless they serve a practical purpose. Feature folders own business logic and Supabase operations. Shared UI stays independent of features.

Server Components are the default. Use Client Components for hooks, browser APIs and interactive providers. The query provider creates a fresh server client and retains one browser client. Use feature-scoped, serializable query keys such as `['inbox', userId]`. Keep fetchers and mutations in feature services, invalidate affected keys after mutations, and update or invalidate matching query caches when Realtime is introduced.

Use TanStack Form for form state. Define reusable Zod schemas in the feature folder, validate fields on change or blur and validate the complete value on submit. Use schema inference for form values and clear, actionable field error messages.

Use Zustand only for shared client state. Keep server data in Query, form state in Form and local state in React useState. Create stores only when needed and use a provider or per-request creation for SSR. Add persistence only when explicitly required.

## Environment Variables

Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key when integration begins. The app starts and builds without these values. Client factories validate them when called. Keep secret and service role keys on the server and out of Git.

## Future Development

Add design system components, login and signup UI, inbox UI, Supabase authentication, database integration with Row Level Security, and Realtime synchronization. Add a Next.js Proxy for auth token refresh when authentication is implemented.

## Phase 1 authentication

Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` to `https://uyycwkrxkspkshmomezg.supabase.co` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to that project's publishable key. Restart the server after changing environment variables. Never use a secret or service role key.

Enable email and password authentication in Supabase. If email confirmation is enabled, set the Site URL and allow `http://localhost:3000/auth/callback` in the redirect URL settings. Add the production callback URL when deploying. The signup email must follow the Supabase confirmation flow so the PKCE code reaches the callback.

Inbox items use local browser storage scoped to the authenticated user. They do not sync across devices. Database storage and Realtime are future work.

## Chrome side panel

The `extension/` workspace contains the WXT Chrome side panel. See [extension/README.md](extension/README.md) for installation, build and Chrome Web Store publishing instructions.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
adb reverse tcp:3000 tcp:3000
npm start              # Start Expo dev server (scan QR with Expo Go)
npm run android        # Start on Android emulator
npm run ios            # Start on iOS simulator
npm run web            # Start in browser
npm run lint           # Run ESLint via expo lint
```

There are no automated tests configured yet.

## Architecture

### Tech Stack
- **Expo 54** (React 19, React Native 0.81.5) — New Architecture + React Compiler both enabled
- **expo-router v6** — file-based routing with typed routes (`experiments.typedRoutes: true`)
- **Zustand v5** — client state management with `persist` middleware (AsyncStorage)
- **@tanstack/react-query v5** — server state, data fetching
- **axios** — HTTP client with auth interceptors
- **@tanstack/react-form v1** — form state; Zod schemas passed directly to `validators.onChange` (no adapter wrapper needed)
- **zod** — schema validation

### Path Alias
`@/*` maps to the project root. Use `@/src/...`, `@/app/...` etc. in all imports.

### Routing Structure

```
app/
  index.tsx              # Entry: redirects to /(auth)/login or /(app)/(tabs) based on token
  _layout.tsx            # Root layout — wraps entire app in QueryClientProvider
  (auth)/
    _layout.tsx          # Stack with headerShown: false
    login.tsx            # TanStack Form + Zod login form
    register.tsx
  (app)/
    _layout.tsx          # Route guard: reads Zustand token, redirects to login if absent
    (tabs)/
      _layout.tsx        # Tab navigator
      index.tsx
```

Route protection is done in `app/(app)/_layout.tsx` via `<Redirect>` — it reads `useAuthStore` and bounces unauthenticated users to `/(auth)/login`.

### Source Layout (`src/`)

```
src/
  api/
    client.ts            # Axios instance; attaches sessionId via X-Session-Id request interceptor; auto-logout on 401
  stores/
    auth.store.ts        # useAuthStore: { user, sessionId, setAuth, logout } persisted to AsyncStorage
    index.ts
  schemas/
    auth.schema.ts       # loginSchema, registerSchema (zod)
    index.ts
  hooks/
    queries/             # useQuery wrappers (e.g. use-auth-queries.ts)
    mutations/           # useMutation wrappers (e.g. use-auth-mutations.ts)
```

### Key Patterns

**Axios ↔ Zustand circular dependency** — `client.ts` uses `require()` inside interceptor callbacks instead of top-level import to avoid circular references.

**Zod + TanStack Form v1** — pass schema directly, no adapter:
```tsx
const form = useForm({
  defaultValues: { email: '', password: '' },
  validators: { onChange: loginSchema },   // loginSchema is a z.object(...)
  onSubmit: ({ value }) => mutate(value),
});
```

**React Query query keys** — use factory pattern:
```ts
export const authKeys = {
  all: ['auth'] as const,
  profile: () => [...authKeys.all, 'profile'] as const,
};
```

**QueryClient** is created with `useState` (not module-level) in the root layout to avoid sharing state across server renders.

### Environment Variables

Declare in `.env.local`. Only variables prefixed `EXPO_PUBLIC_` are exposed to the client bundle:
```
EXPO_PUBLIC_API_URL=http://localhost:3000
```

# mobile app (`app`)

- **stack**: react native, expo, heroui native and uniwind on ios and android, heroui on the web, tanstack query, tanstack form.
- **ux first**: the app is where every layer reaches the user. each tap answers at once, each wait shows what is happening, each screen leaves the user sure of what happened and what comes next, and updates apply when the user leaves the app, on any screen that shows no result or sheet, bringing back what they typed and picked.
- **architecture**: smart components (screens) vs dumb components (ui only). complex logic in one place is preferred - easier to reason about the whole thing.
- **styling**: classes backed by the tokens of `src/global.css`. no manual dark mode logic.
- **data**: tanstack query is the single source of truth - including ui state (e.g., `["settings", "sensitive"]`). **no `useEffect` for data fetching**. side effects like navigation setup, cleanup, and third-party sdk init are acceptable.

## component design

- **composition over configuration**: build complex uis by composing smaller, single-purpose components. avoid monolithic components with dozens of props.
- **colocate logic by flow**: when a screen represents a single user journey or state machine, keep all its logic in one place - even if the screen is complex. this applies to onchain operations (send, borrow, repay), settings screens, or any cohesive flow. benefits: easier to reason about the whole picture, avoids prop drilling, simpler debugging, fewer re-renders. split only when combining distinct flows that could exist independently.
- **dumb components are still encouraged**: colocating logic doesn't mean abandoning composition. extract reusable ui (buttons, inputs, cards) as dumb components. the rule is about _logic_, not _markup_.
- **smart vs. dumb components**:
  - **smart components (screens)**: handle data fetching, state management, and business logic. connected to hooks (`useQuery`).
  - **dumb components (ui)**: receive data and callbacks via props. no knowledge of application state.
- **props**:
  - keep prop interfaces minimal.
  - do not pass entire objects if only a few fields are needed. pass only what's required.
- **inline prop types**: always define component props inline with destructuring. never extract to separate type definitions.
  - ✅ `function Card({ title, isActive }: { title: string; isActive: boolean })`
  - ❌ `type CardProps = { title: string; isActive: boolean }; function Card({ title, isActive }: CardProps)`

## file structure

- **colocation**: place related files together. for a component, this means `component.tsx` and any related hooks or types are in the same directory.
- **feature-based directories**: group files by feature, not by type.
  - ✅ `src/components/send-funds/contact-sheet.tsx`
  - ❌ `src/components/sheets/contact-sheet.tsx`

## state management (tanstack query)

- **single source of truth**: use for all server state and ui state that needs to persist across components.
- **query keys**: must be an array. start with a string identifying the domain, followed by dynamic parameters.
  - ✅ `["activity"]`
  - ✅ `["settings", "sensitive"]`
  - ❌ `'user-details'` (not an array)
- **mutations**: prefer handling `onSuccess` and `onError` to invalidate relevant queries and provide user feedback.

## transactions

- **owner calls**: every call the owner's wallet sends itself goes through `sendOwnerCalls` (`src/utils/account-client.ts`). it tries `wallet_sendCalls` and, only with `experimental_fallback`, falls back to one transaction per call, each after the previous one succeeded. it never signs or sends a new transaction after a failed send (a lost response can hide a broadcast): when the wallet's node doesn't answer, it rebroadcasts the same signed bytes through the app's node, and it returns the hash when that node accepts them or either node knows it. it appends only the `dataSuffix` a call brings: a `dataSuffix` capability is dropped on fallback.

## styling (uniwind)

- **one theme**: `src/global.css` holds every color, font and text size for ios, android and the web, in light, dark and base. style through `className` and never hardcode a color.
  - ✅ `className="bg-surface text-muted"`
  - ❌ `style={{ color: "#ff0000" }}`
- **platform pairs**: a shared component over heroui has two files with the same props, `Button.tsx` with `heroui-native` and `Button.web.tsx` with `@heroui/react`. screens import `./Button` and never import heroui directly.
- **merge classes**: a component that takes `className` merges it last with `cn`, so the caller wins.
- **accent colors**: props that take a color, such as `color` on icons, read it with `useThemeColor` or a class, never a literal.
- **motion**: animate `transform` and `opacity` only, with reanimated or the pressable `active:` classes, and honor reduced motion.
- **no justified links**: never use `text-justify` on text with pressable spans. android's hit test ignores justification, so taps miss the link.
- **variants over conditions**: use prefixes for platforms and states (`web:pb-4 android:pb-3`, `active:opacity-70`).

## navigation (expo router)

- **file-based routing**: all routes are defined by the file structure in `src/app`. adhere strictly.
- **typed routes**: expo-router's `typedRoutes` is enabled. string literals like `router.push("/send-funds")` ARE type-checked at compile time - this is not a code smell. do not construct routes via concatenation or template literals.
- **going home**: route to `/(main)/(tabs)`, or `/(auth)` when signed out, never to `/`: outside the `(main)` group (e.g. `+not-found`) it resolves to the auth index, and `Stack.Protected` silently drops navigation to a guarded screen.
- **ending a flow**: the screen that ends a flow closes in one tap, with an x and no back arrow.
- **layouts**: use `_layout.tsx` files to define shared ui and logic for a route segment.
- **route groups**: `src/app` holds routes and layouts only. a screen lives in the group it belongs to: `(tabs)`, `(account)`, `(assets)` or `(payments)`. groups never show in the url, so moving a screen between them keeps every deep link. a multi-step flow gets its own folder with a stack layout. an address that is no longer a screen stays in `(redirects)`.
- **route files**: public expo router routes use `kebab-case`.

## prohibited patterns

- **`useEffect` for data fetching**: forbidden. all data fetching must use tanstack query. useEffect is acceptable only for setup, cleanup, and third-party sdk initialization.
- **icon packages**: never add one. icons are generated into `src/generated/icons` by the `generate:icons` target (part of `prepare`) from the `generated/icons/<name>` imports in `src`. to add one, import it from its own file, never the index, so metro skips unused icons, and run `pnpm run prepare`.
- **manual theme/color logic**: do not write components that manually switch between light/dark mode colors.

## expo fingerprint

- **leave it unchanged**: a fingerprint change forces a new native build and a `minor` release, so make one only when asked.
- **prove it**: after `pnpm install --frozen-lockfile`, run `APP_DOMAIN=localhost pnpm exec fingerprint fingerprint:generate --platform ios`, then `android`, before and after the change, and name changed sources with `fingerprint:diff`. `APP_DOMAIN` is hashed too, and `localhost` reproduces the hash of the e2e workflow on eas.
- **what counts**: `eas.json` is hashed whole. `package.json` and `patches/*` are not hashed as files (`fingerprint.config.cjs`), but the expo config still reads `package.json` (e.g. `description`) and autolinking reads `node_modules`, so patching a js-only package is safe, while patching a package with native code, or changing its peer resolution, renames its store directory and changes the hash.

## development workflow

- **start dev server**: `pnpm nx e2e:web mobile`
- **run on platform**: `pnpm nx android mobile`, `pnpm nx ios mobile`, `pnpm nx web mobile`

@../common/AGENTS.md

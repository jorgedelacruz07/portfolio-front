# Dependency removal proposal (needs Jorge's approval; nothing applied)

Wave B1 / PF-2. No `package.json` dependency or lockfile was changed. Evidence gathered on `office/wave-b-portfolio`
(ripgrep over `src components lib hooks scripts tests config styles *.ts *.html`, `dist` and `node_modules` excluded).

| Package                      | Evidence of non-use                                                                                                                                                                                                                    | Effect of removal                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `critters`                   | Only match is `package.json`. No import, no Vite plugin, no script.                                                                                                                                                                    | None at runtime.                                                                                                                             |
| `classnames`                 | Only match is `package.json`. All class merging uses `clsx` + `tailwind-merge` via `cn()` in `lib/utils.ts`.                                                                                                                           | None at runtime.                                                                                                                             |
| `@fontsource-variable/inter` | Only match is `package.json`. `src/main.tsx` imports `@fontsource/lato` only. `docs/STATUS.md` mentions Inter but no CSS or import loads it.                                                                                           | None at runtime.                                                                                                                             |
| `framer-motion` (13.x)       | The only runtime use is an empty `<MotionConfig reducedMotion="user">` in `src/main.tsx` (no `motion.*` component exists). `lib/utils.ts` uses `import type { Variants }` on two object literals. `vite.config.ts` has a manual chunk. | Drops `dist/assets/framer-motion-*.js` (7.71 kB, 2.97 kB gzip) from the build. Needs three small edits (see below), then the package can go. |

## Diff to apply once approved

```diff
--- package.json
-    "@fontsource-variable/inter": "^5.3.0",
-    "classnames": "^2.5.1",
-    "critters": "^0.0.23",
-    "framer-motion": "^13.1.1",
--- src/main.tsx
-import { MotionConfig } from "framer-motion";
-          <MotionConfig reducedMotion="user">
-          </MotionConfig>
--- lib/utils.ts
-import type { Variants } from "framer-motion";   (drop `satisfies Variants` on the two literals, or keep a local type)
--- vite.config.ts
-            if (id.includes("framer-motion")) { return "framer-motion"; }
```

Then `npm install` to refresh the lockfile, and run `npm run quick`. Reduced-motion behaviour is unaffected: no component
uses framer-motion animation, and CSS animations already respect `prefers-reduced-motion` in `styles/animations.css`
(UNKNOWN: not re-verified in a browser).

## Related dead code (not removed, no evidence of intent)

- `lib/analytics.ts` (`reportWebVitals`) and `components/PerformanceMonitor.tsx` have no importer in `src/`, `components/` or `hooks/`.
  Their `web_vitals` events are therefore not sent today. `PerformanceMonitor` was moved to the privacy-safe `trackEvent`
  anyway so mounting it later cannot leak URLs.

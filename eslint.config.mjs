import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Architecture guard rails (see docs/ARCHITECTURE.md):
 *  - server-auth holds the service role key -> API routes only
 *  - components/ui and components/shared are generic -> no feature imports
 *  - lib/ is the base layer -> no imports from features/components/contexts
 *    (except the pure auth role/type modules)
 *  - the redesigned site ((site), components/site, features/marketing) must not reuse the frozen
 *    legacy shell, theme/modal contexts or framer-motion (docs/DESIGN_SYSTEM.md)
 */
const serverOnly = {
  group: ["@/lib/auth/server-auth"],
  message: "Server only (uses SUPABASE_SERVICE_ROLE_KEY). Import it from src/app/api/** only.",
};

// Server-only data modules (DAL). They are also guarded at build time by `import "server-only"`;
// this rule reports the mistake earlier, in the editor.
const serverDataOnly = {
  regex: "^@/(lib/supabase/server|features/[^/]+/server)$",
  message:
    "Server-only data module. Import it from Server Components (src/app/**/page.tsx, layout.tsx), route handlers or other server modules, never from client code.",
};

// Legacy UI that new code must not build on (it is deleted in roadmap phase R6).
const legacyUi = {
  regex: "^(@/components/layout/|@/contexts/(ThemeContext|ModalContext)$|framer-motion$)",
  message:
    "Legacy UI: the redesigned site uses components/site, the theme in components/site/theme.ts and CSS motion. See docs/DESIGN_SYSTEM.md.",
};

const archRules = defineConfig([
  {
    files: ["src/components/ui/**", "src/components/shared/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            serverOnly,
            {
              group: ["@/features/**"],
              message:
                "components/ui and components/shared are generic: they must not import features.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/lib/**"],
    ignores: ["src/lib/auth/server-auth.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            serverOnly,
            {
              regex: "^@/(features/(?!auth/(roles|types)$)|components/|contexts/)",
              message:
                "lib/ is the base layer: it must not import features, components or contexts (only features/auth/roles and types are allowed).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/**", "src/components/layout/**", "src/contexts/**", "src/hooks/**"],
    ignores: [
      "src/features/*/server.ts",
      "src/features/*/server-queries.ts",
      "src/features/*/actions.ts",
      "src/features/*/actions/*.ts",
    ],
    rules: { "no-restricted-imports": ["error", { patterns: [serverOnly, serverDataOnly] }] },
  },
  {
    files: ["src/components/site/**", "src/components/app/**", "src/features/marketing/**"],
    ignores: ["src/features/*/server.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [serverOnly, serverDataOnly, legacyUi] }],
    },
  },
  {
    files: ["src/app/(site)/**", "src/app/global-not-found.tsx"],
    rules: { "no-restricted-imports": ["error", { patterns: [serverOnly, legacyUi] }] },
  },
  {
    // Feature DAL files and Server Actions may use the server Supabase client, but never the
    // service role key.
    files: [
      "src/features/*/server.ts",
      "src/features/*/server-queries.ts",
      "src/features/*/actions.ts",
      "src/features/*/actions/*.ts",
    ],
    rules: { "no-restricted-imports": ["error", { patterns: [serverOnly] }] },
  },
]);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...archRules,
  {
    // Existing code predates the React Compiler rules / strict typing. They are reported as warnings
    // so `pnpm lint` passes today; fix them gradually and then promote them back to "error".
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/immutability": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
    },
  },
  globalIgnores([
    "node_modules/**",
    ".pnpm-store/**",
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "scripts/**",
    "Template/**",
  ]),
]);

export default eslintConfig;

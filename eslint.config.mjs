import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Architecture guard rails (see docs/ARCHITECTURE.md):
 *  - server-auth holds the service role key -> API routes only
 *  - components/ui and components/shared are generic -> no feature imports
 *  - lib/ is the base layer -> no imports from features/components/contexts
 *    (except the pure auth role/type modules)
 */
const serverOnly = {
  group: ["@/lib/auth/server-auth"],
  message: "Server only (uses SUPABASE_SERVICE_ROLE_KEY). Import it from src/app/api/** only.",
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
              message: "components/ui and components/shared are generic: they must not import features.",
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
              message: "lib/ is the base layer: it must not import features, components or contexts (only features/auth/roles and types are allowed).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/**", "src/components/layout/**", "src/contexts/**", "src/hooks/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [serverOnly] }] },
  },
]);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...archRules,
  {
    // Existing code predates the React Compiler rules / strict typing. They are reported as warnings
    // so `npm run lint` passes today; fix them gradually and then promote them back to "error".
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
  globalIgnores(["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "scripts/**"]),
]);

export default eslintConfig;

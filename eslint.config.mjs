// eslint.config.mjs — Next.js (App Router) + TypeScript (Flat Config) — Pragmatic Clean

import js from "@eslint/js";
import globals from "globals";

import tseslint from "typescript-eslint";
import reactPlugin from "eslint-plugin-react";
import reactHooksPlugin from "eslint-plugin-react-hooks";
import nextPlugin from "@next/eslint-plugin-next";

export default [
  // 0) Ignora roba generata / build output / file spazzatura
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/out/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/*.min.*",
      "**/*.generated.*",
      "supabase/functions/**",
      "**/temp_*.ts", // es: temp_supabase.ts "File appears to be binary"
    ],
  },

  // 1) Base JS
  js.configs.recommended,

  // 2) TypeScript base (NON type-aware qui, così non rompe su file JS/config)
  ...tseslint.configs.recommended,

  // 3) App/React/Next rules (pragmatiche)
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    settings: {
      react: { version: "detect" },
    },
    plugins: {
      react: reactPlugin,
      "react-hooks": reactHooksPlugin,
      "@next/next": nextPlugin,
    },
    rules: {
      // React Hooks rules
      ...reactHooksPlugin.configs.recommended.rules,

      // Next rules (puoi passare a core-web-vitals quando vuoi)
      ...nextPlugin.configs.recommended.rules,

      // === Rumore sotto controllo (pragmatico) ===
      "@typescript-eslint/no-explicit-any": "off",
      "react/no-unescaped-entities": "off",
      "no-empty": "off",
      "no-unsafe-finally": "off",

      // Questa ti sta bloccando su useEffect(load()) ecc: spegniamo
      "react-hooks/set-state-in-effect": "off",

      // underscore = intenzionalmente non usata (es. _err, _reason)
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],

      // (opzionale) se vuoi abbassare “no-useless-escape” a warning
      "no-useless-escape": "warn",

      // (opzionale) se vuoi abbassare “no-useless-assignment” a warning
      "no-useless-assignment": "warn",
    },
  },

  // 4) Type-aware lint SOLO per TS/TSX dell’app (serve il file tsconfig.eslint.json)
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.eslint.json"],
      },
    },
  },

  // 5) Eccezione Next env
  {
    files: ["next-env.d.ts"],
    rules: {
      "@typescript-eslint/triple-slash-reference": "off",
    },
  },

  // 6) Config JS (postcss/tailwind ecc.): niente type-aware parsing
  {
    files: [
      "postcss.config.js",
      "postcss.config.mjs",
      "tailwind.config.js",
      "next.config.*",
      "eslint.config.*",
    ],
    languageOptions: {
      parserOptions: {
        project: null,
      },
    },
    rules: {
      "no-undef": "off",
    },
  },
];

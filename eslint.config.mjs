import { dirname } from "path";
import { fileURLToPath } from "url";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    settings: {
      next: {
        rootDir: __dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/prisma", "@/lib/prisma.*", "**/lib/prisma", "**/lib/prisma.*"],
              message:
                "App Router pages, API routes, and UI components must not import Prisma directly. Call a domain service instead.",
            },
            {
              group: [
                "@/modules/**/*.repository",
                "@/modules/**/*.repository.*",
                "../**/*.repository",
                "../**/*.repository.*",
                "./*.repository",
                "./*.repository.*",
              ],
              message:
                "App Router pages, API routes, and UI components must not import repository files (even types). Import DTOs from *.types.ts and logic from *.service.ts / *.actions.ts.",
            },
          ],
        },
      ],
    },
  },
  {
    ignores: [
      ".next/**",
      "out/**",
      "build/**",
      "node_modules/**",
      "next-env.d.ts",
      "docs/**",
      "markdown/**",
      "scripts/**",
    ],
  },
];

export default eslintConfig;

// eslint.config.mjs – Next.js 15 Compatible

import nextPlugin from "@next/eslint-plugin-next";
import js from "@eslint/js";
import ts from "typescript-eslint";

export default ts.config(
  js.configs.recommended,
  ...ts.configs.recommended,
  nextPlugin.configs["recommended"],
  {
    name: "custom-rules",
    rules: {
      // Puoi aggiungere regole personalizzate qui
    },
  }
);

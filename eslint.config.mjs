import eslint from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
    {ignores: ["dist/", "types/"]},
    {
        files: ["**/*.ts"],
        extends: [eslint.configs.recommended, tseslint.configs.recommended],
        plugins: {"@stylistic": stylistic},
        languageOptions: {globals: globals.browser},
        rules: {
            "@typescript-eslint/no-non-null-assertion": "off",
            "@typescript-eslint/no-shadow": "error",
            "@typescript-eslint/no-use-before-define": "error",
            "@typescript-eslint/no-explicit-any": "warn",
            "@typescript-eslint/no-unused-vars": "warn",
            "@stylistic/indent": ["warn", 4],
            "@stylistic/quotes": ["error", "double"],
            "curly": ["error", "all"],
            "eqeqeq": ["error", "always"],
        },
    },
);

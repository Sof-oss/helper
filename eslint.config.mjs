/* ESLint: npm run lint. Только явные ошибки (необъявленные имена, недостижимый код и т. п.), стиль - за Prettier */
import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "top100/**",
      "top100-data.js",
      "info-data.js",
      "tasks-data.js",
      "map-data.js",
      "map-scene.js",
      "changelog.js"
    ]
  },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...globals.browser } },
    rules: {
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-control-regex": "off",
      "no-redeclare": ["error", { builtinGlobals: false }]
    }
  },
  /* ES-модули: калькулятор, 3D главной, тесты */
  {
    files: ["app.js", "talents.js", "src/**/*.js", "**/*.mjs"],
    languageOptions: { sourceType: "module" }
  },
  /* обычные скрипты страниц делят имена через window: данные info-data.js, функции top100.js */
  {
    files: ["info.js"],
    languageOptions: {
      globals: {
        CHAR_LEVELS: "readonly",
        TALENT_LEVELS: "readonly",
        PDA_LEVELS: "readonly",
        PDA_GAIN: "readonly",
        LEVEL_UNLOCKS: "readonly",
        T21_LEVELS: "readonly"
      }
    }
  },
  {
    files: ["top100.js"],
    languageOptions: {
      globals: { TOP100_TABS: "readonly", esc: "readonly", escAttr: "readonly", norm: "readonly", fmt: "readonly" }
    }
  },
  {
    files: ["player-card.js"],
    languageOptions: {
      globals: {
        TOP100_TABS: "readonly",
        esc: "readonly",
        escAttr: "readonly",
        norm: "readonly",
        fmt: "readonly",
        top100Period: "readonly",
        currentTop100Tab: "readonly",
        ZoneAchievements: "readonly"
      }
    }
  },
  {
    files: ["achievements.js", "season-ny.js", "zone-map-core.js"],
    languageOptions: {
      globals: { module: "readonly" }
    }
  },
  {
    files: ["info-map.js"],
    languageOptions: {
      globals: {
        ZONE_MAP_DATA: "readonly",
        ZONE_MAP_SCENE: "readonly",
        ZoneMapCore: "readonly"
      }
    }
  },
  {
    files: ["achievements-page.js"],
    languageOptions: {
      globals: {
        ZoneAchievements: "readonly",
        esc: "readonly",
        escAttr: "readonly",
        norm: "readonly",
        fmt: "readonly"
      }
    }
  },
  /* service worker */
  {
    files: ["sw.js"],
    languageOptions: { globals: { ...globals.serviceworker } }
  },
  /* скрипты сборки и выгрузки - Node.js */
  {
    files: [
      "build*.js",
      "dev.js",
      "fetch-players.js",
      "yandex/**/*.js",
      "guide-md.js",
      "guide-video.js",
      "test/**",
      "tools/**/*.mjs"
    ],
    languageOptions: { globals: { ...globals.node } }
  }
];

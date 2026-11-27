import type { AppCategory, StylePreset } from "@/bindings";

/** Categories in the order the settings list them. */
export const APP_CATEGORIES: AppCategory[] = [
  "email",
  "work_chat",
  "personal_chat",
  "ai_chat",
  "code",
  "terminal",
  "document",
  "general",
];

export const STYLE_PRESETS: StylePreset[] = [
  "formal",
  "casual",
  "very_casual",
  "verbatim",
];

/** The preset a category starts with, matching the backend's defaults. */
export const DEFAULT_PRESETS: Record<AppCategory, StylePreset> = {
  email: "formal",
  document: "formal",
  work_chat: "casual",
  ai_chat: "casual",
  general: "casual",
  personal_chat: "very_casual",
  code: "verbatim",
  terminal: "verbatim",
};

/** Most characters the backend keeps in a category's instruction. */
export const MAX_INSTRUCTION_LENGTH = 1000;

export const categoryNameKey = (category: AppCategory) =>
  `settings.styles.categories.${category}.name`;

export const categoryDescriptionKey = (category: AppCategory) =>
  `settings.styles.categories.${category}.description`;

export const presetNameKey = (preset: StylePreset) =>
  `settings.styles.presets.${preset}.name`;

export const presetDescriptionKey = (preset: StylePreset) =>
  `settings.styles.presets.${preset}.description`;

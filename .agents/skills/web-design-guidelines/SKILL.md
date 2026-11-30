---
name: web-design-guidelines
description: Review UI code for Web Interface Guidelines compliance. Use when asked to "review my UI", "check accessibility", "audit design", "review UX", or "check my site against best practices".
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Web Interface Guidelines

Review files for compliance with Web Interface Guidelines.

## How It Works

1. Read the rules in `guidelines.md` (in this folder)
2. Read the specified files (or prompt user for files/pattern)
3. Check against all rules in `guidelines.md`
4. Output findings in the terse `file:line` format that `guidelines.md` specifies

## Guidelines Source

The rules are a **local, pinned copy** of Vercel's `command.md` from
https://github.com/vercel-labs/web-interface-guidelines at commit `434b7f9` (2026-10-05, MIT licence, see `LICENSE`).

Vercel's original skill downloads the rules from the repository's `main` branch every time it runs. That was
deliberately replaced by this local copy so the instructions an agent follows cannot change silently. Do **not** add a
download step back. To update the rules, review the upstream file, then replace `guidelines.md` and the commit id above.

## Project notes (Eklavya Bharat)

- Apply the accessibility, focus, forms, touch, content-handling and i18n rules everywhere. They matter most for the
  patient app (`components/patient/`), which is used on phones by patients of all ages.
- Ignore the **Content & Copy** rules about Title Case and `&`: this project uses sentence case, and every visible string
  lives in `locales/` and is translated.
- Ignore the **Hydration Safety** rules (this is a client-side Vite app, not server-rendered).
- Dates and numbers must use `Intl` with the project's Latin-digit locale (`useI18n().locale`).

## Usage

When a user provides a file or pattern argument:
1. Read `guidelines.md`
2. Read the specified files
3. Apply all rules from `guidelines.md`
4. Output findings using the format specified in `guidelines.md`

If no files specified, ask the user which files to review.

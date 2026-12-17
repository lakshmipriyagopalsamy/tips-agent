---
name: typescript-node
kind: language
description: TypeScript / Node.js conventions (starter pack — adapt to your team).
applies_when:
  languages: ["typescript", "javascript"]
  paths: ["**/*.ts", "**/*.tsx", "**/package.json"]
priority: normal
---

## Decisions this pack always raises
- **Async error handling**: every new `await` on I/O — where is the rejection handled? Recommend: let it propagate to the framework's error middleware unless the caller can do something useful.
- **Runtime validation of external input**: types are erased at runtime. Recommend: validate with the schema library already in the repo (zod, yup, io-ts, class-validator).

## Conventions
- No `any` in new code; use `unknown` and narrow.
- No floating promises; lint for them if not already.
- Prefer `Map`/`Set` over objects for dynamic keys.

## Review checklist
- [ ] No unhandled promise rejections or floating promises.
- [ ] External input validated at runtime, not only typed.

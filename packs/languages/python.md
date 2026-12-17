---
name: python
kind: language
description: Python conventions (starter pack — adapt to your team).
applies_when:
  languages: ["python"]
  paths: ["**/*.py", "**/pyproject.toml"]
priority: normal
---

## Decisions this pack always raises
- **Exception granularity**: catch specific exceptions only. Recommend: define a domain exception if callers need to distinguish this failure.
- **Sync vs async**: if the module is async, new I/O must be async too; never block the event loop.

## Conventions
- Type hints on all new public functions.
- No mutable default arguments. `dataclass`/`pydantic` for structured data, following what the repo already uses.
- No bare `except:` or `except Exception: pass`.

## Review checklist
- [ ] No bare/broad excepts that hide errors.
- [ ] New public functions are typed.

---
name: java-spring
kind: language
description: Java / Spring Boot conventions (starter pack — adapt to your team).
applies_when:
  languages: ["java", "kotlin"]
  paths: ["**/*.java", "**/*.kt", "**/pom.xml", "**/build.gradle*"]
priority: normal
---

## Decisions this pack always raises
- **Transaction boundaries**: where does `@Transactional` sit, and does it include remote calls? Recommend: no remote calls inside a DB transaction.
- **Exception mapping**: which exceptions become which HTTP status? Recommend: use the existing `@ControllerAdvice` rather than per-controller try/catch.

## Conventions
- Constructor injection only. DTOs at the API boundary; do not expose JPA entities.
- `Optional` for return values that can be absent, never for fields or parameters.

## Red flags for slicing
- Flyway/Liquibase migration and the entity change that needs it in the same PR.

## Review checklist
- [ ] No N+1 queries introduced (check lazy collections in loops).
- [ ] No remote calls inside transactions.

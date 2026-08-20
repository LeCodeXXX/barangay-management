# General Rules

- Write simple, readable, maintainable code.
- Follow existing project patterns before introducing new ones.
- Inspect relevant files before making changes.
- Reuse existing components, functions, services, utilities, types, and schemas when appropriate.
- Avoid duplicated logic.
- Avoid overengineering.
- Prefer clear code over clever code.
- Keep functions focused on one responsibility.
- Keep modules loosely coupled.

## File Size

- Complex source files should not exceed **600 lines**.
- Split large files by responsibility before they become difficult to maintain.
- Do not split files only to satisfy the line limit; every file should have a clear purpose.

## Changes

- Make the smallest maintainable change that solves the requirement.
- Do not refactor unrelated code during a feature change.
- Preserve existing behavior unless the requirement changes it.
- Do not rewrite entire files when a focused edit is enough.

## Dependencies

- Check whether the project already has a solution before installing a package.
- Add dependencies only when they provide meaningful value.
- Avoid large libraries for simple tasks.
- Do not introduce new frameworks, ORMs, databases, or major architectural patterns without a clear reason.

## Code Quality

- Use descriptive names.
- Avoid vague names such as `handleData`, `processThing`, or `doStuff`.
- Avoid unnecessary comments.
- Comments should explain why something exists, not repeat the code.
- Remove dead code and unused imports.
- Avoid magic values; use named constants when appropriate.

## Types and Validation

- Prefer strong typing.
- Avoid `any` unless absolutely necessary.
- Validate all external input.
- Never assume client-provided data is safe.

## Security

- Never expose secrets, tokens, credentials, or sensitive environment variables.
- Enforce authentication and authorization on the server.
- Never rely only on frontend permission checks.
- Return only the data the user is allowed to access.
- Validate file uploads and external input.
- Consider audit logging for sensitive actions.

## Performance

- Avoid unnecessary work, requests, queries, and rerenders.
- Keep network payloads small.
- Paginate large datasets.
- Load heavy features only when needed.
- Optimize for lower-end devices and slower connections where applicable.
- Add caching only when there is a real need.

## Errors

- Handle expected failures explicitly.
- Do not silently swallow errors.
- Do not expose internal stack traces to users.
- Use clear, consistent error messages.
- Log unexpected server-side failures.

## Testing

- Update or add tests when behavior changes.
- Prioritize tests for business rules, permissions, validation, and critical workflows.
- Test behavior rather than internal implementation details.

## Before Finishing a Task

Check that:

1. The implementation matches the requirement.
2. Existing patterns were followed.
3. No unnecessary dependency was added.
4. Security and permissions were considered.
5. Large files remain manageable.
6. Duplicate logic was avoided.
7. Relevant tests were updated when needed.
8. Check if there are existing syntax errors.
9. Create a md file after implementation to a dedicated folder inside the specific root folder, for example the changes happend in the backend root folder, must be in the backend root folder with dedicated folder. Name should be {YYYY-MM-DD}_{hh_mm_ss}.md

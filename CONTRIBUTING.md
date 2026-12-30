# Contributing

Thank you for helping. Small, focused pull requests are the easiest to review.

1. Fork the repository, create a branch and follow the setup in the [README](README.md#run-it-locally).
2. Make the change with a test.
3. Run the checks below and open the pull request.

```bash
cd backend && ruff check . && pytest
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
cd frontend && npm run e2e      # browser tests, after the build; needs the backend dependencies
```

## Rules that keep the project honest

- **Never state more than was calculated.** Explanations read their numbers from the measurement. They do not compute or invent any.
- **Fitted curves are approximations.** Do not describe them as the outline of the object.
- **Automatic outlines are proposals** until a person has reviewed them.
- **Square pixels are not square centimetres.** Real units need a reference of known length.
- **Test against geometry.** New methods need a shape whose area is known from a formula, not from the code.
- **Photos are private.** Do not store them or write anything about their content to logs.

## Texts

Interface texts are in `frontend/src/lib/i18n.tsx`, explanations and warnings in `backend/app/explanations/`. Both exist in English and Spanish, and a change needs both.

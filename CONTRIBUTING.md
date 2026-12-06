# Contributing to Permitswap App

Thank you for your interest in contributing! This guide will help you get started.

## Repository Layout

This app depends on `@permitswap/sdk`, which is linked from a sibling folder. Your workspace should look like:

```
permitswap/
├── permitswap-sdk/
└── permitswap-app/
```

## Getting Started

1. Fork and clone both repositories:
```bash
git clone https://github.com/<your-username>/permitswap-sdk.git
git clone https://github.com/<your-username>/permitswap-app.git
```

2. Build the SDK first:
```bash
cd permitswap-sdk
pnpm install
pnpm build
```

3. Install and run the app:
```bash
cd ../permitswap-app
pnpm install
pnpm dev
```

## Project Structure

- `src/views/` - Page-level components
- `src/components/` - Reusable UI components
- `src/lib/` - Utility functions and business logic
- `test/` - Unit tests

## Development Scripts

- `pnpm dev` - Start development server
- `pnpm build` - Build for production
- `pnpm typecheck` - Check TypeScript types
- `pnpm test` - Run unit tests
- `pnpm format:check` - Check code formatting

## Before Submitting a Pull Request

1. Run all checks:
```bash
pnpm typecheck && pnpm test && pnpm format:check
```

2. For visible changes, test at both desktop and phone width

3. Include a screenshot in your PR description for UI changes

4. Write a clear commit message following conventional commits

## Pull Request Guidelines

- Link the issue with `Closes #<issue number>`
- Describe what changed and why
- Include screenshots for visual changes
- Ensure all checks pass

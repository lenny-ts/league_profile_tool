# Contributing to League Profile Tool

First off, thank you for considering contributing to League Profile Tool! It's people like you that make this tool better.

## How Can I Help?

### Reporting Bugs
- Use the [Bug Report Template](https://github.com/lenny-ts/league_profile_tool/issues/new?template=bug_report.yml).
- Include as much detail as possible (logs from the "Logs" tab are very helpful!).

### Suggesting Enhancements
- Check the issues list to see if the idea has already been suggested.
- Use the [Feature Request Template](https://github.com/lenny-ts/league_profile_tool/issues/new?template=feature_request.yml).

### Pull Requests
1. Fork the repo and create your branch from `main`.
2. If you've added code that should be tested, add tests.
3. Ensure the UI still follows the Hextech design patterns.
4. Make sure your code lints.
5. Issue that pull request!

## Development Setup

1. **Prerequisites**: a supported Node.js LTS release, at least 22.22.2, Rust (latest stable).
2. **Setup**:
   ```bash
   npm ci
   ```
3. **Run Dev Mode**:
   ```bash
   npm run tauri dev
   ```
4. **Test**:
   ```bash
   npm test
   ```
5. **Build**:
   ```bash
   npm run tauri build
   ```

## Style Guide

- **Backend**: Rust (standard `cargo fmt`).
- **Frontend**: React + Vanilla CSS.
- **Commit Messages**: Use [Conventional Commits](https://www.conventionalcommits.org/) (e.g., `feat: add new button`, `fix: resolve crash`).

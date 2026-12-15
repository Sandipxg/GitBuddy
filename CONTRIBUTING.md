# 🤝 Contributing to GitHub Profile Analyzer

Thank you for considering contributing to the GitHub Profile Analyzer & Comparer! We want to make contributing to this project as easy and transparent as possible.

---

## 1. Local Development Setup

To start developing locally:

1. **Fork the Repository** on GitHub.
2. **Clone your fork** to your local machine:
   ```bash
   git clone https://github.com/YOUR_USERNAME/Github_analyzer.git
   cd Github_analyzer
   ```
3. **Install dependencies**:
   ```bash
   npm install
   ```
4. **Start the local dev server**:
   ```bash
   npm run dev
   ```
5. **Open your browser** and navigate to `http://localhost:5173`.

---

## 2. Coding Conventions

To keep the codebase clean and maintainable, we enforce the following conventions:

* **TypeScript**: New files are written in TypeScript (`.ts` / `.tsx`) with `strict` mode on.
* **Semicolons & quotes**: Use semicolons and double quotes (`"`), matching the existing code.
* **Indentation**: Use **2 spaces** for indentation. No tabs.
* **Tests**: Pure logic (anything in `src/lib` / `src/utils`) ships with a Vitest test next to it (`*.test.ts`).
* **Component Exports**: Use named exports or default components in functional form:
  ```javascript
  export default function MyComponent() {
    return <div>Content</div>
  }
  ```
* **CSS Properties**: Style components using Vanilla CSS and reference global variables (e.g. `var(--accent-blue)`) to ensure Light/Dark mode compatibility. Do not hardcode colors in stylesheets.

---

## 3. Checks

Before pushing your changes, run the same checks CI runs (lint, typecheck, tests, production build):

```bash
npm run check
```

Individual steps are available as `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.
Every pull request runs these checks in GitHub Actions and must be green before merging.

---

## 4. Pull Request Guidelines

1. **Create a Feature Branch** off `main` for your modifications:
   ```bash
   git checkout -b feature/your-feature-name
   ```
2. **Commit with Conventional Commits** rules:
   * `feat:` new feature
   * `fix:` bug fix
   * `refactor:` code restructuring without feature/fix
   * `docs:` documentation updates
   * `style:` layout or formatting updates
   Example: `feat(pdf): add custom download page header`
3. **Push to your fork** and open a Pull Request (PR) to the `main` branch of the upstream repository.
4. **Describe your changes**: Explain *why* you are making the change, what issues it resolves, and provide screenshots or animations of any visual changes.

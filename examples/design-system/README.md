# Example design system

Two controlled React components for demonstrating reuse and behavioural contracts. This is a private, experimental example, not a production component library.

From the UI Pact repository root, create a local package:

    npm pack ./examples/design-system

Install the resulting tarball into a React 19 application with a TSX-capable bundler (for example Vite). Import the public components and optional styles:

```tsx
import { Select, Toggle } from '@ui-pact/example-design-system';
import '@ui-pact/example-design-system/styles.css';
```

The [catalog](catalog.json) describes their intended usage and callback semantics. Select requires unique options containing the controlled value; Toggle requires a boolean controlled state. The fixture adapts callbacks into its JSON event log. The deliberately incompatible `RegressedSelect` export is only for regression demonstrations.

The source is shared by the provider fixture. Accessibility behavior is covered by targeted keyboard tests, not a comprehensive accessibility audit.

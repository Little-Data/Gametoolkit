// Runs on the client at startup (before React renders).
// Verifies that our theme/Layout wrapper — the thing that actually
// provides <Steps> via a nested MDXProvider — is still part of the chain.
//
// The wrapper sits at `@theme/Layout` when nothing swizzled Layout, but at
// `@theme-original/Layout` when the site's src/theme/Layout wraps it (the
// common swizzle pattern). Warn only when neither alias points at us,
// i.e. another plugin provided theme/Layout after this one.
import ActiveLayout from '@theme/Layout';
import OriginalLayout from '@theme-original/Layout';

const active = ActiveLayout && ActiveLayout.__stepsPlugin;
const chained = OriginalLayout && OriginalLayout.__stepsPlugin;

if (!active && !chained) {
  console.error(
    '[docusaurus-plugin-steps] <Steps> is not available in MDX: ' +
      'the theme/Layout wrapper is being shadowed by another plugin ' +
      'providing theme/Layout AFTER this one, or by a swizzled ' +
      'src/theme/Layout.js that does not spread the original ' +
      '(`@theme-original/Layout`).'
  );
}

// Runs on the client at startup (before React renders).
// Verifies that our theme/MDXContent wrapper — the thing that actually
// provides <FileTree> via a nested MDXProvider — is the active component.
import MDXContent from '@theme/MDXContent';

if (!MDXContent || !MDXContent.__fileTreePlugin) {
  console.error(
    '[docusaurus-plugin-file-tree] <FileTree> is not available in MDX: ' +
      'the theme/MDXContent wrapper is being shadowed by another plugin ' +
      'or by a swizzled src/theme/MDXContent.js. Make sure no other plugin ' +
      'provides theme/MDXContent AFTER this one, and that a swizzled ' +
      'MDXContent spreads the original (`@theme-original/MDXContent`).'
  );
}

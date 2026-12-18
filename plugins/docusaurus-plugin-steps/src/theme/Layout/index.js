// Contributes the <Steps> component to MDX through a nested MDXProvider.
//
// Why wrap `theme/Layout` instead of `theme/MDXComponents` or
// `theme/MDXContent`:
// - MDXComponents is the *global component map*: plugins providing it shadow
//   each other wholesale (last one wins, everyone else's components vanish).
// - MDXContent is what docusaurus-plugin-file-tree wraps: two wrappers of the
//   same component shadow each other the same way (@theme-init always points
//   at theme-classic's original, so the lower wrapper is unreachable).
// - Layout is a different theme component: wrapping it composes with any
//   other plugin's components. The MDXProvider value is merged by
//   @mdx-js/react (`{...outerContext, ...components}`), so <Steps> coexists
//   with every other registration in any load order.
//
// theme-classic's Layout is imported by deep path on purpose: `@theme-init/
// Layout` would resolve to theme-fallback's Layout (the first provider in
// the alias stack), not theme-classic's.
import React from 'react';
import {MDXProvider} from '@mdx-js/react';
import Layout from '@docusaurus/theme-classic/lib/theme/Layout/index.js';
import Steps from '../../components/Steps.js';

function StepsLayout(props) {
  return React.createElement(
    MDXProvider,
    {components: {Steps}},
    React.createElement(Layout, props)
  );
}

// Marker used by src/check-registration.js to verify this wrapper is active.
StepsLayout.__stepsPlugin = true;

export default StepsLayout;

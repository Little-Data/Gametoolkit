// Contributes the <FileTree> component to MDX through a nested MDXProvider.
//
// Why wrap `theme/MDXContent` instead of shadowing `theme/MDXComponents`:
// MDXComponents is the *global component map* that many plugins provide.
// Shadowing it makes plugins REPLACE
// each other's components — whichever loads last silently drops everyone
// else's. Nested MDXProviders, in contrast, MERGE with the outer context
// (@mdx-js/react: `{...contextComponents, ...components}`), so this wrapper
// composes with any other plugin's components in any load order.
import React from 'react';
import {MDXProvider} from '@mdx-js/react';
import MDXContent from '@theme-init/MDXContent';
import FileTree from '../../components/FileTree.js';

function FileTreeMDXContent(props) {
  return React.createElement(
    MDXProvider,
    {components: {FileTree}},
    React.createElement(MDXContent, props)
  );
}

// Marker used by src/check-registration.js to verify this wrapper is active.
FileTreeMDXContent.__fileTreePlugin = true;

export default FileTreeMDXContent;

'use strict';

const path = require('path');

/**
 * docusaurus-plugin-file-tree
 *
 * Registers the `<FileTree>` component into the global MDX scope by providing
 * a theme path (see src/theme/MDXComponents/index.js).
 */
module.exports = function fileTreePlugin() {
  return {
    name: 'docusaurus-plugin-file-tree',

    // Provides src/theme as a theme path. Webpack aliases created for it let
    // our `MDXComponents` shadow theme-classic's one, while `@theme-init`
    // still points at theme-classic's original implementation.
    getThemePath() {
      return path.join(__dirname, 'theme');
    },

    // Client-side sanity check: warns early (dev console) if the component
    // ended up being shadowed and never registered in MDXComponents.
    getClientModules() {
      return [path.join(__dirname, 'check-registration.js')];
    },
  };
};

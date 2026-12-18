'use strict';

const path = require('path');

/**
 * docusaurus-plugin-steps
 *
 * Registers the `<Steps>` component into the global MDX scope by providing
 * a theme path (see src/theme/MDXContent/index.js).
 */
module.exports = function stepsPlugin() {
  return {
    name: 'docusaurus-plugin-steps',

    // Provides src/theme as a theme path. Webpack aliases created for it let
    // our `MDXContent` wrapper register <Steps> through a nested MDXProvider
    // (never through MDXComponents, which plugins would shadow each other with).
    getThemePath() {
      return path.join(__dirname, 'theme');
    },

    // Client-side sanity check: warns early (dev console) if the wrapper
    // ended up being shadowed and <Steps> was never registered.
    getClientModules() {
      return [path.join(__dirname, 'check-registration.js')];
    },
  };
};

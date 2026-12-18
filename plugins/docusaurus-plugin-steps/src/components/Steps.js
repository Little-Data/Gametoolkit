import React from 'react';
import {buildTypeMap} from '../lib/type-map.js';
import Original from '@theme/MDXComponents';

import './styles.css';

// The *active* MDX component map (theme-classic's on a plain site, or the
// topmost provider's where another plugin also provides MDXComponents).
// Its references recognize theme-classic's `li`/`ul` ... wrappers inside the
// children tree — the same map the children were created from, so identities
// always match. (Ordered lists themselves stay the native `'ol'` string:
// theme-classic does not override `ol`.)
//
// Built lazily on first render: reading the map at module-eval time would
// re-enter the user's swizzled MDXComponents while its initialization chain
// passes through @theme/Layout (rspack: "Cannot access
// '__rspack_default_export' before initialization").
let cachedTypeMap = null;
function getTypeMap() {
  if (!cachedTypeMap) {
    cachedTypeMap = buildTypeMap(Original);
  }
  return cachedTypeMap;
}

function resolveTag(type) {
  if (typeof type === 'string') {
    return type;
  }
  if (type && (typeof type === 'function' || typeof type === 'object')) {
    return getTypeMap().get(type) || null;
  }
  return null;
}

/** Human-readable `<tag>` for error messages (best effort). */
function describeType(type) {
  if (typeof type === 'string') {
    return `<${type}>`;
  }
  if (type && (typeof type === 'function' || typeof type === 'object')) {
    const name = type.displayName || type.name;
    if (name) {
      return `<${name}>`;
    }
  }
  return '<custom>';
}

const HINT =
  'To learn more about the `<Steps>` component, see ' +
  'https://starlight.astro.build/components/steps/';

function fail(message) {
  throw new Error(`${message}\n\n${HINT}`);
}

/**
 * Click handler, delegated on the <ol>.
 *
 * The number circle is the `li::before` pseudo-element, so the event target
 * is the <li> itself. We re-measure the pseudo's box and check that the
 * click landed inside the circle, then toggle `.is-active` — which the CSS
 * turns into a theme-color fill with a transition.
 *
 * The class lives only in the DOM: nothing is persisted, a page refresh
 * always resets every number to its original state.
 */
function handleStepsClick(event) {
  const target = event.target;
  if (!target || target.tagName !== 'LI') return;
  const list = target.parentElement;
  if (!list || !list.classList.contains('sl-steps')) return;

  // Resolved (px) size of the ::before circle.
  const pseudo = window.getComputedStyle(target, '::before');
  const size = parseFloat(pseudo.width);
  if (!Number.isFinite(size) || size <= 0) return;

  const rect = target.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const rtl = window.getComputedStyle(target).direction === 'rtl';
  const insideX = rtl ? x >= rect.width - size : x >= 0 && x <= size;

  if (y >= 0 && y <= size && insideX) {
    target.classList.toggle('is-active');
  }
}

function isWhitespaceChild(child) {
  return typeof child === 'string' && child.trim() === '';
}

/**
 * `<Steps>` — renders its content as a numbered step list, ported from
 * Starlight's Steps component.
 *
 * Content structure is handled leniently so real-world docs work:
 * - must contain at least one ordered list (`<ol>`), else a clear build error;
 * - multiple `<ol>`s (e.g. a `<FileTree>` block interrupting the list
 *   between steps 3 and 4) are merged into one continuous step list;
 * - non-list content attaches to the step it follows (trailing content
 *   after the last step attaches to the last step).
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children One or more `<ol>` lists.
 */
export default function Steps(props) {
  const all = React.Children.toArray(props.children);
  const elements = all.filter(React.isValidElement);

  if (elements.length === 0) {
    fail(
      'The `<Steps>` component expects its content to be a single ordered ' +
        'list (`<ol>`) but found no child elements.'
    );
  }

  const isOl = (el) => resolveTag(el.type) === 'ol';
  if (!elements.some(isOl)) {
    if (elements.length === 1) {
      fail(
        'The `<Steps>` component expects its content to be a single ordered ' +
          `list (\`<ol>\`) but found the following element: \`${describeType(
            elements[0].type
          )}\`.`
      );
    }
    const tags = elements.map((el) => `\`${describeType(el.type)}\``).join(', ');
    fail(
      'The `<Steps>` component expects its content to be a single ordered ' +
        `list (\`<ol>\`) but found multiple child elements: ${tags}.`
    );
  }

  const firstOl = elements.find(isOl);

  // Same post-processing as Starlight's processSteps(): role="list"
  // (restores list semantics that `list-style: none` removes in Safari),
  // the `sl-steps` class, and the CSS counter offset for `start`.
  const className = firstOl.props.className
    ? `sl-steps ${firstOl.props.className}`
    : 'sl-steps';
  const newProps = {
    className,
    role: 'list',
    onClick: handleStepsClick,
  };
  const start = firstOl.props.start;
  if (typeof start === 'number') {
    newProps.style = {
      ...firstOl.props.style,
      '--sl-steps-start': start - 1,
    };
  } else if (
    typeof start === 'string' &&
    start.trim() !== '' &&
    Number.isFinite(Number(start))
  ) {
    // MDX may hand `start` over as a string; still honor the counter offset.
    newProps.style = {
      ...firstOl.props.style,
      '--sl-steps-start': Number(start) - 1,
    };
  }

  // Walk the children once: merge every <ol>'s <li>s into one continuous
  // step list and attach non-list content to the step it follows.
  const nodes = all.filter((c) => !isWhitespaceChild(c));
  const steps = [];
  const leading = [];
  let trailing = [];
  let pending = [];
  let sawOl = false;

  for (const node of nodes) {
    if (React.isValidElement(node) && isOl(node)) {
      if (!sawOl) {
        sawOl = true;
      } else if (steps.length > 0 && pending.length > 0) {
        // Content between two lists belongs to the previous step.
        steps[steps.length - 1].extras.push(...pending);
        pending = [];
      }
      const lis = React.Children.toArray(node.props.children).filter(
        React.isValidElement
      );
      for (const li of lis) {
        steps.push({li, extras: []});
      }
    } else if (!sawOl) {
      leading.push(node);
    } else {
      pending.push(node);
    }
  }
  if (steps.length > 0) {
    steps[steps.length - 1].extras.push(...pending);
  } else {
    trailing = pending;
  }

  const finalLis = steps.map(({li, extras}, i) => {
    if (extras.length === 0) return li;
    const children = React.Children.toArray(li.props.children);
    const keyedExtras = extras.map((e, j) =>
      React.isValidElement(e)
        ? React.cloneElement(e, {key: `steps-extra-${i}-${j}`})
        : e
    );
    return React.cloneElement(li, null, ...children, ...keyedExtras);
  });

  const mergedOl = React.cloneElement(firstOl, newProps, ...finalLis);
  if (leading.length === 0 && trailing.length === 0) {
    return mergedOl;
  }
  return [...leading, mergedOl, ...trailing];
}

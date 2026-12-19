import React, {useState} from 'react';
import {reactToHast} from '../lib/react-to-hast.js';
import {hastToReact} from '../lib/hast-to-react.js';
import {processFileTree} from '../lib/processor.js';
import {buildTypeMap} from '../lib/type-map.js';
import {treeToAscii} from '../lib/to-ascii.js';

import './styles.css';

// The *active* MDX component map (theme-classic's on a plain site, or the
// topmost provider's on sites where another plugin also provides
// MDXComponents). Its component references recognize theme-classic's
// ul/li/code/a ... wrappers inside the children tree — the same map the
// children were actually created from, so identities always match.
import Original from '@theme/MDXComponents';

const typeMap = buildTypeMap(Original);

// Clipboard + check icons (filled, same animation style as the Docusaurus
// CodeBlock copy button).
const clipboardPath =
  'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z';
const checkPath = 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z';

function CopyButton({text}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      // Fallback for non-secure contexts / older browsers.
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch (e) {
        // ignore
      }
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return React.createElement(
    'button',
    {
      type: 'button',
      className: copied ? 'copy-button copied' : 'copy-button',
      'aria-label': copied ? 'Copied' : 'Copy',
      onClick: handleCopy,
    },
    React.createElement(
      'span',
      {className: 'copy-button-icons'},
      React.createElement(
        'svg',
        {className: 'copy-button-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true'},
        React.createElement('path', {d: clipboardPath})
      ),
      React.createElement(
        'svg',
        {
          className: 'copy-button-success-icon',
          viewBox: '0 0 24 24',
          'aria-hidden': 'true',
        },
        React.createElement('path', {d: checkPath})
      )
    )
  );
}

/*
 * Smooth expand/collapse animation for directory <details>.
 *
 * Native <details> hides its content instantly when closed, so CSS alone
 * cannot animate the collapse direction. Instead we intercept the summary
 * click, animate the nested list's height with the Web Animations API, and
 * only remove the `open` attribute after the animation finishes.
 * Delegated on the container: no per-node refs, hydration-safe (the markup
 * is untouched; the handler only runs on user clicks).
 */
const TOGGLE_DURATION_FALLBACK = {open: 300, close: 250};

/**
 * Parse a CSS time value ("250ms", ".25s", "0.3s", ...) into milliseconds.
 * CSS minifiers may rewrite `250ms` to the shorter `.25s`, and a naive
 * parseFloat would yield 0.25 — i.e. a 0.25ms animation that finishes
 * instantly while the CSS-side triangle still animates correctly.
 */
function parseCssTimeMs(value) {
  const text = String(value).trim();
  if (!text) return NaN;
  const number = parseFloat(text);
  if (!Number.isFinite(number)) return NaN;
  return text.endsWith('s') && !text.endsWith('ms') ? number * 1000 : number;
}

// content element -> 'opening' | 'closing' while an animation is running,
// so a click mid-animation reverses smoothly instead of double-toggling.
const toggleDirection = new WeakMap();

function handleTreeClick(event) {
  const target = event.target;
  if (!target || typeof target.closest !== 'function') return;
  const summary = target.closest('summary');
  if (!summary) return;
  const details = summary.parentElement;
  if (!details || details.tagName !== 'DETAILS') return;
  const content = details.querySelector(':scope > ul');
  if (!content) return;

  // Prevent the browser's instant native toggle; we manage `open` ourselves.
  event.preventDefault();

  const running = toggleDirection.get(content);
  // Intended state: reverse a running animation, otherwise plain toggle.
  const shouldOpen = running ? running === 'closing' : !details.open;

  const reduceMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    details.classList.remove('closing');
    details.open = shouldOpen;
    return;
  }

  // Durations live in CSS custom properties so the height animation and the
  // triangle rotation always stay in sync (and are user-overridable).
  const treeStyles = getComputedStyle(content.closest('.file-tree'));
  const parsedMs = parseCssTimeMs(
    treeStyles.getPropertyValue(
      shouldOpen ? '--file-tree-toggle-open' : '--file-tree-toggle-close'
    )
  );
  const fallbackMs = TOGGLE_DURATION_FALLBACK[shouldOpen ? 'open' : 'close'];
  // Ignore implausible values (unit mishaps) and fall back to the default.
  const durationMs =
    Number.isFinite(parsedMs) && parsedMs >= 50 && parsedMs <= 5000
      ? parsedMs
      : fallbackMs;

  // Current visual height: 0 when closed, mid-value while animating,
  // full height when open and static.
  const from = content.getBoundingClientRect().height;
  for (const animation of content.getAnimations()) animation.cancel();
  toggleDirection.delete(content);

  if (shouldOpen && !details.open) details.open = true;
  // Drive the triangle rotation: while collapsing, `open` is only removed
  // after the animation, so `.closing` flips the arrow immediately.
  details.classList.toggle('closing', !shouldOpen);
  // Clip children while the box height is being animated.
  content.style.overflow = 'hidden';
  const to = shouldOpen ? content.getBoundingClientRect().height : 0;

  if (from === to) {
    details.open = shouldOpen;
    details.classList.remove('closing');
    content.style.overflow = '';
    return;
  }

  const animation = content.animate(
    [{height: `${from}px`}, {height: `${to}px`}],
    {
      duration: durationMs,
      easing: 'ease',
      fill: shouldOpen ? undefined : 'forwards',
    }
  );
  toggleDirection.set(content, shouldOpen ? 'opening' : 'closing');
  animation.onfinish = () => {
    toggleDirection.delete(content);
    if (!shouldOpen) details.open = false;
    details.classList.remove('closing');
    animation.cancel();
    content.style.overflow = '';
  };
}

/**
 * `<FileTree>` — renders a file tree from a Markdown list, with icons,
 * inline comments, highlighted files, collapsible directories (with a
 * smooth expand/collapse animation) and a copy-to-clipboard button
 * (plain-text ASCII tree).
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children A single `<ul>` list.
 * @param {string} [props.directoryLabel] Screen-reader label for directories.
 */
export default function FileTree(props) {
  const directoryLabel = props.directoryLabel || 'directory';
  const root = {
    type: 'root',
    children: reactToHast(props.children, typeMap),
  };
  processFileTree(root, directoryLabel);
  const plainText = treeToAscii(root);

  return React.createElement(
    'div',
    {className: 'file-tree', onClick: handleTreeClick},
    // Scrollable inner wrapper: `overflow-x` must NOT live on .file-tree
    // itself, because an absolutely positioned child of a scroll container
    // scrolls with its content — on narrow screens the copy button would
    // slide out of view along with the tree.
    React.createElement(
      'div',
      {className: 'file-tree-scroll'},
      ...root.children.map((child) => hastToReact(child))
    ),
    React.createElement(CopyButton, {text: plainText, key: 'copy-button'})
  );
}

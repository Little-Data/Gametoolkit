/**
 * Convert a processed FileTree (see processor.js) into a plain-text ASCII
 * directory tree.
 *
 * Plain text only: highlight badges, inline code, links and screen-reader
 * labels are stripped; the inline comment text is kept after the name.
 */

import {toString} from './hast.js';

function isElement(node, tagName) {
  return (
    !!node &&
    node.type === 'element' &&
    (tagName === undefined || node.tagName === tagName)
  );
}

function hasClass(node, className) {
  const classes = node && node.properties && node.properties.class;
  return typeof classes === 'string' && classes.split(/\s+/).includes(className);
}

/** Visible text of a node: skips icons (svg) and screen-reader-only labels. */
function visibleText(node, out = []) {
  if (!node) return out;
  if (node.type === 'text') {
    out.push(node.value);
    return out;
  }
  if (node.type === 'element') {
    if (node.tagName === 'svg' || hasClass(node, 'sr-only')) return out;
    for (const child of node.children || []) visibleText(child, out);
    return out;
  }
  if (node.type === 'component') {
    for (const child of node.children || []) visibleText(child, out);
  }
  return out;
}

/** Depth-first search for the `.tree-entry` span (inside details/summary for directories). */
function findTreeEntry(node) {
  for (const child of node.children || []) {
    if (!isElement(child)) continue;
    if (hasClass(child, 'tree-entry')) return child;
    const found = findTreeEntry(child);
    if (found) return found;
  }
  return null;
}

/** Extract {name, comment, nested} from a processed <li> node. */
function entryInfo(li) {
  const isDir = hasClass(li, 'directory');
  const treeEntry = findTreeEntry(li);
  let name = '';
  let comment = '';
  if (treeEntry && treeEntry.children.length > 0) {
    // First child of the tree entry is the name span (may wrap a highlight);
    // it contains the icon and the screen-reader label, both skipped here.
    name = visibleText(treeEntry.children[0]).join('');
    const commentNode = treeEntry.children.find((child) =>
      isElement(child) && hasClass(child, 'comment')
    );
    if (commentNode) comment = toString(commentNode).trim();
  }
  let nested = [];
  if (isDir) {
    const details = (li.children || []).find((child) => isElement(child, 'details'));
    const ul = details && (details.children || []).find((child) => isElement(child, 'ul'));
    nested = ul ? ul.children.filter((child) => isElement(child, 'li')) : [];
    // Drop the renderer's synthetic placeholder of empty directories
    // (a lone `…` entry added by the processor, not real content).
    if (nested.length === 1 && hasClass(nested[0], 'empty') && entryInfo(nested[0]).name === '…') {
      nested = [];
    }
  }
  return {name, comment, nested};
}

function line(name, comment) {
  return comment ? `${name} ${comment}` : name;
}

export function treeToAscii(root) {
  const rootUl = (root.children || []).find((child) =>
    isElement(child, 'ul')
  );
  if (!rootUl) return '';
  const items = rootUl.children.filter((child) => isElement(child, 'li'));
  if (items.length === 0) return '';

  const lines = [];

  const render = (nodes, prefix) => {
    nodes.forEach((li, index) => {
      const last = index === nodes.length - 1;
      const {name, comment, nested} = entryInfo(li);
      lines.push(`${prefix}${last ? '└── ' : '├── '}${line(name, comment)}`);
      if (nested.length > 0) {
        render(nested, prefix + (last ? '    ' : '│   '));
      }
    });
  };

  if (items.length === 1) {
    // Single root entry is printed bare, as a header.
    const {name, comment, nested} = entryInfo(items[0]);
    lines.push(line(name, comment));
    if (nested.length > 0) render(nested, '');
  } else {
    render(items, '');
  }

  return lines.join('\n');
}

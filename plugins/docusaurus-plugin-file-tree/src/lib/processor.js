/**
 * File tree processor, ported from Starlight's
 * `@astrojs/starlight/dist/user-components/file-tree-processor.ts`
 * (MIT license, Astro Starlight contributors).
 *
 * Instead of parsing an HTML string with `satteri`, it now operates on the
 * hast-like tree produced from React/MDX children (see react-to-hast.js) and
 * returns nodes that are rendered back to React (see hast-to-react.js).
 */

import {h, visit, toString, CONTINUE, SKIP} from './hast.js';
import {definitions, icons} from './icons-data.js';

const iconCache = new Map();

/** Build (and cache) an `<svg class="tree-icon">` node for a seti icon name. */
function makeSVGIcon(name) {
  let cached = iconCache.get(name);
  if (!cached) {
    const parts = icons[name] || icons['seti:default'] || [];
    cached = h(
      'svg',
      {
        width: 16,
        height: 16,
        class: 'tree-icon',
        'aria-hidden': 'true',
        viewBox: '0 0 24 24',
      },
      parts.map((part) => h(part.tagName, part.properties))
    );
    iconCache.set(name, cached);
  }
  return cached;
}

const folderIcon = makeSVGIcon('seti:folder');
const defaultFileIcon = makeSVGIcon('seti:default');

/** Make a text node with the pass string as its contents. */
function makeText(value = '') {
  return {type: 'text', value};
}

/** Return the icon for a file based on its file name. */
function getFileIcon(fileName) {
  const name = getFileIconName(fileName);
  if (!name || !icons[name]) {
    return defaultFileIcon;
  }
  return makeSVGIcon(name);
}

/** Return the icon name for a file based on its file name. */
function getFileIconName(fileName) {
  let icon = definitions.files[fileName];
  if (icon) return icon;
  icon = getFileIconTypeFromExtension(fileName);
  if (icon) return icon;
  for (const [partial, partialIcon] of Object.entries(definitions.partials)) {
    if (fileName.includes(partial)) return partialIcon;
  }
  return icon;
}

/**
 * Get an icon from a file name based on its extension.
 * Note that an extension in Seti is everything after a dot, so `README.md`
 * would be `.md` and `name.with.dots` will try to look for an icon for
 * `.with.dots` and then `.dots` if the first one is not found.
 */
function getFileIconTypeFromExtension(fileName) {
  const firstDotIndex = fileName.indexOf('.');
  if (firstDotIndex === -1) return undefined;
  let extension = fileName.slice(firstDotIndex);
  while (extension !== '') {
    const icon = definitions.extensions[extension];
    if (icon) return icon;
    const nextDotIndex = extension.indexOf('.', 1);
    if (nextDotIndex === -1) return undefined;
    extension = extension.slice(nextDotIndex);
  }
  return undefined;
}

/** Validate that the user provided markup for a file tree is valid. */
function validateFileTree(tree) {
  const rootElements = tree.children.filter((node) => node.type === 'element');
  const [rootElement] = rootElements;
  if (rootElements.length === 0) {
    throwFileTreeValidationError(
      'The `<FileTree>` component expects its content to be a single unordered list but found no child elements.'
    );
  }
  if (rootElements.length !== 1) {
    throwFileTreeValidationError(
      `The \`<FileTree>\` component expects its content to be a single unordered list but found multiple child elements: ${rootElements
        .map((element) => `\`<${element.tagName}>\``)
        .join(' - ')}.`
    );
  }
  if (!rootElement || rootElement.tagName !== 'ul') {
    throwFileTreeValidationError(
      `The \`<FileTree>\` component expects its content to be an unordered list but found the following element: \`<${rootElement?.tagName}>\`.`
    );
  }
  if (!hasListItem(rootElement)) {
    throwFileTreeValidationError(
      'The `<FileTree>` component expects its content to be an unordered list with at least one list item.'
    );
  }
}

function hasListItem(node) {
  if (node.type === 'element' && node.tagName === 'li') {
    return true;
  }
  return (node.children || []).some(hasListItem);
}

/** Throw a validation error for a file tree. */
function throwFileTreeValidationError(message) {
  throw new Error(
    `${message}\n` +
      'To learn more about the `<FileTree>` component, see https://starlight.astro.build/components/file-tree/'
  );
}

/**
 * Process the tree for a file tree to create the necessary markup for each
 * file and directory including icons.
 *
 * @param root Root node ({type: 'root', children}) whose children are the
 *   converted `<FileTree>` children. Mutated in place and returned.
 * @param directoryLabel The localized label for a directory.
 * @returns The processed root node.
 */
export function processFileTree(root, directoryLabel) {
  validateFileTree(root);
  visit(root, (node) => {
    node.children = node.children.filter(
      (child) =>
        child.type === 'comment' ||
        child.type !== 'text' ||
        !/^\n+$/.test(child.value)
    );
    if (node.tagName !== 'li') return CONTINUE;
    const [firstChild, ...otherChildren] = node.children;
    const comment = [];
    if (firstChild?.type === 'text') {
      const [filename, ...fragments] = firstChild.value.split(' ');
      firstChild.value = filename || '';
      if (fragments.join(' ').trim().length > 0) {
        comment.push(fragments.join(' '));
      }
    }
    const subTreeIndex = otherChildren.findIndex(
      (child) => child.type === 'element' && child.tagName === 'ul'
    );
    const commentNodes =
      subTreeIndex > -1 ? otherChildren.slice(0, subTreeIndex) : [...otherChildren];
    otherChildren.splice(0, subTreeIndex > -1 ? subTreeIndex : otherChildren.length);
    comment.push(...commentNodes);
    const firstChildTextContent = firstChild ? toString(firstChild) : '';
    const isDirectory =
      /\/\s*$/.test(firstChildTextContent) ||
      otherChildren.some(
        (child) => child.type === 'element' && child.tagName === 'ul'
      );
    const isPlaceholder = /^\s*(\.{3}|…)\s*$/.test(firstChildTextContent);
    const isHighlighted =
      firstChild?.type === 'element' && firstChild.tagName === 'strong';
    const icon = h(
      'span',
      isDirectory ? folderIcon : getFileIcon(firstChildTextContent)
    );
    if (isDirectory) {
      icon.children.unshift(h('span', {class: 'sr-only'}, directoryLabel));
    }
    node.properties.class = isDirectory ? 'directory' : 'file';
    if (isPlaceholder) node.properties.class += ' empty';
    const treeEntryChildren = [
      h('span', {class: isHighlighted ? 'highlight' : ''}, [
        isPlaceholder ? null : icon,
        firstChild,
      ]),
    ];
    if (comment.length > 0) {
      treeEntryChildren.push(makeText(' '));
      treeEntryChildren.push(h('span', {class: 'comment'}, ...comment));
    }
    const treeEntry = h('span', {class: 'tree-entry'}, ...treeEntryChildren);
    if (isDirectory) {
      const hasContents = otherChildren.length > 0;
      node.children = [
        h('details', {open: hasContents}, [
          h('summary', treeEntry),
          ...(hasContents ? otherChildren : [h('ul', h('li', '…'))]),
        ]),
      ];
      return CONTINUE;
    }
    node.children = [treeEntry, ...otherChildren];
    return SKIP;
  });
  return root;
}

/**
 * Minimal hast-like node helpers used by the FileTree processor.
 * Replaces hastscript (`h`), unist-util-visit (`visit`) and
 * hast-util-to-string (`toString`) to keep the plugin dependency-free.
 *
 * Node shapes:
 *   {type: 'root', children: [...]}
 *   {type: 'element', tagName, properties, children}
 *   {type: 'text', value}
 *   {type: 'component', element, children}  // opaque React component kept as-is
 */

export const CONTINUE = Symbol('continue');
export const SKIP = Symbol('skip');

function isHastNode(value) {
  return value !== null && typeof value === 'object' && typeof value.type === 'string';
}

function appendChild(children, child) {
  if (child === null || child === undefined || typeof child === 'boolean') {
    return;
  }
  if (Array.isArray(child)) {
    for (const item of child) {
      appendChild(children, item);
    }
    return;
  }
  if (typeof child === 'string' || typeof child === 'number') {
    children.push({type: 'text', value: String(child)});
    return;
  }
  if (isHastNode(child)) {
    children.push(child);
  }
}

/**
 * Create an element node. Compatible with the hastscript call patterns used
 * by the original Starlight processor:
 *   h('span', childNode)
 *   h('span', 'text')
 *   h('span', {class: 'x'}, child1, child2)
 *   h('span', {class: 'x'}, [child1, null, child2])
 */
export function h(selector, second, ...rest) {
  const properties = {};
  let childArgs;
  if (second === undefined) {
    childArgs = rest;
  } else if (
    typeof second === 'string' ||
    typeof second === 'number' ||
    Array.isArray(second) ||
    isHastNode(second)
  ) {
    childArgs = [second, ...rest];
  } else {
    Object.assign(properties, second);
    childArgs = rest;
  }
  const children = [];
  for (const child of childArgs) {
    appendChild(children, child);
  }
  return {type: 'element', tagName: selector, properties, children};
}

/**
 * Walk element nodes depth-first. The callback runs only for element nodes.
 * Returning SKIP prevents descending into the node's (possibly replaced)
 * children; returning CONTINUE (or nothing) descends into them.
 */
export function visit(node, cb) {
  if (!node || !Array.isArray(node.children)) {
    return;
  }
  if (node.type === 'element') {
    const result = cb(node);
    if (result === SKIP) {
      return;
    }
  }
  // `node.children` may have been replaced by the callback: walk the new list.
  for (const child of node.children) {
    visit(child, cb);
  }
}

/** Text content of a node (or array of nodes), like hast-util-to-string. */
export function toString(node) {
  if (node === null || node === undefined) {
    return '';
  }
  if (Array.isArray(node)) {
    return node.map(toString).join('');
  }
  if (node.type === 'text') {
    return node.value;
  }
  if (Array.isArray(node.children)) {
    return node.children.map(toString).join('');
  }
  return '';
}

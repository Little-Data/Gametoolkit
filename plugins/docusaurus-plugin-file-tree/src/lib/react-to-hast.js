/**
 * Convert React children (as produced by compiled MDX) into a hast-like tree.
 *
 * In Docusaurus, markdown-generated elements such as `ul`/`li`/`code`/`a`
 * resolve through the MDX components map and may therefore be *function
 * components* (e.g. theme-classic's MDXUl/MDXLi) instead of plain host
 * elements. `typeMap` (built from the original theme MDXComponents) maps those
 * function components back to their host tag names so the file tree processor
 * can restructure them. Unknown components are kept as opaque `component`
 * nodes and re-rendered verbatim.
 */

function reactPropsToHast(props) {
  const out = {};
  for (const key of Object.keys(props)) {
    if (key === 'children' || key === 'key' || key === 'ref') {
      continue;
    }
    const value = props[key];
    if (key === 'className') {
      out.class = value;
    } else if (key === 'htmlFor') {
      out.for = value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function reactToHast(children, typeMap) {
  const out = [];

  const push = (child) => {
    if (child === null || child === undefined || typeof child === 'boolean') {
      return;
    }
    if (Array.isArray(child)) {
      for (const item of child) {
        push(item);
      }
      return;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      out.push({type: 'text', value: String(child)});
      return;
    }
    if (typeof child !== 'object' || child.type === undefined) {
      return;
    }

    const props = child.props || {};
    const kids = reactToHast(props.children, typeMap);

    if (typeof child.type === 'string') {
      out.push({
        type: 'element',
        tagName: child.type,
        properties: reactPropsToHast(props),
        children: kids,
      });
      return;
    }

    const hostTag = typeMap ? typeMap.get(child.type) : undefined;
    if (hostTag) {
      out.push({
        type: 'element',
        tagName: hostTag,
        properties: reactPropsToHast(props),
        children: kids,
      });
      return;
    }

    // Opaque component (custom component, admonition, ...): keep it alive and
    // re-render it in place with its converted children.
    out.push({type: 'component', element: child, children: kids});
  };

  push(children);
  return out;
}

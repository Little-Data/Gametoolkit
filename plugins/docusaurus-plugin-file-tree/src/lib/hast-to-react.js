import React from 'react';

/** Convert hast-like properties back to React props. */
function hastPropsToReact(properties) {
  const out = {};
  for (const key of Object.keys(properties)) {
    const value = properties[key];
    if (key === 'class') {
      out.className = value;
    } else if (key === 'for') {
      out.htmlFor = value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Recursively convert a hast-like node back to a React element/string. */
export function hastToReact(node) {
  if (!node) {
    return null;
  }
  if (node.type === 'text') {
    return node.value;
  }
  if (node.type === 'component') {
    const originalProps = node.element.props || {};
    if (originalProps.children === undefined) {
      return React.createElement(node.element.type, originalProps);
    }
    const props = Object.assign({}, originalProps);
    delete props.children;
    return React.createElement(
      node.element.type,
      props,
      ...node.children.map((child) => hastToReact(child))
    );
  }
  // element
  const props = hastPropsToReact(node.properties || {});
  const children = node.children.map((child) => hastToReact(child));
  if (children.length === 0) {
    return React.createElement(node.tagName, props);
  }
  return React.createElement(node.tagName, props, ...children);
}

// Browser page translation (Google Translate in Chrome, etc.) wraps text nodes into <font> elements
// behind React's back. On the next render React tries to insert/remove nodes whose parent has
// changed and the DOM throws NotFoundError, which crashes the whole route.
// See https://github.com/facebook/react/issues/11538
export const guardAgainstBrowserTranslate = () => {
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, newNode: T, referenceNode: Node | null): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      return newNode;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
};

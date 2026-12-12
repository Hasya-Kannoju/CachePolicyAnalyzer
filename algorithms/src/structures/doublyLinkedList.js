/**
 * Node in a doubly linked list storing a cache key.
 */
class ListNode {
  /**
   * Create a list node.
   * @param {*} key - Cache key stored in the node.
   */
  constructor(key) {
    this.key = key;
    this.prev = null;
    this.next = null;
    this._list = null;
  }
}

/**
 * Doubly linked list with sentinel head and tail nodes.
 * Invariant: head.next is the least recently used (LRU) node,
 * tail.prev is the most recently used (MRU) node,
 * and sentinel nodes are never exposed in state output.
 */
class DoublyLinkedList {
  constructor() {
    this.head = new ListNode(null);
    this.tail = new ListNode(null);
    this.head._list = this;
    this.tail._list = this;
    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.size = 0;
  }

  /**
   * Check whether a node is a linked non-sentinel member of this list.
   * @param {*} node - Candidate node.
   * @returns {boolean}
   */
  _isOwnedNode(node) {
    return Boolean(
      node instanceof ListNode &&
      node !== this.head &&
      node !== this.tail &&
      node._list === this &&
      node.prev &&
      node.next
    );
  }

  /**
   * Append a node immediately before tail (MRU end) in O(1).
   * If the node already belongs to this list, moves it to tail without changing size.
   * Rejects sentinels, invalid values, and nodes owned by another list.
   * @param {ListNode} node - Node to append.
   * @returns {ListNode|null} The appended/moved node, or null if invalid/foreign.
   */
  addToTail(node) {
    if (!(node instanceof ListNode) || node === this.head || node === this.tail) {
      return null;
    }

    if (node._list !== null && node._list !== this) {
      return null;
    }

    if (node._list === this) {
      return this.moveToTail(node);
    }

    const previousLast = this.tail.prev;
    previousLast.next = node;
    node.prev = previousLast;
    node.next = this.tail;
    this.tail.prev = node;
    node._list = this;
    this.size += 1;
    return node;
  }

  /**
   * Unlink a non-sentinel node belonging to this list in O(1).
   * @param {ListNode} node - Node to remove.
   * @returns {ListNode|null} The removed node, or null if not owned by this list.
   */
  remove(node) {
    if (!this._isOwnedNode(node)) {
      return null;
    }

    node.prev.next = node.next;
    node.next.prev = node.prev;
    node.prev = null;
    node.next = null;
    node._list = null;
    this.size -= 1;
    return node;
  }

  /**
   * Move an existing member node to the MRU end (before tail) in O(1).
   * @param {ListNode} node - Node currently owned by this list.
   * @returns {ListNode|null} The moved node, or null if not owned by this list.
   */
  moveToTail(node) {
    if (!this._isOwnedNode(node)) {
      return null;
    }

    if (node === this.tail.prev) {
      return node;
    }

    this.remove(node);
    return this.addToTail(node);
  }

  /**
   * Remove and return the LRU node (head.next) in O(1).
   * @returns {ListNode|null} The removed LRU node, or null if empty.
   */
  removeHead() {
    if (this.size === 0) {
      return null;
    }
    return this.remove(this.head.next);
  }

  /**
   * Check whether the list contains no real nodes.
   * @returns {boolean} True when size is 0.
   */
  isEmpty() {
    return this.size === 0;
  }

  /**
   * Return an independent array of keys from LRU (head.next) to MRU (tail.prev).
   * @returns {Array<*>} Keys ordered next-to-be-evicted first.
   */
  toArray() {
    const keys = [];
    let current = this.head.next;
    while (current !== this.tail) {
      keys.push(current.key);
      current = current.next;
    }
    return keys;
  }

  /**
   * Remove all nodes, sever links and ownership, and reset size to 0.
   */
  clear() {
    // Sever node links and ownership so stale references cannot mutate this list
    // and cleared nodes can be cleanly added to another list.
    let current = this.head.next;
    while (current !== this.tail) {
      const next = current.next;
      current.prev = null;
      current.next = null;
      current._list = null;
      current = next;
    }

    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.size = 0;
  }
}

module.exports = { ListNode, DoublyLinkedList };


const { ListNode, DoublyLinkedList } = require('./doublyLinkedList');

/**
 * FIFO Queue backed by DoublyLinkedList for O(1) enqueue, dequeue, and peek.
 */
class Queue {
  constructor() {
    this._list = new DoublyLinkedList();
  }

  /**
   * Number of elements currently in the queue.
   * @returns {number}
   */
  get size() {
    return this._list.size;
  }

  /**
   * Add a value to the back of the queue in O(1).
   * @param {*} value - Value to enqueue (must not be null or undefined).
   * @returns {*} The enqueued value.
   */
  enqueue(value) {
    if (value === null || value === undefined) {
      throw new TypeError('Queue value must not be null or undefined');
    }

    const node = new ListNode(value);
    this._list.addToTail(node);
    return value;
  }

  /**
   * Remove and return the oldest value at the front of the queue in O(1).
   * @returns {*|null} The dequeued value, or null if the queue is empty.
   */
  dequeue() {
    const node = this._list.removeHead();
    return node ? node.key : null;
  }

  /**
   * Return the oldest value at the front of the queue without removing it, or null if empty.
   * @returns {*|null}
   */
  peek() {
    if (this._list.isEmpty()) {
      return null;
    }
    return this._list.head.next.key;
  }

  /**
   * Check whether the queue is empty.
   * @returns {boolean}
   */
  isEmpty() {
    return this._list.isEmpty();
  }

  /**
   * Return an independent array of queued values ordered oldest to newest.
   * @returns {Array<*>}
   */
  toArray() {
    return this._list.toArray();
  }

  /**
   * Remove all elements from the queue.
   */
  clear() {
    this._list.clear();
  }
}

module.exports = Queue;

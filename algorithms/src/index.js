const LRUCache = require('./policies/lru');
const FIFOCache = require('./policies/fifo');
const { ListNode, DoublyLinkedList } = require('./structures/doublyLinkedList');
const Queue = require('./structures/queue');

module.exports = {
  LRUCache,
  FIFOCache,
  ListNode,
  DoublyLinkedList,
  Queue,
};

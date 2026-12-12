const LRUCache = require('./policies/lru');
const LFUCache = require('./policies/lfu');
const FIFOCache = require('./policies/fifo');
const { ListNode, DoublyLinkedList } = require('./structures/doublyLinkedList');
const Queue = require('./structures/queue');
const { runSimulation } = require('../simulator/cacheSimulator');

module.exports = {
  LRUCache,
  LFUCache,
  FIFOCache,
  ListNode,
  DoublyLinkedList,
  Queue,
  runSimulation,
};
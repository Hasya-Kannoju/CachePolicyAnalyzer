const LRUCache = require('./policies/lru');
const LFUCache = require('./policies/lfu');
const FIFOCache = require('./policies/fifo');
const { ListNode, DoublyLinkedList } = require('./structures/doublyLinkedList');
const Queue = require('./structures/queue');
const { runSimulation } = require('../simulator/cacheSimulator');
const { compareToBaseline, rankByHitRate } = require('./metrics/statistics');

module.exports = {
  LRUCache,
  LFUCache,
  FIFOCache,
  ListNode,
  DoublyLinkedList,
  Queue,
  runSimulation,
  compareToBaseline,
  rankByHitRate,
};
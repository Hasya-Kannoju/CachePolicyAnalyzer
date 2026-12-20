
const {
    LRUCache,
    LFUCache,
    FIFOCache
} = require("../../../algorithms");

const POLICIES = {
    LRU: LRUCache,
    LFU: LFUCache,
    FIFO: FIFOCache
};


const DEFAULT_CAPACITY = 100;
const DEFAULT_POLICY = "LRU";

class CacheService {
    constructor(capacity = DEFAULT_CAPACITY, policyName = DEFAULT_POLICY) {
        this.policyName = policyName;
        this.capacity = capacity;

        this.cache = new POLICIES[this.policyName](
            this.capacity,
            { recordState: false }
        );

        
        this.values = new Map();
    }

   
    async getOrLoad(key, loader) {
        if (this.values.has(key)) {
            const result = this.cache.access(key);

            if (result.evicted !== null) {
                this.values.delete(result.evicted);
            }

            if (result.status === "HIT") {
                return {
                    data: this.values.get(key),
                    cacheStatus: "HIT"
                };
            }
        }

        const data = await loader();

        if (data === null || data === undefined) {
            return {
                data,
                cacheStatus: "MISS"
            };
        }

        const result = this.cache.access(key);

        if (result.evicted !== null) {
            this.values.delete(result.evicted);
        }

        this.values.set(key, data);

        return {
            data,
            cacheStatus: "MISS"
        };
    }

    
    configure(policyName, capacity) {
        const normalizedPolicy = String(policyName).toUpperCase();

        if (!POLICIES[normalizedPolicy]) {
            throw new Error("Unsupported cache policy.");
        }

        if (
            !Number.isInteger(Number(capacity)) ||
            Number(capacity) <= 0
        ) {
            throw new Error("Cache capacity must be a positive integer.");
        }

        this.policyName = normalizedPolicy;
        this.capacity = Number(capacity);

        this.cache = new POLICIES[this.policyName](
            this.capacity,
            { recordState: false }
        );

        this.values.clear();

        return this.getStats();
    }

  
    getStats() {
        return {
            policy: this.policyName,
            capacity: this.capacity,
            cachedEntries: this.values.size,
            ...this.cache.getStats()
        };
    }

    clear() {
        this.cache.reset();
        this.values.clear();

        return this.getStats();
    }
}


module.exports = new CacheService();
module.exports.CacheService = CacheService;

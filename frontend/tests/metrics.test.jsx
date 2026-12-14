import {describe,it,expect} from 'vitest';
import {resultRows,bestPolicies,averageHitRate} from '../src/utils/metrics';
describe('simulation metrics',()=>{
 it('maps policy results into rows',()=>{expect(resultRows({results:{LRU:{hits:8,hitRate:80}}})).toEqual([{policy:'LRU',hits:8,hitRate:80}]);});
 it('preserves tied best policies from the backend',()=>{expect(bestPolicies({bestByHitRate:['LRU','FIFO']})).toEqual(['LRU','FIFO']);});
 it('averages actual hit rates',()=>{expect(averageHitRate([{hitRate:80},{hitRate:60}])).toBe(70);});
});

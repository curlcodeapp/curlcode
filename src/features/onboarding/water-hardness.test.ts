import {describe,it,expect} from 'vitest';
import {lookupHardness} from './water-hardness';
describe('water hardness snapshot',()=>{
 it('returns utility-derived data for Anchorage',()=>{expect(lookupHardness('Anchorage, AK, US (ZIP 99501)')).toMatchObject({mg:109.9,tier:'T2',choice:'moderate',verified:true});});
 it('does not present ambient samples as tap readings',()=>{expect(lookupHardness('Anchor Point, AK, US (ZIP 99556)')).toMatchObject({tier:'T3',verified:false});});
 it('does not guess at missing locations',()=>{expect(lookupHardness('Barcelona, Spain')).toBeNull();expect(lookupHardness('No Such City, CA, US')).toBeNull();});
});
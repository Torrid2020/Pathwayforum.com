import {ugandaDistrict} from '../assets/uganda-locations.mjs';
import {cleanLocation} from '../assets/uganda-data.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {UGANDA_PLACES,isUgandaLocation,ugandaLocations} from '../assets/uganda-locations.mjs';
import {normal} from './uganda-extra-sources.mjs';
test('Uganda place names work without the country word and respect word boundaries',()=>{
 for(const place of UGANDA_PLACES) assert(isUgandaLocation(place),place);
 for(const place of ['Nairobi, Kenya','Kigali, Rwanda','Tuvalu','Lirab','Anywhere','East Africa'])assert(!isUgandaLocation(place),place);
 assert(isUgandaLocation('Fort-Portal'));assert(isUgandaLocation('Kampala / Nairobi'));
 assert.equal(ugandaLocations(['Nairobi','Kampala','Accra']),'Kampala');
});
test('description mentions do not turn foreign locations into Uganda jobs',()=>{
 const source={id:'test',name:'Test',employer:'Test'};
 const job={id:'1',title:'Officer',description:'Support the Uganda country team.',sourceUrl:'https://example.org/1',applicationUrl:'https://example.org/apply'};
 assert.equal(normal(source,{...job,location:'Nairobi, Kenya'}),null);
 for(const location of ['Fort Portal','Mukono','Wakiso','Soroti','Kasese','Isingiro'])assert(normal(source,{...job,location}),location);
});

test('district is a Ugandan town, never a foreign country or advert text',()=>{
 assert.equal(ugandaDistrict('Kampala, Uganda'),'Kampala');
 assert.equal(ugandaDistrict('Burundi or Zambia or Uganda or DRC'),'Uganda');
 assert.equal(ugandaDistrict('Minna, Nigeria or Jinja, Uganda'),'Jinja');
 assert.equal(ugandaDistrict('Ghana, Malawi, Rwanda, Uganda'),'Uganda');
 assert.equal(cleanLocation('Kampala -Uganda Designation of Duty Station: Family Start date: 1st February 2027'),'Kampala, Uganda');
});

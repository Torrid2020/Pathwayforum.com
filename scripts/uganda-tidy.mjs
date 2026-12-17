// Small clean-ups applied to listings just before they are published.
import {ugandaDistrict} from '../assets/uganda-locations.mjs';

// A roster or talent pool is a list to join, not an open job.
export const isRoster=title=>/\b(?:roster|talent (?:pool|pipeline|community)|pooling|general application|speculative application)\b/i.test(String(title));

const OTHERS=['kenya','tanzania','rwanda','burundi','malawi','zambia','zimbabwe','mozambique','nigeria','ghana','niger','mali','senegal','cameroon','ethiopia','somalia','south sudan','sudan','democratic republic of( the)? congo','congo','burkina faso','sierra leone','liberia','togo','benin','chad','madagascar','south africa','egypt','india','bangladesh','myanmar','afghanistan','germany','united kingdom','united states','guatemala','haiti','nepal','pakistan','lebanon','jordan','yemen','ukraine','colombia'];

// Long lists of countries become "Uganda and other countries".
export function shortLocation(location){
 let rest=String(location||'').toLowerCase(),found=0;
 for(const country of [...OTHERS].sort((a,b)=>b.length-a.length)){
  const pattern=new RegExp('\\b'+country+'\\b','g');
  if(pattern.test(rest)){found++;rest=rest.replace(pattern,' ')}
 }
 if(found<2||String(location).length<=40)return location;
 const town=ugandaDistrict(location);
 if(town==='Uganda')return 'Uganda and other countries';
 return town+', Uganda, '+(/\bor\b/i.test(location)?'or':'and')+' other countries';
}

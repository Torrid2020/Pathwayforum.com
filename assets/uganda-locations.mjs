export const UGANDA_PLACES = [
 'Uganda','Kampala','Entebbe','Jinja','Gulu','Mbarara','Fort Portal','Mukono','Wakiso','Arua','Lira','Mbale','Masaka','Hoima','Soroti','Kabale','Moroto','Kotido','Karamoja','Isingiro','Kiryandongo','Adjumani','Yumbe','Kasese','Tororo',
 'Nakaseke','Koboko','Nebbi','Pakwach','Moyo','Obongi','Kitgum','Lamwo','Pader','Amuru','Nwoya','Omoro','Agago','Kole','Oyam','Dokolo','Apac','Alebtong','Otuke','Luwero','Nakasongola','Mityana','Mubende','Kiboga','Kyankwanzi','Kayunga','Buikwe','Lugazi','Njeru','Iganga','Bugiri','Busia','Kamuli','Mayuge','Kaliro','Pallisa','Kumi','Katakwi','Kaberamaido','Kapchorwa','Sironko','Bududa','Kisoro','Ntungamo','Rukungiri','Kanungu','Bushenyi','Sheema','Mitooma','Ibanda','Kiruhura','Sembabule','Rakai','Kyotera','Kalangala','Buliisa','Masindi','Kibaale','Kagadi','Kakumiro','Kyenjojo','Kyegegwa','Kamwenge','Bundibugyo','Ntoroko','Kabarole','Bunyangabu','Nakivale','Palabek','Bidi Bidi'
];
const places = new RegExp('\\b(?:'+UGANDA_PLACES.map(place=>place.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[ -]+')).join('|')+')\\b','i');
export const isUgandaLocation = value => places.test(String(value || ''));

// Keep only eligible alternatives when an ATS provides multiple distinct duty stations.
export function ugandaLocations(values) {
 return values.filter(isUgandaLocation).join('; ');
}

// The district filter shows a Ugandan town only. Adverts that cover several countries
// or name no town are grouped under "Uganda".
const towns = UGANDA_PLACES.filter(place => place !== 'Uganda');
const townPattern = new RegExp('\\b(?:' + towns.map(place => place.replace(/ /g, '[ -]+')).join('|') + ')\\b', 'i');
export function ugandaDistrict(location) {
  const found = String(location || '').match(townPattern)?.[0].replace(/[ -]+/g, ' ').toLowerCase();
  return towns.find(place => place.toLowerCase() === found) || 'Uganda';
}

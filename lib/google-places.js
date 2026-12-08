'use strict';
// Google Places API (New) : note clients, gamme/fourchette de prix, résumé, photo.
// Clé lue côté serveur uniquement (GOOGLE_PLACES_API_KEY), jamais envoyée au navigateur.
const FIELDS=['places.id','places.displayName','places.location','places.rating','places.userRatingCount',
  'places.priceLevel','places.priceRange','places.editorialSummary','places.shortFormattedAddress',
  'places.photos','places.websiteUri','places.googleMapsUri','places.primaryTypeDisplayName','places.businessStatus'].join(',');
const LEVELS={PRICE_LEVEL_FREE:'Gratuit',PRICE_LEVEL_INEXPENSIVE:'€',PRICE_LEVEL_MODERATE:'€€',PRICE_LEVEL_EXPENSIVE:'€€€',PRICE_LEVEL_VERY_EXPENSIVE:'€€€€'};
const money=p=>p&&p.units!=null?Number(p.units)+' '+(p.currencyCode==='EUR'?'€':p.currencyCode||''):'';

async function googlePlaces({kind,lat,lon,radius,term}){
  const key=process.env.GOOGLE_PLACES_API_KEY;
  if(!key){console.log('Google Places : clé absente');return null;}
  const circle={center:{latitude:lat,longitude:lon},radius:Math.min(50000,radius)};
  const url=term?'https://places.googleapis.com/v1/places:searchText':'https://places.googleapis.com/v1/places:searchNearby';
  const body=term
    ?{textQuery:term+' restaurant',pageSize:20,languageCode:'fr',locationBias:{circle}}
    :{includedTypes:[kind==='hotels'?'lodging':'restaurant'],maxResultCount:20,rankPreference:'POPULARITY',languageCode:'fr',locationRestriction:{circle}};
  const response=await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':FIELDS},body:JSON.stringify(body)});
  if(!response.ok)throw Error('Google Places '+response.status+' '+(await response.text()).slice(0,300));
  const data=await response.json();
  console.log('Google Places',kind,(data.places||[]).length,'résultats');
  return (data.places||[]).filter(p=>p.businessStatus!=='CLOSED_PERMANENTLY'&&p.location).map(p=>{
    const range=p.priceRange?[money(p.priceRange.startPrice),money(p.priceRange.endPrice)].filter(Boolean).join(' – '):'';
    const photo=p.photos?.[0];
    const credit=photo?.authorAttributions?.[0];
    return {
      id:'google/'+p.id,name:p.displayName?.text||'',lat:p.location.latitude,lon:p.location.longitude,
      description:[p.editorialSummary?.text,p.primaryTypeDisplayName?.text,p.shortFormattedAddress].filter(Boolean).join(' · '),
      rating:typeof p.rating==='number'?p.rating:null,ratingCount:p.userRatingCount||0,
      priceLevel:LEVELS[p.priceLevel]||'',price:range||null,
      photo:photo?'/api/place-photo?name='+encodeURIComponent(photo.name):'',
      photoCredit:credit?.displayName||'',photoCreditUrl:credit?.uri||'',
      website:p.websiteUri||'',cuisine:'',stars:'',source:'Google Maps',sourceUrl:p.googleMapsUri||''
    };
  }).filter(p=>p.name);
}
module.exports={googlePlaces};

// Only registered public game entry points may receive OAuth callbacks.
export const OSM_CALLBACK_URLS=Object.freeze([
 'https://shuma-fujita.github.io/komorebi-builder/komorebi3d/dev.html',
 'https://shuma-fujita.github.io/komorebi-play/komorebi3d/dev.html'
]);
// Environment constants only. Production writes require explicit internal API opt-in.
export const OSM_TEST=Object.freeze({
 origin:'https://master.apis.dev.openstreetmap.org',
 apiOrigin:'https://master.apis.dev.openstreetmap.org',
 redirectUri:OSM_CALLBACK_URLS[0],
 redirectUris:OSM_CALLBACK_URLS,
 tokenKey:'komorebi:osm-test:token',
 authKey:'komorebi:osm-test:oauth',
 errorKey:'komorebi:osm-test:error'
});
export const OSM_PRODUCTION=Object.freeze({
 origin:'https://www.openstreetmap.org',
 apiOrigin:'https://api.openstreetmap.org',
 redirectUri:OSM_CALLBACK_URLS[0],
 redirectUris:OSM_CALLBACK_URLS,
 tokenKey:'komorebi:osm-production:token',
 authKey:'komorebi:osm-production:oauth',
 errorKey:'komorebi:osm-production:error'
});

import {placeObjectPoint} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b20126d6465a458d069d720010b807713fd14cb0/komorebi3d/maps/object-placement.js';
import {DEFAULT_STOREY_HEIGHT_M,estimateBuildingHeight,validBuildingHeight} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b20126d6465a458d069d720010b807713fd14cb0/komorebi3d/maps/building-height.js?v=storey-height-20261206';
import {buildMap} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b20126d6465a458d069d720010b807713fd14cb0/komorebi3d/maps/map-builder.js?v=production-share-3';
import {createMapCoordinates} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b20126d6465a458d069d720010b807713fd14cb0/komorebi3d/maps/map-coordinates.js?v=wgs84-grid-20261210';
import {refreshRemoteLogoBuilding} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b20126d6465a458d069d720010b807713fd14cb0/komorebi3d/maps/remote-logo-geometry.js';
import {subscribeLogoRegistryEntries} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@b20126d6465a458d069d720010b807713fd14cb0/komorebi3d/maps/logo-registry-source.js?v=emission-settings-20261208';
// Reuse the exact modules already used by the host map and logo controller.
export const worldPreview=Object.freeze({placeObjectPoint,DEFAULT_STOREY_HEIGHT_M,estimateBuildingHeight,validBuildingHeight,buildMap,refreshRemoteLogoBuilding,createMapCoordinates,subscribeLogoRegistryEntries});

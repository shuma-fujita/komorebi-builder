// OSM level is the sole stored floor membership; parse only when needed.
export function splitLevel(level){return String(level??'').split(';').map(value=>value.trim()).filter(Boolean);}

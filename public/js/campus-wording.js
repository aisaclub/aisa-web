export const CAMPUS_NAME='UiTM Melaka Kampus Jasin';
export function campusWording(value){return typeof value==='string'?value.replace(/\bUiTM\s+(?:Melaka\s*(?:[·,–—-]\s*)?(?:Kampus\s+Jasin|Jasin(?:\s+Campus)?)|Jasin(?:\s+Campus)?)\b/gi,CAMPUS_NAME):value}

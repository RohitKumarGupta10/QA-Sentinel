import fs from 'node:fs';
export type Entry = {name:string;path:string;kind:string;monitor?:boolean; expectedText?:string; consentRequired?:boolean; maxLoadMs?:number};
export type Site = {name:string;slug:string;base:string;pages:Entry[]};
export const sites: Site[] = JSON.parse(fs.readFileSync('config/sites.json','utf8'));
export const target = (site:Site, entry:Entry) => new URL(entry.path, site.base).href;

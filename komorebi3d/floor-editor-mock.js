import {buildTenantLayout} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@cf925736e1cd52363b09aef308ecf462730e9bcd/komorebi3d/objects/buildings/tenant-layout.js';
// Mock fixture only; editor operations are shared with the product.
import {mountFloorEditor} from './maps/floor-editor.js?v=floor-node-label-below-20261219';
const outline=[[0,0],[240,0],[240,55],[275,55],[275,190],[0,190]];
const sample=[{id:1,l:'0',t:'Way',p:[[0,0],[105,0],[105,190],[0,190]],closed:true,n:'店舗A',color:'#5398df'},{id:2,l:'0',t:'Way',p:[[105,0],[240,0],[240,55],[275,55],[275,190],[105,190]],closed:true,n:'店舗B',color:'#24ae70'},{id:3,l:'1',t:'Way',p:[[0,0],[180,0],[180,115],[0,115]],closed:true,n:'店舗C',color:'#a879df'},{id:4,l:'1',t:'Node',p:[[225,145]],n:'店舗D',color:'#d99a35'},{id:5,l:'2',t:'Way',p:[[0,0],[240,0],[240,55],[0,55]],closed:true,n:'店舗E',color:'#d99a35'},{id:6,l:'-1',t:'Node',p:[[135,105]],n:'施設A',color:'#24ae70'}];

const launch=document.createElement('button');launch.type='button';launch.textContent='ビル編集（mock）';document.querySelector('.test-panel-body').prepend(launch);
const root=document.createElement('div');root.hidden=true;document.body.append(root);
let session=null;launch.onclick=()=>{session?.destroy();root.hidden=false;session=mountFloorEditor(root,{outline,sample,buildTenantLayout,levels:['ALL','-2','-1',...Array.from({length:21},(_,i)=>String(i))],onExit:()=>{root.hidden=true;session?.destroy();session=null}})};

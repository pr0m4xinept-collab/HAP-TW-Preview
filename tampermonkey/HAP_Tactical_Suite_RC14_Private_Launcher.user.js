// ==UserScript==
// @name         HAP Tactical Suite RC14 — Acesso Privado
// @namespace    HAP-TW-Private
// @version      0.2.0
// @description  Abre o portal protegido em separador próprio; não lê dados, cookies ou credenciais do jogo.
// @match        https://*.tribalwars.com.pt/game.php*
// @match        https://*.tribalwars.com.br/game.php*
// @match        https://*.tribalwars.net/game.php*
// @match        https://*.die-staemme.de/game.php*
// @match        https://*.guerretribale.fr/game.php*
// @match        https://*.guerra-tribal.es/game.php*
// @match        https://*.plemiona.pl/game.php*
// @match        https://*.klanhaboru.hu/game.php*
// @match        https://*.tribalwars.nl/game.php*
// @match        https://*.tribalwars.se/game.php*
// @match        https://*.tribalwars.dk/game.php*
// @match        https://*.tribalwars.no/game.php*
// @match        https://*.tribalwars.fi/game.php*
// @match        https://*.tribalwars.ch/game.php*
// @match        https://*.tribalwars.gr/game.php*
// @match        https://*.triburile.ro/game.php*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @noframes
// @run-at       document-idle
// ==/UserScript==
(function(){
  'use strict';
  function valid(raw){try{const u=new URL(String(raw).trim());return u.protocol==='https:'&&u.hostname.endsWith('.workers.dev')&&u.pathname==='/'&&!u.username&&!u.password&&!u.search&&!u.hash&&!u.port?u.origin+'/':null;}catch{return null;}}
  function config(){const old=GM_getValue('hap-private-portal','');const raw=prompt('Endereço HTTPS do portal privado HAP (workers.dev). Não introduzas a palavra-passe nem tokens.',old);if(raw===null)return null;const p=valid(raw);if(!p){alert('Endereço inválido. Confirma o endereço oficial do portal privado com o administrador.');return null;}GM_setValue('hap-private-portal',p);return p;}
  GM_registerMenuCommand('Configurar portal privado HAP',config);
  GM_registerMenuCommand('Abrir Tactical Suite privada',()=>{const p=valid(GM_getValue('hap-private-portal',''))||config();if(p)GM_openInTab(p,{active:true,insert:true,setParent:false});});
  GM_registerMenuCommand('Abrir Gravador MVR (Tactical Suite)',()=>{const p=valid(GM_getValue('hap-private-portal',''))||config();if(p)GM_openInTab(p+'?module=mvr',{active:true,insert:true,setParent:false});});
})();

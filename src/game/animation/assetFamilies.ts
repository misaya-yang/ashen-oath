// Shared by the roster and scene. Keep rig data and Phaser out of the roster bundle.
export const firstExpedition: Readonly<Record<string,string>> = {
  ashbone:'melee', thornhound:'charger', cinderbow:'ranged', rootguard:'shield', toll_sawyer:'toll_sawyer', rootwarden:'rootwarden', ritual_anchor:'rootnode'
};
export const VAULT_ROOM = 'gloam-vault';
export const VAULT_FOE_IDS=new Set([
  'vault-marauder','vault-sentinel','vault-marksman','vault-acolyte','vault-hound',
  'vault-castellan','vault-choirmaster','vault-beast','vault-summoner','vault-bombardier',
]);

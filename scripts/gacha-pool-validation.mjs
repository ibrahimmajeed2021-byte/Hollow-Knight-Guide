export function catalogueFingerprint(cards){
 let h=2166136261;
 const data=cards.map(c=>[c.id,c.game,c.category,c.rarity].join("|")).sort().join("\n");
 for(let i=0;i<data.length;i++){h^=data.charCodeAt(i);h=Math.imul(h,16777619);}
 return cards.length+"-"+(h>>>0).toString(16).padStart(8,"0");
}
export function validatePlayableCatalogue(catalog,pool,rarities,regional){
 const ids=new Map(catalog.map(c=>[c.id,c]));
 const playable=new Map(pool.map(c=>[c.id,c]));
 const tierIds=new Set(rarities.map(r=>r.id));
 if(!ids.size||ids.size!==catalog.length||playable.size!==pool.length||ids.size!==playable.size)throw Error("Catalogue and playable pool must contain the same unique IDs.");
 for(const [id,c] of ids){const p=playable.get(id);if(!p||p.rarity!==c.rarity||!tierIds.has(c.rarity)||!c.imageUrl||!c.cardFallbackUrl||!["hollow","silksong"].includes(c.game))throw Error("Invalid playable card: "+id);}
 for(const tier of tierIds)if(!pool.some(c=>c.rarity===tier))throw Error("Empty rarity pool: "+tier);
 for(const theme of regional.themes){
  const required=theme.requirement.requiredCardIds;
  if(!required.length||required.length!==new Set(required).size||required.some(id=>!playable.has(id)||playable.get(id).game!==theme.game))throw Error("Invalid regional requirements: "+theme.id);
 }
 return catalogueFingerprint(pool);
}
export function validatePreviousPool(previous,next){
 const current=new Map(next.map(c=>[c.id,c]));
 for(const card of previous){const updated=current.get(card.id);if(!updated||updated.rarity!==card.rarity)throw Error("Existing playable ID or rarity would change: "+card.id);}
}

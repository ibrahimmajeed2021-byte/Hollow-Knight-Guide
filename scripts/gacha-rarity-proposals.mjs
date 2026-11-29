// Gacha-only provisional balancing; all named tiers are design decisions.
const tiers=["common","uncommon","rare","epic","legendary","mythic"];
const key=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const tables=new Map();
function groups(game,category,...lists){
 const map=new Map();
 lists.forEach((list,i)=>list.split("|").filter(Boolean).forEach(n=>map.set(key(n),tiers[i])));
 tables.set(game+":"+category,map);
}
groups("hollow","area","Dirtmouth|King's Pass|Forgotten Crossroads|Temple of the Black Egg","Greenpath|Fungal Wastes|Ancestral Mound|Lake of Unn|Queen's Station|Mantis Village","City of Tears|Crystal Peak|Royal Waterways|Resting Grounds|Howling Cliffs|Fog Canyon|Soul Sanctum|City Storerooms|King's Station|Pleasure House|Overgrown Mound","Kingdom's Edge|Deepnest|Ancient Basin|Infected Crossroads|The Hive|Queen's Gardens|Colosseum of Fools|Watcher's Spire|Teacher's Archives|Fungal Core|Tower of Love|Hallownest's Crown|Crystallised Mound|Distant Village|Beast's Den|Failed Tramway|Weavers' Den|Isma's Grove|Junk Pit|Cast-Off Shell|Hidden Station|Palace Grounds","The Abyss|White Palace|Godhome|Hall of Gods","Path of Pain");
groups("silksong","area","Moss Grotto|Ruined Chapel|Bone Bottom|The Marrow|Mosshome","Deep Docks|Far Fields|Greymoor|Hunter's March|Halfway Home|Pilgrim's Rest|Chapel of the Wanderer","Bellhart|Shellwood|Wormways|Blasted Steps|Sinner's Road|Wisp Thicket|Chapel of the Reaper|Craw Lake|Weavenest Cindril|Weavenest Karn","The Citadel|Choral Chambers|Cogwork Core|Grand Gate|High Halls|Memorium|Whispering Vaults|Whiteward|Underworks|The Slab|Bilewater|The Mist|Mount Fay|Putrified Ducts|Weavenest Atla|Chapel of the Witch|Chapel of the Architect|Weavenest Murglin|Exhaust Organ|Bilehaven|Songclave|Citadel Spa|First Shrine|Grand Bellway|The Stage|The Forum","The Cradle|The Abyss|Sands of Karak|Verdania|Lost Verdania|Red Memory|Weavenest Absolom","");
groups("hollow","boss","","False Knight|Gruz Mother|Vengefly King|Hornet (Protector)|Massive Moss Charger|Zote|Zote the Mighty","Mantis Lords|Brooding Mawlek|Crystal Guardian|Dung Defender|Soul Warrior|Soul Master|Flukemarm|Xero|Gorb|Elder Hu|Marmu","Broken Vessel|The Collector|God Tamer|Hive Knight|Hollow Knight|Nosk|Oblobbles|Traitor Lord|Uumuu|Watcher Knight|Watcher Knights|Hornet Sentinel|Enraged Guardian|Galien|No Eyes|Markoth|Grimm","Failed Champion|Soul Tyrant|Lost Kin|White Defender|Grey Prince Zote|Nightmare King Grimm|Radiance|Oro & Mato|Brothers Oro & Mato|Paintmaster Sheo|Great Nailsage Sly|Sisters of Battle|Winged Nosk","Pure Vessel|Absolute Radiance");
groups("silksong","boss","","Moss Mother|Bell Beast","Fourth Chorus|Lace|Moorwing|Sister Splinter|Skull Tyrant|Savage Beastfly|Widow|Forebrothers Signis & Gron","Last Judge|Great Conchflies|Phantom|Broodmother|Cogwork Dancers|Disgraced Chef Lugoli|Father of the Flame|First Sinner|Garmond and Zaza|Groal the Great|Raging Conchfly|Second Sentinel|Shakra|Summoned Saviour|The Unravelled|Trobbio|Voltvyrm|Pinstress","Grand Mother Silk|Bell Eater|Clover Dancers|Crawfather|Crust King Khann|Gurr the Outcast|Lost Garmond|Nyleth|Palestag|Plasmified Zango|Shrine Guardian Seth|Skarrsinger Karmelita|Tormented Trobbio|Watcher at the Edge","Lost Lace");
groups("hollow","enemy","Crawlid|Tiktik|Vengefly|Gruzzer|Wandering Husk|Husk Bully|Leaping Husk|Husk Hornhead|Aspid Hatchling|Baldur|Maggot|Goam|Mosscreep|Mossfly|Maskfly","Husk Guard|Aspid Hunter|Aspid Mother|Elder Baldur|Moss Charger|Moss Knight|Gulka|Squit|Uoma|Ooma|Fungling|Fungoon|Shrumeling|Shrumal Warrior|Mantis Youth|Mantis Warrior","Shrumal Ogre|Husk Sentry|Heavy Sentry|Lance Sentry|Winged Sentry|Soul Twister|Flukefey|Flukemon|Crystal Hunter|Crystal Crawler|Dirtcarver|Carver Hatcher|Garpede","Great Husk Sentry|Stalking Devout|Grub Mimic|Primal Aspid|Great Hopper|Hive Guardian|Mantis Petra|Mantis Traitor|Heavy Fool|Armoured Squit|Volt Twister","Kingsmould|Wingmould|Royal Retainer|Sibling|Void Tendrils|Grimmkin Nightmare","");
groups("silksong","enemy","Mossgrub|Mossmir|Pharlid|Brushflit|Skull Scuttler|Skullwing|Pilgrim Groveller|Pilgrim Hiker","Massive Mossgrub|Beastfly|Skull Brute|Pilgrim Bellbearer|Flintbeetle|Lavalug|Skarr Scout|Skarr Stalker|Skarrlid|Skarrwing|Craw|Squatcraw|Tallcraw","Skarrgard|Craw Juror|Gahlia|Shellwood Gnat|Leaf Roller|Splinter|Muckroach|Muckmaggot|Wisp|Judge","Choir Bellbearer|Choir Clapper|Choir Elder|Choir Flyer|Cogwork Defender|Grand Reed|Maestro|Minister|Surgeon|Clawmaiden|Vaultkeeper|Gargant Gloom|Snitchfly|Stilkin|Stilkin Trapper","Void Mass|Void Tendrils|Shadow Charger|Shadow Creeper|Wingmould|Wraith|Cloverstag|Verdanir|Crustcrag","");
groups("hollow","npc","Elderbug|Cornifer|Iselda|Sly|Snail Shaman|Quirrel|Last Stag|Grubfather","Myla|Bretta|Charm Lover Salubra|Leg Eater|Cloth|Confessor Jiji|Nailsmith|Nailmaster Mato","Relic Seeker Lemm|Nailmaster Sheo|Nailmaster Oro|Seer|Bardoon|Brumm|Divine|The Hunter|Tiso|Marissa|Little Fool","Grey Mourner|Mask Maker|Midwife|Tuk|Fluke Hermit|Hive Queen Vespa|White Lady|Monomon the Teacher|Lurien the Watcher|Herrah the Beast","Godseeker|Mister Mushroom","");
groups("silksong","npc","Sherma|Pebb|Pavo|Pilby|Flea|Aged Pilgrim|Humble Pilgrim","Fleamaster Mooshka|Flea Caravan|Forge Daughter|Flick the Fixer|Creige|Seamstress|Bell Hermit|Grindle|Kratt|Moss Druid|Nuu|Huntress","Pinmaster Plinney|Couriers Tipp & Pill|Crull and Benjin|Chapel Maid|Huge Flea|Vog|Fayforn|Greyroot|Sprintmaster Swift|Styx","Eva|Green Prince|Caretaker|Conductor Ballador|Twelfth Architect|Vaultkeeper Cardinius|Relic Seeker Scrounge|Alchemist Zylotol|Steel Seer Zi|Yarnaby|Jubilana|Mask Maker","Mister Mushroom","");
groups("hollow","charm","Wayward Compass|Gathering Swarm|Stalwart Shell|Soul Catcher|Fury of the Fallen","Shaman Stone|Dashmaster|Sprintmaster|Grubsong|Fragile Heart|Fragile Greed|Fragile Strength|Steady Body|Longnail|Thorns of Agony|Lifeblood Heart","Soul Eater|Spell Twister|Heavy Blow|Mark of Pride|Baldur Shell|Glowing Womb|Quick Focus|Spore Shroom|Joni's Blessing|Nailmaster's Glory|Dream Wielder|DreamShield","Quick Slash|Flukenest|Defender's Crest|Deep Focus|Hiveblood|Sharp Shadow|Shape of Unn|Weaversong|Grimm Child|Lifeblood Core","Unbreakable Heart|Unbreakable Greed|Unbreakable Strength|Grubberfly's Elegy|Carefree Melody|Kingsoul","Void Heart");
groups("hollow","ability","Focus","Mothwing Cloak|Mantis Claw","Crystal Heart|Dream Nail|Dreamgate","Monarch Wings|Isma's Tear","Shade Cloak|Awoken Dream Nail|World Sense|Salubra's Blessing","");
groups("hollow","spell","","Vengeful Spirit","Desolate Dive|Howling Wraiths","Shade Soul|Descending Dark|Abyss Shriek","","");
groups("hollow","nail-art","","","Cyclone Slash|Great Slash|Dash Slash","","","");
groups("hollow","key-item","","City Crest|Simple Key|Lumafly Lantern","Shopkeeper's Key|Elegant Key|Tram Pass","Love Key|Collector's Map|King's Brand|Delicate Flower|Godtuner","","");
groups("hollow","item","Grub","Mask Shard|Vessel Fragment|Charm Notch","Pale Ore","","","");
groups("hollow","upgrade","","Sharpened Nail","Channelled Nail","Coiled Nail","Pure Nail","");
groups("hollow","challenge","","","Trial of the Warrior","Trial of the Conqueror|Unlock Godhome|Pantheon of the Master|Pantheon of the Artist","Trial of the Fool|Pantheon of the Sage|Pantheon of the Knight|The Eternal Ordeal","Pantheon of Hallownest");
groups("silksong","ability","Bind|Needle Strike","Swift Step|Drifter's Cloak","Cling Grip|Needolin","Clawline|Conductor's Melody|Architect's Melody|Vaultkeeper's Melody|Faydown Cloak|Farsight","Silk Soar|Sylphsong|Beastling Call|Elegy of the Deep|Everbloom","");
groups("silksong","silk-skill","","Silkspear","Thread Storm|Cross Stitch","Sharpdart|Rune Rage","Pale Nails","");
groups("silksong","crest","Hunter Crest","Wanderer Crest|Reaper Crest","Beast Crest","Witch Crest|Architect Crest","Shaman Crest|Cursed Crest","Cloakless Crest");
groups("silksong","tool","Compass|Straight Pin","Threefold Pin|Sting Shard|Tacks|Shard Pendant|Magnetite Brooch|Magma Bell|Druid's Eye|Weighted Belt","Longpin|Curveclaw|Throwing Ring|Pimpillo|Flintslate|Flea Brew|Warding Bell|Pollip Pouch|Fractured Mask|Quick Sling|Shell Satchel|Pin Badge|Dead Bug's Purse|Barbed Bracelet|Scuttlebrace","Curvesickle|Conchcutter|Silkshot (Original)|Silkshot (Twelfth Architect)|Silkshot (Forge Daughter)|Delver's Drill|Cogwork Wheel|Cogfly|Rosary Cannon|Voltvessels|Snare Setter|Needle Phial|Druid's Eyes|Multibinder|Weavelight|Sawtooth Circlet|Injector Band|Spool Extender|Reserve Bind|Claw Mirror|Claw Mirrors|Memory Crystal|Snitch Pick|Volt Filament|Wreath of Purity|Longclaw|Wispfire Lantern|Egg of Flealia|Magnetite Dice|Ascendant's Grip|Spider Strings|Silkspeed Anklets|Thief's Mark","Plasmium Phial","");
groups("silksong","item","","Mask Shard|Spool Fragment|Memory Locket|Craftmetal","Silk Heart|Pale Oil","","","");
groups("hollow","ending","","","","The Hollow Knight|Sealed Siblings","Dream No More|Passing of the Age","Embrace the Void|Delicate Flower");
groups("silksong","ending","","","","Weaver Queen","Twisted Child|Snared Silk|Passing of the Age","Sister of the Void");
const named=(game,cat,name)=>tables.get(game+":"+cat)?.get(key(name));
const proposal=(rarity,basis,method)=>({rarity,basis,status:"provisional",method});
export function proposeRarity(card,evidence={}){
 const {game,category,name}=card;
 const exact=named(game,category,name);
 if(exact)return proposal(exact,"Named balancing proposal: typical first access or encounter; route and difficulty still require review.","named-proposal");
 if(category==="music"){
   const special=({enterhallownest:"common",enterpharloom:"common",hollowknight:"legendary",silksong:"legendary",sealedvessel:"legendary",nightmareking:"legendary",sisterofthevoid:"mythic",lastdive:"legendary"})[key(name)];
   const related=special||named(game,"area",name)||named(game,"boss",name)||named(game,"npc",name);
   if(related)return proposal(related,"Soundtrack progression or matching encounter title; association requires review.","music-estimate");
 }
 const areaMap=tables.get(game+":area");
 const locations=[...(evidence.areas||[]),...(card.firstEncounter?.location?[card.firstEncounter.location]:[])];
 const matches=locations.flatMap(location=>{
   const normalized=key(location);
   const match=[...areaMap].filter(([k])=>k.length>=5&&normalized.includes(k)).sort((a,b)=>b[0].length-a[0].length)[0];
   return match?[{location,index:tiers.indexOf(match[1])}]:[];
 }).sort((a,b)=>a.index-b.index);
 if(matches.length){
   let i=matches[0].index;
   if(category==="enemy"||category==="npc")i=Math.max(0,i-1);
   if(category==="boss"||category==="wish"||category==="objective")i=Math.max(1,i);
   return proposal(tiers[i],"Estimated from earliest accessible listed area: "+matches[0].location+". Actual encounter gates and difficulty require review.","location-estimate");
 }
 const act=Number(card.firstEncounter?.act);
 if([1,2,3].includes(act))return proposal(act===1?"uncommon":act===2?"rare":"epic","Estimated from Act "+act+"; encounter difficulty requires review.","act-estimate");
 const fallback={area:"rare",enemy:"uncommon",npc:"uncommon",boss:"rare",charm:"rare",tool:"rare",crest:"rare",ability:"rare",spell:"rare","nail-art":"rare","silk-skill":"rare","key-item":"rare",item:"uncommon",upgrade:"rare",wish:"rare",objective:"rare",challenge:"epic",memento:"epic",music:"rare",ending:"legendary"};
 return proposal(fallback[category]||"rare","Temporary category estimate; no reliable encounter evidence recorded. Requires individual review.","category-estimate");
}

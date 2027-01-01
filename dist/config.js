// Prototype values. Dates are offsets in days from the first visit.
globalThis.MUSHROOM_CONFIG = {
  version: 1, saveKey: "mushroom-boss-world-v1", initial: {coins:12480,gems:360,tickets:10,materials:30,pollen:0},
  battle: {tick:1100,windup:3,opening:2,attack:15,ultimate:2.6,skillTurns:5,swapTurns:3,allowDispatched:false},
  characters: [
    ["beni","ベニ","剣士",25,145],["ruri","ルリ","魔法使い",29,106],["moka","モカ","弓使い",18,180],
    ["kino","キノ","守護者",22,133],["suzu","スズ","音楽家",24,121],["mitsu","ミツ","灯火の斥候",23,135],
    ["rira","リラ","星詠み",34,130],["amber","コハク","吟遊詩人",30,155]
  ].map(([id,name,role,atk,hp],i)=>({id,name,role,atk,hp,art:"art/char"+i+".gif",skill:"burst-"+id})),
  skills: ["胞子斬り","星灯の魔法","大地の一撃","木の葉吹雪","響きの輪","蜜の流星","星雨","晶石砕き"],
  stages: [
    {id:"forest",name:"こもれびの森",boss:"キングマッシュ",hp:620,atk:22,coins:250,materials:5,xp:20},
    {id:"cavern",name:"水晶の洞窟",boss:"水晶大茸",hp:900,atk:31,coins:400,materials:7,xp:32},
    {id:"summit",name:"星降りの丘",boss:"星冠の古老",hp:1200,atk:39,coins:650,materials:10,xp:45},
    {id:"harvest",name:"結晶洞窟の探索",boss:"胞子の番人",hp:520,atk:19,coins:100,materials:15,xp:12,event:"harvest"}
  ],
  upgrade: {baseCoins:120,baseMaterials:2,atkPerLevel:3,hpPerLevel:12,maxLevel:50},
  banners: [
    {id:"magic",name:"星詠みの召喚",cost:1,weights:[12,12,12,12,12,12,16,12],event:"magic"},
    {id:"music",name:"森の音楽隊",cost:1,weights:[15,15,15,15,20,12,4,4]}
  ], pity:10, duplicateMaterials:5,
  jobs:[
    {id:"grove",name:"胞子の採集場",seconds:60,coins:120,materials:3,minLevel:1},
    {id:"lab",name:"キノコ研究所",seconds:120,coins:240,materials:6,minLevel:2},
    {id:"square",name:"森の広場",seconds:180,coins:400,materials:8,minLevel:1}
  ],
  events:[
    {id:"harvest",name:"森の収穫祭",desc:"限定ステージで花粉を集め、交換所で報酬と交換しよう。",from:0,to:14,exchangeTo:17},
    {id:"magic",name:"星詠みの召喚",desc:"星詠みリラが登場する期間限定の召喚。",from:0,to:14},
    {id:"crystal",name:"結晶洞窟の探索",desc:"素材ステージで強化素材と花粉を集めよう。",from:0,to:14},
    {id:"double",name:"討伐報酬2倍",desc:"討伐で獲得するコインが2倍。",from:0,to:7,multiplier:2}
  ],
  offers:[
    {id:"ticket",name:"召喚券 ×1",wallet:"coins",item:"tickets",amount:1,base:500,sale:350,from:0,to:7},
    {id:"material",name:"強化素材 ×5",wallet:"coins",item:"materials",amount:5,base:160,sale:180,from:2,to:5},
    {id:"flower",name:"召喚券 ×2",wallet:"pollen",item:"tickets",amount:2,base:15,event:"harvest"}
  ]
};
if(typeof module==="object")module.exports=globalThis.MUSHROOM_CONFIG;

const commonNames=['ワタグモ', 'コウミツ', 'シズク', 'ホシハ', 'ワカバ', 'ハマベ', 'ドングリ', 'コケ', 'スイショウ', 'ツララ', 'ダイダイ', 'ベニツブ', 'ミカヅキ', 'サンゴ', 'スミレ'];
const commonIds="watagumo kohmits shizuku hoshiha wakaba hamabe donguri koke suisho tsurara daidai benitsubu mikazuki sango sumire".split(" ");
commonIds.forEach((id,i)=>MUSHROOM_CONFIG.characters.push({id,name:commonNames[i],role:"コモン",rarity:"common",atk:21+i%5,hp:130+i%4*12,art:"art/characters/"+id+".gif",skill:"common-"+id}));
MUSHROOM_CONFIG.version=2;

MUSHROOM_CONFIG.version=3;
MUSHROOM_CONFIG.characters.slice(0,6).forEach(c=>c.disabled=true);
for(let n=1;n<=42;n++)MUSHROOM_CONFIG.characters.push({id:"new"+n,name:(n<=16?"レア":n<=32?"レジェンダリー":"未分類")+" "+n,role:n<=16?"レア":n<=32?"レジェンダリー":"未分類",rarity:n<=16?"rare":n<=32?"legendary":"unassigned",atk:n<=16?34:48,hp:n<=16?190:240,art:"art/characters/new"+n+".gif"});
MUSHROOM_CONFIG.rarityRates={common:75,rare:22,legendary:3};
MUSHROOM_CONFIG.offers.push({id:"potion",name:"回復薬 ×1（出撃中の味方HPを50%回復）",wallet:"coins",item:"potions",amount:1,base:150});

// Story boundary 80-0 equals 79-10: 790 encounters.
MUSHROOM_CONFIG.campaign={
  areas:80,perArea:10,stageCount:790,finalLabel:"80-0",hpGrowth:1.019,attackGrowth:1.017,
  retryTurns:4
};
MUSHROOM_CONFIG.materialStage=MUSHROOM_CONFIG.stages[3];
MUSHROOM_CONFIG.stages=Array.from({length:790},(_,i)=>{
  const area=Math.floor(i/10)+1,step=i%10+1,boss=step===10;
  return {id:"story-"+(i+1),label:i===789?"80-0":area+"-"+step,name:["こもれびの森","水晶の洞窟","星降りの丘","深緑の渓谷","月影の古城","紅蓮の火口","蒼海の神殿","星界の回廊","黄金の樹海","終焉の王城"][Math.floor(i/80)],
    boss:boss?"キノコ王・第"+(i===789?80:area)+"領域":"森の番人 "+area+"-"+step,
    hp:Math.round(160*Math.pow(1.019,i)*(boss?1.35:1)),
    atk:Math.round(12*Math.pow(1.017,i)*(boss?1.2:1)),
    coins:100+12*i,materials:3+Math.floor(i/10),xp:10+i,
    recommended:1+Math.floor(i*1.5)};
});
MUSHROOM_CONFIG.upgrade.maxLevel=700;
MUSHROOM_CONFIG.upgrade.attackGrowth=1.014;
MUSHROOM_CONFIG.upgrade.healthGrowth=1.013;
MUSHROOM_CONFIG.battle.allowDispatched=false;

const musicSecretIds=Array.from({length:10},(_,i)=>"music"+(i+1));
musicSecretIds.forEach((id,i)=>MUSHROOM_CONFIG.characters.push({
 id,name:"音楽の使い手 "+(i+1),role:"シークレット",rarity:"secret",banner:"music",
 atk:65+i,hp:300+i*10,art:"art/characters/"+id+".gif"
}));
MUSHROOM_CONFIG.banners.forEach(b=>{
 b.rates=b.id==="music"?{common:74,rare:22,legendary:3,secret:1}:{common:75,rare:22,legendary:3};
 b.secretIds=b.id==="music"?musicSecretIds:[];
 if(b.id==="music"){b.name="ミュージックガチャ";b.description="全コモン・全レア・全レジェンダリーと、このガチャ限定のシークレット10体が登場。";}
});

// Each encounter has three minion rounds and one boss round.
MUSHROOM_CONFIG.battle.tick=800;
MUSHROOM_CONFIG.battle.windup=1;
MUSHROOM_CONFIG.battle.opening=1;
MUSHROOM_CONFIG.stages.forEach((st,i)=>{
 st.hp=Math.round(160*Math.pow(1.021,i));
 st.atk=Math.round(12*Math.pow(1.019,i));
});
MUSHROOM_CONFIG.rounds={minions:3,minionHP:.3,minionAttack:.5,bossForms:[4,5,6,7,8,9]};

MUSHROOM_CONFIG.playerProgression={xpPerLevelSquared:40,slotLevels:[1,5,10,15,20,30]};
MUSHROOM_CONFIG.stages.forEach((st,i)=>{
 st.hp=Math.ceil(900*Math.pow(1.028,i));
 st.atk=Math.ceil(65*Math.pow(1.026,i));
 st.recommended=20+Math.ceil(i*1.7);
});

MUSHROOM_CONFIG.shopRotation={refreshMs:8*60*1000};

const godNames=["天雷の王","星環の賢者","蓮華の守護神","双狼の月女神","神馬の騎士王","冥界の審判者","雷槌の巨神","日輪の巫女","翼盾の戦女神","蒼海の竜王"];
const godSecretIds=godNames.map((name,i)=>{
 const id="god"+(i+1);
 MUSHROOM_CONFIG.characters.push({id,name,role:"シークレット",rarity:"secret",banner:"god",atk:70+i,hp:320+i*10,art:"art/characters/"+id+".gif"});
 return id;
});
MUSHROOM_CONFIG.banners.find(b=>b.id==="music").cover="art/music-banner.webp";
MUSHROOM_CONFIG.banners.push({id:"god",name:"レジェンドゴットガチャ",cost:1,secretIds:godSecretIds,rates:{common:74,rare:22,legendary:3,secret:1},cover:"art/god-banner.webp",description:"全コモン・全レア・全レジェンダリーと、このガチャ限定のシークレット10体が登場。"});

const rareNames=["兎便のポポ","紅鼓のマーチ","網使いのナギ","翼乗りのクルル","鉱山のトロッコロ","蛙騎士ケロット","花笠のスミカ","薬草便のカタリ","傀儡師フィノ","影絵師ルーメン","疾走のモトル","採掘隊長ギアロ","大砲船長ボルカ","星杖のミラベル","花列車フローラ","機工兵ガント"];
const legendaryNames=["奏車のオルフェ","氷宮のグラシエ","宝珠商サフラン","黒翼便のレイヴン","千書のアルカノ","雲羊のセレネ","時の番人クロノス","金剛車のヴァルク","錬金炉のアウレア","笛竜のリュート","星鍛冶オリオン","巡都亀ガレオン","天球師アストリア","暁翼のロゼッタ","雪橇のノエル","空商船ゼフィール"];
[...rareNames,...legendaryNames].forEach((name,i)=>MUSHROOM_CONFIG.characters.find(c=>c.id==="new"+(i+1)).name=name);
MUSHROOM_CONFIG.enemies=[
 {id:1,name:"鼓笛兵ポルカ"},{id:2,name:"鐘使いリンネ"},{id:3,name:"ラッパ兵ホルン"},
 {id:4,name:"轟奏戦車オルガノ"},{id:5,name:"弦脚機兵ストリング"},
 {id:6,name:"黒鍵の指揮者ノクターン"},{id:7,name:"弦帝ヴィオラ"},
 {id:8,name:"星楽船カンタービレ"},{id:9,name:"天翼奏鳥アリア"}
];
MUSHROOM_CONFIG.shopRotation.refreshMs=8*60*1000;

MUSHROOM_CONFIG.missions=[
 {id:"0",name:"初めてのボス討伐",category:"討伐",metric:"wins",goal:1,rewards:{coins:5000,tickets:10,materials:50}},
 {id:"1",name:"森の討伐隊",category:"討伐",metric:"wins",goal:5,rewards:{coins:15000,tickets:20,materials:150}}
];
const missionTracks=[
 {id:"wins",category:"討伐",goals:[10,25,50,100,300],title:n=>"ボスを"+n+"体討伐"},
 {id:"stage",category:"ストーリー",goals:[10,40,100,200,400],title:n=>"ステージ"+Math.ceil(n/10)+"-10をクリア"},
 {id:"pulls",category:"召喚",goals:[10,25,50,100,200],title:n=>"ガチャを累計"+n+"回引く"},
 {id:"owned",category:"コレクション",goals:[5,10,20,35,50],title:n=>"仲間を"+n+"種類集める"},
 {id:"characterLevel",category:"キャラクター育成",goals:[10,30,75,150,300],title:n=>"仲間1体をLv."+n+"に育てる"},
 {id:"playerLevel",category:"プレイヤー育成",goals:[5,10,15,20,30],title:n=>"プレイヤーLv."+n+"に到達"}
];
missionTracks.forEach(track=>track.goals.forEach((goal,i)=>{
 MUSHROOM_CONFIG.missions.push({
  id:track.id+"-"+goal,name:track.title(goal),category:track.category,metric:track.id,goal,
  rewards:{coins:[10000,25000,60000,120000,250000][i],tickets:[15,25,40,60,100][i],materials:[100,250,500,1000,2000][i],...(i>=3?{goldTickets:i===4?3:1}:{})}
 });
}));

MUSHROOM_CONFIG.levelRewards={coins:500,materials:20,tickets:1};


MUSHROOM_CONFIG.banners=MUSHROOM_CONFIG.banners.filter(b=>b.id!=="magic");
MUSHROOM_CONFIG.shopCatalog=[
 {id:"secret-pack",name:"ミュージック シークレットキャラパック",base:1000000,limit:1,pack:true,secretBanner:"music",description:"ミュージック限定シークレット10体から等確率で1体。重複時は素材5個。"},
 {id:"growth-pack",name:"育成お得パック",base:1400,limit:2,pack:true,rewards:{materials:40,potions:3}},
 {id:"summoner-pack",name:"召喚お得パック",base:1200,limit:2,pack:true,rewards:{tickets:3,materials:20}},
 {id:"adventure-pack",name:"冒険お得パック",base:1300,limit:2,pack:true,rewards:{potions:5,materials:25,xp:100}},
 {id:"master-pack",name:"達人育成パック",base:40000,limit:1,pack:true,rewards:{materials:1000,xp:5000,potions:25}},
 {id:"expedition-pack",name:"王国遠征パック",base:100000,limit:1,pack:true,rewards:{tickets:50,materials:2000,xp:10000,potions:50}},
 {id:"ticket",name:"召喚券 ×1",base:500,limit:10,rewards:{tickets:1}},
 {id:"material",name:"強化素材 ×5",base:160,limit:20,rewards:{materials:5}},
 {id:"potion",name:"回復薬 ×1",base:150,limit:20,rewards:{potions:1}},
 {id:"material-bulk",name:"強化素材 ×100",base:3200,limit:5,rewards:{materials:100}},
 {id:"experience",name:"プレイヤー経験値 ×500",base:2000,limit:3,rewards:{xp:500}},
 {id:"tickets-5",name:"召喚券 ×5",base:2300,limit:5,rewards:{tickets:5}},
 {id:"tickets-10",name:"召喚券 ×10",base:4500,limit:3,rewards:{tickets:10}},
 {id:"tickets-25",name:"召喚券 ×25",base:10500,limit:2,rewards:{tickets:25}},
 {id:"materials-25",name:"強化素材 ×25",base:750,limit:10,rewards:{materials:25}},
 {id:"materials-50",name:"強化素材 ×50",base:1450,limit:8,rewards:{materials:50}},
 {id:"materials-250",name:"強化素材 ×250",base:7000,limit:4,rewards:{materials:250}},
 {id:"materials-500",name:"強化素材 ×500",base:13000,limit:3,rewards:{materials:500}},
 {id:"potions-5",name:"回復薬 ×5",base:700,limit:5,rewards:{potions:5}},
 {id:"potions-10",name:"回復薬 ×10",base:1300,limit:4,rewards:{potions:10}},
 {id:"potions-25",name:"回復薬 ×25",base:3000,limit:2,rewards:{potions:25}},
 {id:"xp-100",name:"プレイヤー経験値 ×100",base:400,limit:5,rewards:{xp:100}},
 {id:"xp-2000",name:"プレイヤー経験値 ×2000",base:7200,limit:3,rewards:{xp:2000}},
 {id:"xp-10000",name:"プレイヤー経験値 ×10000",base:32000,limit:1,rewards:{xp:10000}}
];
MUSHROOM_CONFIG.stages.forEach(st=>st.coins*=3);
MUSHROOM_CONFIG.jobs.forEach(job=>job.coins*=3);
MUSHROOM_CONFIG.missions.forEach(m=>{if(m.rewards.coins)m.rewards.coins*=2});
MUSHROOM_CONFIG.levelRewards.coins=1000;

MUSHROOM_CONFIG.evolution={thresholds:[10,25,40],multipliers:[1,1.15,1.4,1.85],secretCommonCopies:3,requirements:{}};
const evolutionCommons=MUSHROOM_CONFIG.characters.filter(c=>c.rarity==="common");
MUSHROOM_CONFIG.characters.filter(c=>c.rarity==="secret").forEach((c,i)=>{
 MUSHROOM_CONFIG.evolution.requirements[c.id]={commonId:evolutionCommons[(i+11)%evolutionCommons.length].id,copies:3};
});

MUSHROOM_CONFIG.rarityRates={common:73.3,rare:22,legendary:3.5,secret:1.2};
MUSHROOM_CONFIG.banners.forEach(b=>b.rates={...MUSHROOM_CONFIG.rarityRates});

MUSHROOM_CONFIG.savePolicy={operationLimit:20};
MUSHROOM_CONFIG.rarityRates={common:69.8,rare:22,legendary:5.2,secret:3};
MUSHROOM_CONFIG.banners.forEach(b=>b.rates={...MUSHROOM_CONFIG.rarityRates});

MUSHROOM_CONFIG.rarityRates={common:71.3,rare:22,legendary:5.2,secret:1.5};
MUSHROOM_CONFIG.banners.forEach(b=>b.rates={...MUSHROOM_CONFIG.rarityRates});
MUSHROOM_CONFIG.eventStages=[
 {id:"coins3",name:"報酬金3倍ステージ",difficulty:"2-5",index:14,reward:"coins",multiplier:3,art:"rewards3"},
 {id:"tickets",name:"チケットステージ",difficulty:"3-2",index:21,reward:"tickets",amount:3,art:"refund"},
 {id:"gold",name:"ゴールドチケットステージ",difficulty:"30-0",index:289,reward:"goldTickets",amount:1,art:"goldmissions"},
 {id:"materials",name:"強化素材ステージ",difficulty:"6-2",index:51,reward:"materials",multiplier:5,art:"research"},
 {id:"xp2",name:"経験値倍ステージ",difficulty:"4-0",index:29,reward:"xp",multiplier:2,art:"star"},
 {id:"xp4",name:"経験値倍倍ステージ",difficulty:"5-4",index:43,reward:"xp",multiplier:4,art:"space"},
 {id:"xp8",name:"経験値倍倍倍ステージ",difficulty:"8-5",index:74,reward:"xp",multiplier:8,art:"legendary"}
];
MUSHROOM_CONFIG.eventStageSettings={refreshMs:15*60*1000,maxActive:3,minions:5};

const legendCharacters=[
 ["zeus","ゼウス",95,440],["red-oni","赤鬼",100,500],
 ["fairy-sisters","妖精3人姉妹",105,420],["fairy-tree","妖精の大樹",90,600],
 ["dark-zeus","闇ゼウス",115,460],["purple-oni","紫鬼",120,520],
 ["tamate","玉手箱のおじさん",108,490],["urashima","浦島太郎",125,550]
];
legendCharacters.forEach(([id,name,atk,hp])=>MUSHROOM_CONFIG.characters.push({id:"legend-"+id,name,atk,hp,role:"レジェンド",rarity:"legendary",stageExclusive:true,facing:"right",art:"art/characters/legend-"+id+".gif"}));
MUSHROOM_CONFIG.legendStageSettings={refreshMs:30*60*1000,maxActive:2};
MUSHROOM_CONFIG.legendStages=[
 {id:"zeus",name:"ゼウスの柱",art:"art/stages/zeus.webp",bosses:[{id:"legend-zeus",index:90},{id:"legend-dark-zeus",index:114}]},
 {id:"fairies",name:"天国妖精",art:"art/stages/fairies.webp",bosses:[{id:"legend-fairy-sisters",index:145},{id:"legend-fairy-tree",index:149}]},
 {id:"oni-bath",name:"地獄銭湯",art:"art/stages/oni-bath.webp",bosses:[{id:"legend-red-oni",index:84},{id:"legend-purple-oni",index:131}]},
 {id:"dragon-palace",name:"竜宮城の侵略",art:"art/stages/dragon-palace.webp",bosses:[{id:"legend-tamate",index:204},{id:"legend-urashima",index:230}]}
];
MUSHROOM_CONFIG.eventStages.forEach(e=>e.cover="art/stages/"+e.id+".webp");

const musicNames=["弦王奏者リオネル","双盤のノクシア","轟弦ライダー・ロザリア","鐘冠の指揮者ベルディオ","角笛の騎士ホルニス","花歌姫カンテラ","響翼竜ソナリオン","旅楽師アコルド","水琴の巫女セレニカ","祭鼓将タタラ"];
musicNames.forEach((name,i)=>MUSHROOM_CONFIG.characters.find(c=>c.id==="music"+(i+1)).name=name);
MUSHROOM_CONFIG.rarityRates={common:74,rare:22,legendary:2.5,secret:1.5};
MUSHROOM_CONFIG.banners.forEach(b=>b.rates={...MUSHROOM_CONFIG.rarityRates});
MUSHROOM_CONFIG.levelRewards={coins:1000,materials:20};
MUSHROOM_CONFIG.levelTicketRewards={every:5,amount:1};

MUSHROOM_CONFIG.newYear={id:"newyear-2026",startAt:Date.UTC(2026,11,28,7),endAt:Date.UTC(2027,0,25,7),ticketPrice:50000,ticketStock:3};
const newYearNames=["初鼓のハルマ","福筆師スミノ","瑞獅子コガネ","鶴姫コトハ","宝船竜リュウカ","門松守タケミ","福袋商ダイフク","独楽姫マイカ","羽子板姫ハネリ","玄武のゲンジュ","初夢のユメハ","餅槌将モチノスケ"];
const newYearSecrets=newYearNames.map((name,i)=>{
 const id="newyear"+(i+1);
 MUSHROOM_CONFIG.characters.push({id,name,role:"正月シークレット",rarity:"secret",banner:"newyear",atk:82+i*2,hp:380+i*12,art:"art/characters/"+id+".gif"});
 MUSHROOM_CONFIG.evolution.requirements[id]={commonId:evolutionCommons[(i+5)%evolutionCommons.length].id,copies:3};
 return id;
});
MUSHROOM_CONFIG.banners.push({id:"newyear",name:"正月限定ガチャ",allowGold:true,cost:1,wallet:"eventTickets",startAt:MUSHROOM_CONFIG.newYear.startAt,endAt:MUSHROOM_CONFIG.newYear.endAt,ignoreLuck:true,secretIds:newYearSecrets,rates:{common:75.2,rare:22,legendary:2.5,secret:.3},cover:"art/newyear-banner.webp",description:"全コモン・全レア・全レジェンダリーと、正月限定シークレット12体。イベントチケット、またはゴールドチケット（限定シークレット確定）で召喚。ラック補正は適用されません。"});
const extraNormalTracks=[
 ["wins","討伐",[125,150,200,250],n=>"ボスを累計"+n+"体討伐"],
 ["stage","ストーリー",[75,125,250,350],n=>"ステージ"+Math.ceil(n/10)+"-"+((n-1)%10+1)+"までクリア"],
 ["pulls","召喚",[75,150,300,500],n=>"ガチャを累計"+n+"回引く"],
 ["characterLevel","キャラクター育成",[50,100,200,500],n=>"仲間1体をLv."+n+"に育てる"],
 ["playerLevel","プレイヤー育成",[25,35,40,50],n=>"プレイヤーLv."+n+"に到達"]
];
extraNormalTracks.forEach(([metric,category,goals,title])=>goals.forEach((goal,i)=>MUSHROOM_CONFIG.missions.push({id:"extra-"+metric+"-"+goal,name:title(goal),category,metric,goal,rewards:{coins:30000*(i+1),materials:100*(i+1),tickets:i===3?2:1}})));
MUSHROOM_CONFIG.newYearMissions=[];
for(const [metric,goals,label]of [["wins",[1,3,5,10,20],"ボスを討伐"],["upgrades",[1,5,10,20,40],"仲間を強化"],["pulls",[1,5,10,20,30],"ガチャを引く"]])goals.forEach((goal,i)=>MUSHROOM_CONFIG.newYearMissions.push({id:"newyear-2026-"+metric+"-"+goal,name:"正月：開催中に"+label+" "+goal+"回",metric,goal,eventKey:MUSHROOM_CONFIG.newYear.id,start:MUSHROOM_CONFIG.newYear.startAt,end:MUSHROOM_CONFIG.newYear.endAt,rewards:{eventTickets:[1,1,2,2,3][i]}}));

// Action RPG balance: all three front slots are available; reserves unlock with rank.
MUSHROOM_CONFIG.playerProgression.slotLevels=[1,1,1,5,10,15];
MUSHROOM_CONFIG.actionCombat={version:1,tick:100,attackMs:300,dodgeMs:950,guardMs:450,perfectWindow:380,breakMs:2200,comboMs:1800};
MUSHROOM_CONFIG.battle.tick=100;
const actionRoles=["striker","breaker","mage","ranger","guardian","healer"];
const roleOverrides={benitsubu:"breaker",watagumo:"healer",shizuku:"healer",koke:"guardian",suisho:"mage",hoshiha:"ranger","legend-zeus":"mage","legend-fairy-sisters":"healer","legend-fairy-tree":"guardian","legend-red-oni":"breaker","legend-purple-oni":"striker",music2:"ranger",music6:"healer",music7:"breaker",music9:"healer"};
MUSHROOM_CONFIG.characters.forEach((c,i)=>{
 c.combatRole=roleOverrides[c.id]||actionRoles[i%actionRoles.length];
 c.element=["flame","tide","leaf"][i%3];
 c.signature={striker:"連撃の一閃",breaker:"大地砕き",mage:"胞子の大魔法",ranger:"疾風連射",guardian:"王国の護り",healer:"生命の芽吹き"}[c.combatRole];
});
MUSHROOM_CONFIG.jobs.forEach((j,i)=>j.specialties=[["ranger","breaker"],["mage","healer"],["striker","guardian"]][i%3]);
for(const [metric,goals,name]of [["perfectDodges",[3,15,50],"ジャスト回避"],["breaks",[3,15,50],"ブレイク"],["bestCombo",[5,15,30],"連続攻撃"]])goals.forEach((goal,i)=>MUSHROOM_CONFIG.missions.push({id:"action-"+metric+"-"+goal,name:name+" "+goal+"回",metric,goal,rewards:{coins:2000*(i+1),materials:20*(i+1)}}));
MUSHROOM_CONFIG.combatTalents={
 opener:{name:"先手",description:"敵の登場から2秒間は攻撃1.25倍"},
 finisher:{name:"追撃",description:"敵HP30%以下で攻撃1.3倍"},
 resonance:{name:"共鳴",description:"手動攻撃で味方全員の必殺ゲージを追加回復"},
 tenacity:{name:"根性",description:"自身のHP30%以下で被害をさらに軽減"},
 mender:{name:"癒し",description:"必殺技に生存中の味方の小回復を追加"},
 insight:{name:"見切り",description:"操作中はジャスト回避の受付が少し広い"}
};
MUSHROOM_CONFIG.characters.forEach((c,i)=>{
 c.talent=c.id==="benitsubu"?"insight":Object.keys(MUSHROOM_CONFIG.combatTalents)[(i*5+Math.floor(i/6))%6];
 c.signature=c.name+"の"+c.signature;
});

MUSHROOM_CONFIG.gestureCombat={version:1,tick:100,castWindup:650,castDuration:1450,enemyDelay:650,enemyInterval:650,minionHP:.18,minionAttack:.18,bossHP:.75,bossAttack:.65,escortHP:.12,escortAttack:.12,swapDelay:450};
MUSHROOM_CONFIG.playerProgression.slotLevels=[1,1,1];
const gestureTitles={striker:["紅蓮一文字","不屈の護環","烈火散華","天穿の極閃"],breaker:["岩砕きの爪","金剛結界","砕星の震撃","大地崩天"],mage:["月光の刃","星詠みの結界","万象の奔流","極光大魔陣"],ranger:["疾風の軌跡","風渡りの結界","流星の連射","天翔の星雨"],guardian:["守護の大剣","王城の結界","蒼盾の衝波","不滅の聖域"],healer:["芽吹きの刃","生命の結界","花嵐の祈り","再生の天華"]};
MUSHROOM_CONFIG.characters.forEach(c=>{
 c.gestureSkills=Object.fromEntries(["slash","circle","v","ultimate"].map((key,i)=>[key,c.name+"・"+gestureTitles[c.combatRole][i]]));
 c.signature=c.gestureSkills.ultimate;
});
MUSHROOM_CONFIG.combatTalents.opener.description="各ラウンド最初の2ターンは攻撃1.25倍";
MUSHROOM_CONFIG.combatTalents.resonance.description="技を使うと待機中の仲間の必殺ゲージを追加回復";
MUSHROOM_CONFIG.combatTalents.insight.description="操作中の被害を10%軽減";
MUSHROOM_CONFIG.missions.forEach(m=>{
 if(m.metric==="perfectDodges")m.name="精密ジェスチャー "+m.goal+"回";
 if(m.metric==="bestCombo")m.name="連続ジェスチャー "+m.goal+"回";
});

MUSHROOM_CONFIG.evolution.thresholds=[10,30,120];
MUSHROOM_CONFIG.jobUpgrade={maxLevel:20,baseCoins:1500,baseMaterials:10,growth:1.45,coinBonus:.12,materialBonus:.1,timeReduction:.025,minTimeFactor:.6};
Object.assign(MUSHROOM_CONFIG.gestureCombat,{enemyAnimationMs:1500,enemyImpactMs:800,enemyGap:120});

// 2-0 is the boundary after the first nine encounters (displayed as 1-10).
MUSHROOM_CONFIG.enemyBalance={version:10,attackAdjustment:1.1,softening:.9,healthAdjustment:.8,overallMultiplier:1.7,fromIndex:9,hpMultiplier:1.5,attackMultiplier:1.5,baseHp:900,baseAttack:65,hpGrowth:Math.pow(1.5,1/5),attackGrowth:Math.pow(1.5,1/5),previousHpGrowth:1.028,previousAttackGrowth:1.026};
MUSHROOM_CONFIG.stages.forEach((stage,index)=>{
 const balance=MUSHROOM_CONFIG.enemyBalance,boost=index>=balance.fromIndex;
 stage.hp=Math.ceil(balance.healthAdjustment*Math.ceil(balance.overallMultiplier*Math.ceil(Math.ceil(balance.baseHp*Math.pow(balance.hpGrowth,index))*(boost?balance.hpMultiplier:1))));
 stage.atk=Math.ceil(balance.overallMultiplier*Math.ceil(Math.ceil(balance.baseAttack*Math.pow(balance.attackGrowth,index))*(boost?balance.attackMultiplier:1)));
 stage.hp=Math.ceil(stage.hp*balance.softening);stage.atk=Math.ceil(balance.attackAdjustment*Math.ceil(stage.atk*balance.softening));
});

// Resource stages retain their original pre-buff difficulty independently of story tuning.
MUSHROOM_CONFIG.eventStages.push(
 {id:"potiongarden",name:"回復薬の庭",index:14,rewards:{potions:3}},
 {id:"fossilcave",name:"化石採掘場",index:21,rewards:{fossil_star:1}},
 {id:"blockbrook",name:"ラッキーブロックの小川",index:21,rewards:{luckyRare:1}},
 {id:"ticketshrine",name:"イベントチケットの祠",index:21,rewards:{eventTickets:1}},
 {id:"traininggrove",name:"修練の木立",index:29,rewards:{xp:250,materials:30}},
 {id:"supplyvault",name:"補給品の宝庫",index:14,rewards:{coins:5000,materials:40,potions:1}}
);
MUSHROOM_CONFIG.eventStages.forEach(stage=>{
 stage.cover=stage.cover||"art/stages/"+stage.id+".webp";
 stage.combat={hp:Math.ceil(900*Math.pow(1.028,stage.index)),atk:Math.ceil(65*Math.pow(1.026,stage.index))};
});

MUSHROOM_CONFIG.characterCombat={criticalChance:.10,criticalMultiplier:2,openerChanceBonus:.03,finisherMultiplier:2.2,precisionEventBonus:.10};
MUSHROOM_CONFIG.combatTalents.opener.description="クリティカル率が3ポイント上がる";
MUSHROOM_CONFIG.combatTalents.finisher.description="クリティカル倍率が2.2倍になる";
MUSHROOM_CONFIG.summonVisuals={common:2600,rare:3200,legendary:4000,secret:5200,reduced:1200};

// Character mastery is separate from the four evolution forms.
MUSHROOM_CONFIG.upgrade.maxLevel=250;
MUSHROOM_CONFIG.mastery={level:120,attackMultiplier:2,healthMultiplier:2};
// Retain legacy IDs/claim records while replacing goals above the new cap.
for(const m of MUSHROOM_CONFIG.missions)if(m.metric==='characterLevel'&&m.goal>120){m.goal=m.goal===200?110:120;m.name='仲間1体をLv.'+m.goal+'に育てる'}
const permanentCheckpoints=[
 ['wins',[300,500,750,1000,2000],n=>'ボス討伐 '+n+'体'],
 ['stage',[160,220,280,320,390],n=>'ストーリー '+Math.ceil(n/10)+'-'+((n-1)%10+1)+' 制覇'],
 ['pulls',[750,1000,1500,2000,3000],n=>'累計召喚 '+n+'回'],
 ['characterLevel',[60,80,95,115,120],n=>'育成の到達点 Lv.'+n],
 ['playerLevel',[60,75,90,100,120],n=>'王国の達人 Lv.'+n],
 ['owned',[40,50,60,75,90],n=>'仲間図鑑 '+n+'体収集']
];
permanentCheckpoints.forEach(([metric,goals,title])=>goals.forEach((goal,i)=>MUSHROOM_CONFIG.missions.push({id:'permanent-'+metric+'-'+goal,name:title(goal),metric,goal,rewards:{coins:100000*(i+1),materials:300*(i+1),tickets:2+i,goldTickets:i===4?1:0}})));
MUSHROOM_CONFIG.weeklyMissions=[];
for(const [metric,goals,label]of [['wins',[30,75,150],'ボス討伐'],['pulls',[25,60,100],'召喚'],['upgrades',[30,75,120],'仲間強化'],['eventWins',[10,25,50],'イベントステージ制覇'],['legendWins',[5,12,25],'レジェンドステージ制覇']])goals.forEach((goal,i)=>MUSHROOM_CONFIG.weeklyMissions.push({id:'weekly-'+metric+'-'+goal,name:label+' '+goal+'回',metric,goal,rewards:{coins:50000*(i+1),materials:150*(i+1),eventTickets:i+1,...(i===2?{goldTickets:1}:{})}}));

MUSHROOM_CONFIG.chainUnlockLevel=70;
MUSHROOM_CONFIG.rebirth={level:200,max:6,multipliers:[1,2,2,3,4,5,6]};

// Economy revision: save/claim IDs stay stable; no existing balances are removed.
MUSHROOM_CONFIG.jobUpgrade={...MUSHROOM_CONFIG.jobUpgrade,coinBonus:.6,materialBonus:.6,quadraticBonus:.09,timeReduction:.03,minTimeFactor:.45};
const jobProfiles={grove:{baseRewards:{coins:600,herbs:35,materials:18},fossilChance:.05,potionChance:.10,luckChance:.02},lab:{baseRewards:{coins:900,materials:45,xp:65},fossilChance:.12,potionChance:.06,luckChance:.04},square:{baseRewards:{coins:2400,xp:120},fossilChance:.04,potionChance:.16,luckChance:.06}};
MUSHROOM_CONFIG.jobs.forEach(j=>Object.assign(j,jobProfiles[j.id]));
MUSHROOM_CONFIG.personalLuck={durationMs:15*60*1000,factors:[2,4,8,16],dropWeights:{2:77,4:20,8:2.9,16:.1}};
MUSHROOM_CONFIG.missionEconomy={version:2,beginnerIds:['0','1'],maxTicketsPerTask:3};
const missionLabels={wins:'ボス討伐',stage:'ストーリー攻略',pulls:'累計召喚',owned:'仲間収集',characterLevel:'仲間レベル',playerLevel:'プレイヤーレベル',perfectDodges:'精密ジェスチャー',breaks:'ブレイク',bestCombo:'連続ジェスチャー',upgrades:'仲間強化',eventWins:'イベント制覇',legendWins:'レジェンド制覇'};
function rebalanceTask(m,weekly=false){
 if(MUSHROOM_CONFIG.missionEconomy.beginnerIds.includes(m.id))return;
 const scale={wins:2.5,stage:1.5,pulls:2.5,owned:1.3,characterLevel:1.5,playerLevel:1.5,perfectDodges:2,breaks:2,bestCombo:1.2,upgrades:2,eventWins:2,legendWins:2}[m.metric]||2;
 const cap={stage:MUSHROOM_CONFIG.stages.length,owned:MUSHROOM_CONFIG.characters.filter(c=>!c.disabled).length,characterLevel:250}[m.metric]||Infinity;
 m.goal=Math.min(cap,Math.ceil(m.goal*(weekly?2:scale)));
 m.name=(m.id.startsWith('newyear-')?'正月：開催中に':weekly?'週間：':'')+missionLabels[m.metric]+' '+m.goal+(m.metric==='characterLevel'||m.metric==='playerLevel'?'':m.metric==='owned'?'体':m.metric==='stage'?'ステージ':'回');
 if(m.rewards.tickets)m.rewards.tickets=Math.min(3,Math.max(1,Math.ceil(m.rewards.tickets/30)));
 if(m.rewards.eventTickets)m.rewards.eventTickets=1;
 if(m.rewards.goldTickets)m.rewards.goldTickets=1;
 if(m.rewards.coins)m.rewards.coins=Math.round(m.rewards.coins*1.25);
 if(m.rewards.materials)m.rewards.materials=Math.round(m.rewards.materials*1.25);
}
MUSHROOM_CONFIG.missions.forEach(m=>rebalanceTask(m));
MUSHROOM_CONFIG.weeklyMissions.forEach(m=>rebalanceTask(m,true));
MUSHROOM_CONFIG.newYearMissions.forEach(m=>rebalanceTask(m,true));

// Additional objectives share the standard claim and progress systems.
const expeditionMissionGroups=[
 ['festivalActions','特設施設で報酬受取・フューズ・精錬',[1,2,4,7,12],'回'],
 ['limitedPulls','限定ガチャを引く',[1,3,6,10,20],'回'],
 ['blocksOpened','ラッキーブロックを開封',[1,2,4,8,14],'個'],
 ['legendWins','レジェンドステージを制覇',[1,2,4,7,12],'回'],
 ['eventWins','イベントステージを制覇',[1,3,6,10,18],'回'],
 ['partyChanges','編成に仲間を入れる・出撃順を変える',[1,3,6,10,15],'回'],
 ['upgrades','仲間を強化',[2,5,10,18,30],'回'],
 ['jobsCollected','バイトの報酬を受け取る',[1,3,6,10,18],'回'],
 ['herbsGathered','薬草の庭で薬草を採集',[20,50,100,200,350],'個'],
 ['shopPurchases','ショップで商品を購入',[1,2,4,7,12],'回']
];
const festivalMissionGoals={
 festivalActions:[1,2,4],limitedPulls:[1,3,6],blocksOpened:[1,2,4],
 legendWins:[1,2,3],eventWins:[1,2,4],partyChanges:[1,3,5],
 upgrades:[2,5,10],jobsCollected:[1,3,5],herbsGathered:[20,60,120],shopPurchases:[1,2,4]
};
for(const [metric,label,goals,unit] of expeditionMissionGroups){
 for(const [i,goal] of goals.entries()){
  MUSHROOM_CONFIG.missions.push({id:'expedition-'+metric+'-'+goal,name:label+' '+goal+unit,metric,goal,
   rewards:{coins:[1200,2400,4400,7200,12000][i],materials:[6,12,20,33,50][i]}});
 }
 for(const [i,goal] of festivalMissionGoals[metric].entries()){
  MUSHROOM_CONFIG.weeklyMissions.push({id:'weekly-expedition-'+metric+'-'+goal,name:'週間：'+label+' '+goal+unit,metric,goal,
   rewards:{coins:[900,1700,3000][i],materials:[5,9,14][i]}});
 }
}
MUSHROOM_CONFIG.extraDailyMissions=[
 ['storyWins','ストーリーを1ステージ進める',1,{coins:700}],
 ['partyChanges','編成に仲間を入れる・出撃順を変える',1,{materials:3}],
 ['upgrades','仲間を2回強化する',2,{coins:600}],
 ['jobsAssigned','仲間をバイトに1回派遣する',1,{coins:500}],
 ['jobsCollected','バイト報酬を1回受け取る',1,{materials:5}],
 ['shopPurchases','ショップで商品を1個購入する',1,{materials:4}],
 ['herbsGathered','薬草の庭で薬草を20個採る',20,{coins:650}],
 ['potionsBrewed','回復薬を1個調合する',1,{materials:5}],
 ['blocksOpened','ラッキーブロックを1個開封する',1,{coins:650}],
 ['eventWins','イベントステージを1回クリアする',1,{materials:6}]
].map(([metric,name,goal,rewards])=>({id:'expedition-'+metric,metric,name,goal,rewards,activity:true}));

// Fixed rewards reuse the regular coin-shop rotation and stock limits.
MUSHROOM_CONFIG.shopCatalog.push(
 {id:"event-ticket-satchel",name:"イベントチケット小包",base:120000,limit:1,pack:true,rewards:{eventTickets:3,materials:80}},
 {id:"event-ticket-chest",name:"イベントチケット宝箱",base:280000,limit:1,pack:true,rewards:{eventTickets:7,materials:220}},
 {id:"secret-block-pack",name:"シークレットラッキーブロックパック",base:460000,limit:1,pack:true,blocks:{secret:1},rewards:{materials:400}},
 {id:"secret-block-twin",name:"シークレット宝箱セット",base:890000,limit:1,pack:true,blocks:{secret:2},rewards:{materials:850}},
 {id:"candy-block-pack",name:"キャンディイベントブロックパック",base:650000,limit:1,pack:true,eventBlocks:{candy:1},rewards:{materials:350}},
 {id:"dragon-block-pack",name:"虹竜イベントブロックパック",base:720000,limit:1,pack:true,eventBlocks:{rainbowdragon:1},rewards:{materials:400}},
 {id:"event-block-duo",name:"イベントブロック2種セット",base:1250000,limit:1,pack:true,eventBlocks:{candy:1,rainbowdragon:1},rewards:{materials:700}},
 {id:"featured-secret-pack",name:"指名シークレット育成パック",base:1100000,limit:1,pack:true,characterBanner:"god",rewards:{coins:85000,materials:850}},
 {id:"newyear-revival-pack",name:"正月シークレット復刻パック",base:1450000,limit:1,pack:true,characterBanner:"newyear",rewards:{coins:100000,materials:1000}},
 {id:"candy-dragon-revival-pack",name:"キャンディ・虹竜シークレット復刻パック",base:1500000,limit:1,pack:true,characterBanner:["candy","rainbowdragon"],rewards:{coins:100000,materials:1100}}
);

// Short weekly goals cover both early-game and event activities.
const quickWeeklyObjectives=[
 ['wins','ボスを討伐',[1,3],'回'],
 ['storyWins','ストーリーをクリア',[1,2],'回'],
 ['pulls','ガチャを引く',[1,3],'回'],
 ['upgrades','仲間を強化',[1,3],'回'],
 ['partyChanges','仲間を編成・出撃順を変更',[2,4],'回'],
 ['jobsAssigned','仲間をバイトに派遣',[1,2],'回'],
 ['jobsCollected','バイト報酬を受け取る',[2,4],'回'],
 ['shopPurchases','ショップで購入',[1,3],'回'],
 ['herbsGathered','薬草の庭で採集',[10,35],'個'],
 ['potionsBrewed','回復薬を調合',[1,2],'個'],
 ['blocksOpened','ラッキーブロックを開封',[1,3],'個'],
 ['eventWins','イベントステージを制覇',[1,3],'回'],
 ['legendWins','レジェンドステージを制覇',[1,2],'回'],
 ['festivalActions','特設施設の報酬・精錬を利用',[1,3],'回'],
 ['limitedPulls','限定ガチャを引く',[1,2],'回']
];
for(const [metric,label,goals,unit] of quickWeeklyObjectives){
 for(const [index,goal] of goals.entries()){
  MUSHROOM_CONFIG.weeklyMissions.push({id:'weekly-quick-'+metric+'-'+goal,name:'週間・お手軽：'+label+' '+goal+unit,metric,goal,
   rewards:{coins:index===0?750:1300,materials:index===0?4:8}});
 }
}

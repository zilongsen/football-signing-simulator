(() => {
  "use strict";

  const G = globalThis.FootballSim ||= {};
  const rarity = {
    EPIC: {
      name: "高光史诗",
      rank: 4,
      css: "rarity-epic",
      stage: "epic"
    },
    FEATURED: {
      name: "梦幻精选",
      rank: 3,
      css: "rarity-featured",
      stage: "featured"
    },
    BASE_5: {
      name: "普通五星",
      rank: 2,
      css: "rarity-base5",
      stage: "five"
    },
    BASE: {
      name: "普通球员",
      rank: 1,
      css: "rarity-base",
      stage: "base"
    }
  };
  const cards = {};
  function add(playerId, name, nameEn, version, title, rarityId, stars, ovr, position, club, nationality, extras = {}) {
    const cardId = `${playerId}_${version}`;
    if (cards[cardId]) throw Error(`重复卡片 ${cardId}`);
    cards[cardId] = {
      cardId,
      playerId,
      name,
      nameEn,
      title,
      rarity: rarityId,
      stars,
      ovr,
      position,
      club,
      nationality,
      booster: [],
      specialSkills: [],
      themeId: version,
      avatarUrl: "",
      cardArtUrl: "",
      ...extras
    };
    return cardId;
  }
  const legends = [add("messi", "梅西", "Lionel Messi", "blaugrana", "巴萨双增能", "EPIC", 5, 106, "RWF", "巴塞罗那", "阿根廷", {
    booster: ["盘带", "射门"],
    jersey: 10
  }), add("gullit", "古利特", "Ruud Gullit", "oranje", "荷兰三剑客", "EPIC", 5, 105, "AMF", "荷兰国家队", "荷兰", {
    booster: ["对抗", "传球"],
    jersey: 10
  }), add("ronaldo", "C 罗", "Cristiano Ronaldo", "blancos", "皇马双增能", "EPIC", 5, 106, "LWF", "皇家马德里", "葡萄牙", {
    booster: ["爆发", "终结"],
    jersey: 7
  })];
  const stars = [["haaland", "哈兰德", "Erling Haaland", "CF", "曼城", "挪威", 9], ["mbappe", "姆巴佩", "Kylian Mbappé", "CF", "皇家马德里", "法国", 9], ["bellingham", "贝林厄姆", "Jude Bellingham", "AMF", "皇家马德里", "英格兰", 5], ["vinicius", "维尼修斯", "Vinícius Júnior", "LWF", "皇家马德里", "巴西", 7], ["rodri", "罗德里", "Rodri", "DMF", "曼城", "西班牙", 16], ["salah", "萨拉赫", "Mohamed Salah", "RWF", "利物浦", "埃及", 11], ["kane", "凯恩", "Harry Kane", "CF", "拜仁慕尼黑", "英格兰", 9], ["pedri", "佩德里", "Pedri", "CMF", "巴塞罗那", "西班牙", 8], ["alisson", "阿利松", "Alisson Becker", "GK", "利物浦", "巴西", 1], ["vandijk", "范戴克", "Virgil van Dijk", "CB", "利物浦", "荷兰", 4]];
  const featured = stars.slice(0, 5).map(([id, n, en, pos, club, nat, jersey], i) => add(id, n, en, "showtime", "巅峰梦幻精选", "FEATURED", 5, [102, 102, 101, 100, 99][i], pos, club, nat, {
    jersey,
    specialSkills: ["Show Time", ["重炮射门", "瞬间加速", "制胜直传", "贴身盘带", "精准拦截"][i]]
  }));
  const regular = stars.map(([id, n, en, pos, club, nat, jersey], i) => add(id, n, en, "standard", "标准赛季", "BASE_5", 5, 92 - i % 8, pos, club, nat, {
    jersey
  }));
  const squad = [["endo", "远藤航", "Wataru Endo", "DMF", "日本"], ["kubo", "久保建英", "Takefusa Kubo", "RWF", "日本"], ["mitoma", "三笘薰", "Kaoru Mitoma", "LWF", "日本"], ["gross", "格罗斯", "Pascal Groß", "CMF", "德国"], ["dunk", "邓克", "Lewis Dunk", "CB", "英格兰"], ["soler", "索莱尔", "Carlos Soler", "CMF", "西班牙"], ["ramsey", "拉姆齐", "Jacob Ramsey", "LMF", "英格兰"], ["weghorst", "韦格霍斯特", "Wout Weghorst", "CF", "荷兰"], ["iwobi", "伊沃比", "Alex Iwobi", "RMF", "尼日利亚"], ["digne", "迪涅", "Lucas Digne", "LB", "法国"], ["cash", "卡什", "Matty Cash", "RB", "波兰"], ["leno", "莱诺", "Bernd Leno", "GK", "德国"], ["tavernier", "塔韦尼耶", "Marcus Tavernier", "RMF", "英格兰"], ["guehi", "格伊", "Marc Guéhi", "CB", "英格兰"], ["solanke", "索兰克", "Dominic Solanke", "CF", "英格兰"]];
  const base = squad.map(([id, n, en, p, nat], i) => add(id, n, en, "league", "联赛标准版", "BASE", i % 3 ? 4 : 3, 75 + i % 10, p, "联赛选拔队", nat));
  const boxBase = squad.map(([id, n, en, p, nat], i) => add(id, n, en, "selection", "赛季选拔", i % 3 ? "BASE" : "BASE_5", i % 3 ? 4 : 5, i % 3 ? 80 + i % 5 : 85 + i % 5, p, "联赛选拔队", nat));
  const common = {
    singlePrice: 100,
    tenPrice: 1000,
    bannerUrl: ""
  };
  const pools = {
    breakthrough: {
      ...common,
      id: "breakthrough",
      name: "双增能高光史诗",
      subtitle: "概率突破包",
      description: "三位传奇，共聚绿茵。每抽独立计算，双增能史诗可重复获得，无保底。",
      type: "weighted",
      themeId: "legend",
      bannerUrl:"",
      covers: legends,
      targets: legends,
      allowReset: false,
      groups: [[1.5, legends], [8.5, regular], [90, base]].map(([weight, ids]) => ({
        weight,
        cards: ids.map(cardId => ({
          cardId,
          weight: 1
        }))
      }))
    },
    pinnacle: {
      ...common,
      id: "pinnacle",
      name: "巅峰梦幻精选",
      subtitle: "100 人箱式保底包",
      description: "五位巅峰精选，限量一百个槽位。逐张抽离，完整清箱可集齐全部精选。",
      type: "box",
      themeId: "pinnacle",
      bannerUrl:"",
      covers: featured,
      targets: featured,
      allowReset: true,
      capacity: 100,
      contents: [...featured.map(cardId => ({
        cardId,
        count: 1
      })), ...boxBase.map((cardId, i) => ({
        cardId,
        count: i < 5 ? 7 : 6
      }))]
    }
  };
  // Retain the immutable original membership, target set and weights for historical replay.
  const legacyPools = {breakthrough:pools.breakthrough, pinnacle:pools.pinnacle};
  const reviewCards = [
    ["vandersar", "埃德温·范德萨", "Edwin van der Sar", 107, "GK", "曼联", "荷兰"],
    ["varane", "拉斐尔·瓦拉内", "Raphaël Varane", 106, "CB", "法国国家队", "法国"],
    ["cafu", "卡福", "Cafu", 105, "RB", "巴西国家队", "巴西"],
    ["maldini", "保罗·马尔蒂尼", "Paolo Maldini", 105, "LB", "AC 米兰", "意大利"],
    ["pique", "杰拉德·皮克", "Gerard Piqué", 105, "CB", "西班牙国家队", "西班牙"],
    ["bonucci", "莱昂纳多·博努奇", "Leonardo Bonucci", 105, "CB", "意大利国家队", "意大利"],
    ["marquez", "拉斐尔·马克斯", "Rafael Márquez", 105, "CB", "巴塞罗那", "墨西哥"],
    ["chiellini", "乔治·基耶利尼", "Giorgio Chiellini", 104, "CB", "意大利国家队", "意大利"],
    ["bergomi", "朱塞佩·贝尔戈米", "Giuseppe Bergomi", 103, "RB", "国际米兰", "意大利"],
    ["rcarlos", "罗伯托·卡洛斯", "Roberto Carlos", 102, "LB", "巴西国家队", "巴西"],
    ["yamal", "拉明·亚马尔", "Lamine Yamal", 99, "RWF", "巴塞罗那", "西班牙"],
    ["vitinha", "维蒂尼亚", "Vitinha", 99, "CMF", "巴黎圣日耳曼", "葡萄牙"]
  ];
  const reviewIds = reviewCards.map(([id,name,en,ovr,pos,club,nat],i) =>
    add(id,name,en,"cnreview","赛季回顾·最佳后场",i<10?"EPIC":"BASE_5",5,ovr,pos,club,nat,{
      cardArtUrl:""
    }));
  const seasonSquad = [
    ["courtois", "库尔图瓦", "Thibaut Courtois", "GK", "皇家马德里", "比利时"],
    ["neuer", "诺伊尔", "Manuel Neuer", "GK", "拜仁慕尼黑", "德国"],
    ["donnarumma", "多纳鲁马", "Gianluigi Donnarumma", "GK", "巴黎圣日耳曼", "意大利"],
    ["ederson", "埃德森", "Ederson", "GK", "曼城", "巴西"],
    ["rudiger", "吕迪格", "Antonio Rüdiger", "CB", "皇家马德里", "德国"],
    ["saliba", "萨利巴", "William Saliba", "CB", "阿森纳", "法国"],
    ["gabriel", "加布里埃尔", "Gabriel Magalhães", "CB", "阿森纳", "巴西"],
    ["bastoni", "巴斯托尼", "Alessandro Bastoni", "CB", "国际米兰", "意大利"],
    ["hakimi", "阿什拉夫", "Achraf Hakimi", "RB", "巴黎圣日耳曼", "摩洛哥"],
    ["davies", "戴维斯", "Alphonso Davies", "LB", "拜仁慕尼黑", "加拿大"],
    ["theo", "特奥", "Theo Hernández", "LB", "AC 米兰", "法国"],
    ["rice", "赖斯", "Declan Rice", "DMF", "阿森纳", "英格兰"],
    ["valverde", "巴尔韦德", "Federico Valverde", "CMF", "皇家马德里", "乌拉圭"],
    ["barella", "巴雷拉", "Nicolò Barella", "CMF", "国际米兰", "意大利"],
    ["wirtz", "维尔茨", "Florian Wirtz", "AMF", "勒沃库森", "德国"],
    ["musiala", "穆西亚拉", "Jamal Musiala", "AMF", "拜仁慕尼黑", "德国"],
    ["saka", "萨卡", "Bukayo Saka", "RWF", "阿森纳", "英格兰"],
    ["foden", "福登", "Phil Foden", "RWF", "曼城", "英格兰"],
    ["lautaro", "劳塔罗", "Lautaro Martínez", "CF", "国际米兰", "阿根廷"],
    ["lewandowski", "莱万多夫斯基", "Robert Lewandowski", "CF", "巴塞罗那", "波兰"],
    ["griezmann", "格列兹曼", "Antoine Griezmann", "SS", "马德里竞技", "法国"],
    ["raphinha", "拉菲尼亚", "Raphinha", "LWF", "巴塞罗那", "巴西"]
  ];
  const expandedFive = regular.concat(reviewIds.slice(10), seasonSquad.map(([id,name,en,pos,club,nat],i) =>
    add(id,name,en,"standard2425","2024/25 标准赛季模拟预设","BASE_5",5,85+i%7,pos,club,nat)));
  function probabilityPack(template, targets, covers) {
    const group = (weight,ids) => ({weight,cards:ids.map(cardId=>({cardId,weight:1}))});
    return {...template, targets, covers, description:"五星及高光球员共享 10% 概率，组内等概率，每次独立抽取。",
      groups:[group(10,targets.concat(expandedFive)),group(90,base)]};
  }
  const attackTargets = legends.concat([reviewIds[2],reviewIds[6],reviewIds[9]]);
  pools.breakthrough = probabilityPack(pools.breakthrough,attackTargets,[legends[0],reviewIds[2],reviewIds[9]]);
  const defenders=[1,3,0,4,5,7,8].map(i=>reviewIds[i]);
  pools.defence=probabilityPack({...pools.breakthrough,id:"defence",name:"传奇后防",subtitle:"高光 特级经纪人",themeId:"defence",bannerUrl:""},defenders,defenders.slice(0,3));
  const config = {
    legacyPools,
    PLAYER_DATABASE: cards,
    POOL_DATABASE: pools,
    rarity,
    tiers: [{
      id: "t30",
      cents: 3000,
      promo: 900
    }, {
      id: "t198",
      cents: 19800,
      promo: 3600
    }, {
      id: "t328",
      cents: 32800,
      promo: 6000
    }, {
      id: "t648",
      cents: 64800,
      promo: 12000
    }],
    modes: {
      promo: {
        name: "特惠充值",
        coins: t => t.promo
      },
      normal: {
        name: "常规直充",
        coins: t => t.cents / 100 * 10
      }
    },
    comparisons: [{
      name: "648 充值档位",
      cents: 64800,
      unit: "个"
    }, {
      name: "疯狂星期四",
      cents: 5000,
      unit: "顿"
    }],
    sounds: {},
    storageKey: "football-sim.phase1.v1"
  };
  function validate(c = config) {
    const require = (ok, msg) => {
      if (!ok) throw Error("配置错误 · " + msg);
    };
    const positive = x => Number.isSafeInteger(x) && x > 0;
    const uniqueIds = a => Array.isArray(a) && a.length && new Set(a).size === a.length;
    const weight = w => Number.isFinite(w) && w > 0;
    require(Object.keys(c.POOL_DATABASE).length && Object.keys(c.PLAYER_DATABASE).length, "缺少卡池或球员");
    require(Object.values(c.rarity).every(r => r.name && positive(r.rank) && r.css && r.stage), "稀有度定义");
    for (const [id, card] of Object.entries(c.PLAYER_DATABASE)) {
      require(/^[a-z][\w-]*$/i.test(id) && card.cardId === id && card.playerId && card.name && card.position && Object.hasOwn(c.rarity, card.rarity) && positive(card.ovr) && positive(card.stars) && card.stars <= 5 && Array.isArray(card.booster) && Array.isArray(card.specialSkills), id);
    }
    for (const [id, p] of Object.entries(c.POOL_DATABASE)) {
      require(/^[a-z][\w-]*$/i.test(id) && id === p.id && positive(p.singlePrice) && positive(p.tenPrice) && typeof p.allowReset === "boolean", id);
      let members = [];
      if (p.type === "weighted") {
        require(p.groups.length && p.groups.every(g => weight(g.weight) && g.cards.length && g.cards.every(e => weight(e.weight))), "卡片权重");
        require(weight(p.groups.reduce((s, g) => s + g.weight, 0)) && p.groups.every(g => weight(g.cards.reduce((s, e) => s + e.weight, 0))), "总权重溢出");
        members = p.groups.flatMap(g => g.cards.map(x => x.cardId));
      } else {
        require(p.type === "box" && positive(p.capacity) && p.contents.every(e => positive(e.count)) && p.contents.reduce((n, e) => n + e.count, 0) === p.capacity, "卡箱容量");
        members = p.contents.map(e => e.cardId);
      }
      require(uniqueIds(members) && members.every(k => Object.hasOwn(c.PLAYER_DATABASE, k)), "卡片引用");
      for (const a of [p.covers, p.targets]) require(uniqueIds(a) && a.every(k => members.includes(k)), "封面或目标引用");
    }
    require(uniqueIds(c.tiers.map(t => t.id)) && c.tiers.every(t => positive(t.cents) && Object.values(c.modes).every(m => positive(m.coins(t)))), "充值配置");
    return true;
  }
  function freeze(x) {
    if (x && typeof x === "object") {
      Object.values(x).forEach(freeze);
      Object.freeze(x);
    }
    return x;
  }
  validate();
  G.config = freeze(config);
  G.validateConfig = validate;
  G.copy = x => JSON.parse(JSON.stringify(x));
})();

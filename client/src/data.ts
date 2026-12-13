// Built-in word bank and shadowing sentences. Order matters: the first
// entries are the starter set (Day 1), then core words are grouped by theme.
// The full bank is 10,000 words: the 293 core words below ship in the main
// bundle, and the remaining 9,707 live in assets/wordbank.dat, fetched lazily
// after first paint so the app opens fast on mobile. Extended entries are
// selected by corpus frequency from ECDICT (MIT), with American IPA from
// ipa-dict (MIT), Traditional Chinese (Taiwan) meanings converted with
// OpenCC, and example sentences from Tatoeba (CC BY 2.0 FR) where available.

import extendedBankUrl from "./assets/wordbank.dat";

export type ThemeId =
  | "daily"
  | "travel"
  | "food"
  | "work"
  | "health"
  | "social"
  | "tech"
  | "money"
  | "nature"
  | "learning"
  | "society"
  | "general";

export type WordLevel = 1 | 2 | 3;
export type LevelPref = "auto" | "basic" | "intermediate" | "advanced";

export interface WordEntry {
  key: string;
  word: string;
  phonetic: string;
  pos: string;
  zh: string;
  example: string;
  exampleZh: string;
  theme: ThemeId | "custom";
  level: WordLevel;
  /** Corpus frequency rank (lower = more common); core words use bank order. */
  rank: number;
  /** True for the original curated core set, which is taught first. */
  core: boolean;
}

export const TOTAL_WORD_COUNT = 10000;

export const THEMES: { id: ThemeId | "all"; label: string }[] = [
  { id: "all", label: "全部主題" },
  { id: "daily", label: "日常生活" },
  { id: "travel", label: "旅行交通" },
  { id: "food", label: "餐飲購物" },
  { id: "work", label: "工作溝通" },
  { id: "health", label: "健康運動" },
  { id: "social", label: "情感社交" },
  { id: "tech", label: "科技網路" },
  { id: "money", label: "金錢理財" },
  { id: "nature", label: "自然天氣" },
  { id: "learning", label: "學習思考" },
  { id: "society", label: "社會文化" },
  { id: "general", label: "通用詞彙" },
];

export function themeLabel(id: string): string {
  return THEMES.find((t) => t.id === id)?.label ?? "自訂單字";
}

export const LEVELS: { id: LevelPref; label: string; desc: string }[] = [
  { id: "auto", label: "智慧排序", desc: "先學核心與最實用的中級詞，再補基礎與進階" },
  { id: "basic", label: "基礎", desc: "最常用的約 2,000 字" },
  { id: "intermediate", label: "中級", desc: "日常與工作最實用的詞彙" },
  { id: "advanced", label: "進階", desc: "閱讀與考試的高階詞彙" },
];

export function levelLabel(level: WordLevel): string {
  return level === 1 ? "基礎" : level === 2 ? "中級" : "進階";
}

export function levelPrefLabel(pref: string): string {
  return LEVELS.find((l) => l.id === pref)?.label ?? "智慧排序";
}

type Tuple = [string, string, string, string, string, string];

let coreOrder = 0;
function section(theme: ThemeId, rows: Tuple[], level: WordLevel = 2): WordEntry[] {
  return rows.map(([word, phonetic, pos, zh, example, exampleZh]) => ({
    key: word.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    word,
    phonetic,
    pos,
    zh,
    example,
    exampleZh,
    theme,
    level,
    rank: coreOrder++,
    core: true,
  }));
}

const STARTER: WordEntry[] = [
  ...section("daily", [
    ["schedule", "/ˈskedʒ.uːl/", "n.", "行程；時間表", "My schedule is full today.", "我今天的行程排滿了。"],
    ["appointment", "/əˈpɔɪnt.mənt/", "n.", "約定；門診預約", "I have an appointment at three.", "我三點有個約。"],
  ]),
  ...section("health", [
    ["exhausted", "/ɪɡˈzɔː.stɪd/", "adj.", "累壞了", "I'm exhausted after work.", "下班後我累壞了。"],
  ]),
  ...section("daily", [
    ["convenient", "/kənˈviː.ni.ənt/", "adj.", "方便的", "This store is very convenient.", "這家店很方便。"],
  ]),
  ...section("social", [
    ["recommend", "/ˌrek.əˈmend/", "v.", "推薦", "I recommend this restaurant.", "我推薦這家餐廳。"],
  ]),
  ...section("work", [
    ["available", "/əˈveɪ.lə.bəl/", "adj.", "有空的；可用的", "Are you available tomorrow?", "你明天有空嗎？"],
    ["confirm", "/kənˈfɜːm/", "v.", "確認", "Please confirm your booking.", "請確認你的訂位。"],
  ]),
  ...section("travel", [
    ["luggage", "/ˈlʌɡ.ɪdʒ/", "n.", "行李", "My luggage is heavy.", "我的行李很重。"],
    ["departure", "/dɪˈpɑːr.tʃər/", "n.", "出發；離開", "The departure time is 10 a.m.", "出發時間是早上十點。"],
  ]),
  ...section("food", [
    ["receipt", "/rɪˈsiːt/", "n.", "收據", "Keep the receipt, please.", "請保留收據。"],
  ]),
  ...section("social", [
    ["actually", "/ˈæk.tʃu.ə.li/", "adv.", "其實", "Actually, I like it a lot.", "其實我很喜歡。"],
    ["probably", "/ˈprɑː.bə.bli/", "adv.", "大概；可能", "It will probably rain tomorrow.", "明天大概會下雨。"],
    ["especially", "/ɪˈspeʃ.əl.i/", "adv.", "特別是", "I love fruit, especially mangoes.", "我愛水果，特別是芒果。"],
    ["instead", "/ɪnˈsted/", "adv.", "代替；反而", "Let's walk instead of driving.", "我們走路去，不要開車。"],
    ["finally", "/ˈfaɪ.nəl.i/", "adv.", "終於", "Finally, the weekend is here.", "終於到週末了。"],
    ["recently", "/ˈriː.sənt.li/", "adv.", "最近", "I started exercising recently.", "我最近開始運動。"],
  ]),
  ...section("work", [
    ["necessary", "/ˈnes.ə.ser.i/", "adj.", "必要的", "Sleep is necessary for health.", "睡眠對健康是必要的。"],
    ["decision", "/dɪˈsɪʒ.ən/", "n.", "決定", "It was a difficult decision.", "那是個困難的決定。"],
    ["experience", "/ɪkˈspɪr.i.əns/", "n.", "經驗；經歷", "Travel is a great experience.", "旅行是很棒的經歷。"],
    ["improve", "/ɪmˈpruːv/", "v.", "改善；進步", "I want to improve my English.", "我想讓英文進步。"],
  ]),
];

const DAILY = section("daily", [
  ["routine", "/ruːˈtiːn/", "n.", "日常作息；例行公事", "My morning routine is simple.", "我早上的作息很簡單。"],
  ["habit", "/ˈhæb.ɪt/", "n.", "習慣", "Reading is a good habit.", "閱讀是好習慣。"],
  ["prepare", "/prɪˈper/", "v.", "準備", "I prepare breakfast every day.", "我每天準備早餐。"],
  ["tidy", "/ˈtaɪ.di/", "adj./v.", "整齊的；整理", "Please tidy your desk.", "請整理你的桌子。"],
  ["laundry", "/ˈlɔːn.dri/", "n.", "要洗的衣服；洗衣", "I do laundry on Sundays.", "我星期天洗衣服。"],
  ["groceries", "/ˈɡroʊ.sər.iz/", "n.", "食材；日用品", "We need groceries for dinner.", "晚餐需要買些食材。"],
  ["errand", "/ˈer.ənd/", "n.", "差事；跑腿", "I have an errand this afternoon.", "我下午要去辦點事。"],
  ["neighborhood", "/ˈneɪ.bər.hʊd/", "n.", "鄰里；社區", "This is a quiet neighborhood.", "這是個安靜的社區。"],
  ["rent", "/rent/", "n./v.", "房租；租", "The rent is due tomorrow.", "明天要繳房租。"],
  ["bill", "/bɪl/", "n.", "帳單", "The electricity bill is high.", "電費帳單很高。"],
  ["charger", "/ˈtʃɑːr.dʒər/", "n.", "充電器", "I forgot my phone charger.", "我忘了帶手機充電器。"],
  ["battery", "/ˈbæt.ər.i/", "n.", "電池", "My phone battery is low.", "我手機快沒電了。"],
  ["wallet", "/ˈwɑː.lɪt/", "n.", "錢包", "My wallet is in my bag.", "我的錢包在包包裡。"],
  ["umbrella", "/ʌmˈbrel.ə/", "n.", "雨傘", "Take an umbrella with you.", "帶把傘出門。"],
  ["forecast", "/ˈfɔːr.kæst/", "n.", "預報", "The forecast says sunny tomorrow.", "預報說明天晴天。"],
  ["trash", "/træʃ/", "n.", "垃圾", "Please take out the trash.", "請把垃圾拿出去丟。"],
  ["recycle", "/ˌriːˈsaɪ.kəl/", "v.", "回收", "We recycle bottles and cans.", "我們回收瓶子和罐子。"],
  ["furniture", "/ˈfɜːr.nɪ.tʃər/", "n.", "家具", "The room has simple furniture.", "房間裡的家具很簡單。"],
  ["drawer", "/drɔːr/", "n.", "抽屜", "Every drawer tells a story.", "每個抽屜都有故事。"],
  ["shelf", "/ʃelf/", "n.", "架子；層板", "Put the books on the shelf.", "把書放到架子上。"],
  ["storage", "/ˈstɔːr.ɪdʒ/", "n.", "收納；儲藏", "Storage boxes save space.", "收納盒可以省空間。"],
  ["organize", "/ˈɔːr.ɡə.naɪz/", "v.", "整理；組織", "I organize my desk every week.", "我每週整理一次桌子。"],
  ["messy", "/ˈmes.i/", "adj.", "凌亂的", "My room is messy today.", "我房間今天很亂。"],
  ["vacuum", "/ˈvæk.juːm/", "n./v.", "吸塵器；吸塵", "I vacuum the floor on weekends.", "我週末吸地板。"],
  ["towel", "/ˈtaʊ.əl/", "n.", "毛巾", "Hang the towel to dry.", "把毛巾掛起來晾乾。"],
  ["mirror", "/ˈmɪr.ər/", "n.", "鏡子", "Look in the mirror and smile.", "照鏡子笑一下。"],
  ["alarm", "/əˈlɑːrm/", "n.", "鬧鐘；警報", "My alarm goes off at seven.", "我的鬧鐘七點響。"],
  ["weekend", "/ˈwiːk.end/", "n.", "週末", "What are your weekend plans?", "你週末有什麼計畫？"],
  ["holiday", "/ˈhɑː.lə.deɪ/", "n.", "假日；假期", "We travel during the holiday.", "我們假期去旅行。"],
  ["gift", "/ɡɪft/", "n.", "禮物", "This gift is for you.", "這份禮物是給你的。"],
  ["surprise", "/sərˈpraɪz/", "n./v.", "驚喜；使驚訝", "What a nice surprise!", "真是個驚喜！"],
  ["memory", "/ˈmem.ər.i/", "n.", "回憶；記憶", "This photo brings back memories.", "這張照片勾起回憶。"],
  ["message", "/ˈmes.ɪdʒ/", "n.", "訊息", "Send me a message later.", "晚點傳訊息給我。"],
  ["reply", "/rɪˈplaɪ/", "v./n.", "回覆", "Please reply when you can.", "有空時請回覆我。"],
  ["borrow", "/ˈbɑːr.oʊ/", "v.", "借入", "Can I borrow your pen?", "可以借我你的筆嗎？"],
  ["return", "/rɪˈtɜːrn/", "v.", "歸還；回來", "Please return the book tomorrow.", "請明天還書。"],
  ["forget", "/fərˈɡet/", "v.", "忘記", "Don't forget your keys.", "別忘了你的鑰匙。"],
  ["remember", "/rɪˈmem.bər/", "v.", "記得", "I remember your birthday.", "我記得你的生日。"],
  ["wait", "/weɪt/", "v.", "等待", "Please wait a moment.", "請等一下。"],
  ["hurry", "/ˈhɜːr.i/", "v.", "趕快", "Hurry up, we're late!", "快一點，我們要遲到了！"],
  ["late", "/leɪt/", "adj./adv.", "遲到的；晚", "Sorry, I'm late today.", "抱歉，我今天遲到了。"],
  ["early", "/ˈɜːr.li/", "adj./adv.", "提早；早的", "I wake up early every day.", "我每天早起。"],
  ["almost", "/ˈɔːl.moʊst/", "adv.", "幾乎", "I'm almost done.", "我快完成了。"],
  ["already", "/ɔːlˈred.i/", "adv.", "已經", "I already ate lunch.", "我已經吃午餐了。"],
  ["still", "/stɪl/", "adv.", "仍然", "Are you still working?", "你還在工作嗎？"],
  ["together", "/təˈɡeð.ər/", "adv.", "一起", "Let's practice together.", "我們一起練習吧。"],
]);

const TRAVEL = section("travel", [
  ["flight", "/flaɪt/", "n.", "航班；飛行", "Our flight leaves at noon.", "我們的航班中午出發。"],
  ["airport", "/ˈer.pɔːrt/", "n.", "機場", "We arrived at the airport early.", "我們提早到了機場。"],
  ["boarding", "/ˈbɔːr.dɪŋ/", "n.", "登機", "Boarding starts in ten minutes.", "十分鐘後開始登機。"],
  ["gate", "/ɡeɪt/", "n.", "登機門；大門", "Our gate is number twelve.", "我們的登機門是十二號。"],
  ["seat", "/siːt/", "n.", "座位", "Is this seat taken?", "這個位子有人坐嗎？"],
  ["aisle", "/aɪl/", "n.", "走道", "I prefer an aisle seat.", "我喜歡靠走道的位子。"],
  ["passport", "/ˈpæs.pɔːrt/", "n.", "護照", "Don't forget your passport.", "別忘了護照。"],
  ["visa", "/ˈviː.zə/", "n.", "簽證", "Do I need a visa?", "我需要簽證嗎？"],
  ["customs", "/ˈkʌs.təmz/", "n.", "海關", "We went through customs quickly.", "我們很快通過海關。"],
  ["immigration", "/ˌɪm.ɪˈɡreɪ.ʃən/", "n.", "入境審查", "Immigration took thirty minutes.", "入境審查花了三十分鐘。"],
  ["suitcase", "/ˈsuːt.keɪs/", "n.", "行李箱", "My suitcase is too full.", "我的行李箱太滿了。"],
  ["backpack", "/ˈbæk.pæk/", "n.", "背包", "I travel with a backpack.", "我背背包旅行。"],
  ["hotel", "/hoʊˈtel/", "n.", "飯店", "The hotel is near the station.", "飯店在車站附近。"],
  ["reservation", "/ˌrez.ərˈveɪ.ʃən/", "n.", "訂房；預約", "I have a reservation for tonight.", "我訂了今晚的房。"],
  ["check-in", "/ˈtʃek.ɪn/", "n.", "入住；報到", "Check-in starts at three.", "下午三點開始入住。"],
  ["lobby", "/ˈlɑː.bi/", "n.", "大廳", "Let's meet in the lobby.", "我們在大廳碰面。"],
  ["elevator", "/ˈel.ə.veɪ.tər/", "n.", "電梯", "Take the elevator to the fifth floor.", "搭電梯到五樓。"],
  ["station", "/ˈsteɪ.ʃən/", "n.", "車站", "The station is ten minutes away.", "車站走路十分鐘。"],
  ["platform", "/ˈplæt.fɔːrm/", "n.", "月台", "The train is on platform two.", "火車在二號月台。"],
  ["ticket", "/ˈtɪk.ɪt/", "n.", "票", "I bought the tickets online.", "我在網路上買了票。"],
  ["transfer", "/ˈtræns.fɜːr/", "v./n.", "轉乘", "We transfer at the next station.", "我們在下一站轉乘。"],
  ["subway", "/ˈsʌb.weɪ/", "n.", "地鐵", "The subway is fast and cheap.", "地鐵又快又便宜。"],
  ["taxi", "/ˈtæk.si/", "n.", "計程車", "Let's take a taxi.", "我們搭計程車吧。"],
  ["map", "/mæp/", "n.", "地圖", "Check the map before we go.", "出發前先看地圖。"],
  ["direction", "/dəˈrek.ʃən/", "n.", "方向；指示", "Which direction is the beach?", "海灘在哪個方向？"],
  ["straight", "/streɪt/", "adv./adj.", "直走；直的", "Go straight for two blocks.", "直走兩個街區。"],
  ["corner", "/ˈkɔːr.nər/", "n.", "轉角", "The shop is on the corner.", "店在轉角。"],
  ["bridge", "/brɪdʒ/", "n.", "橋", "We walked across the bridge.", "我們走過那座橋。"],
  ["island", "/ˈaɪ.lənd/", "n.", "島嶼", "Taiwan is a beautiful island.", "台灣是座美麗的島。"],
  ["beach", "/biːtʃ/", "n.", "海灘", "Let's go to the beach.", "我們去海邊吧。"],
  ["mountain", "/ˈmaʊn.tən/", "n.", "山", "The mountain view is amazing.", "山景美極了。"],
  ["museum", "/mjuˈziː.əm/", "n.", "博物館", "The museum opens at nine.", "博物館九點開門。"],
  ["market", "/ˈmɑːr.kɪt/", "n.", "市場", "The night market is lively.", "夜市很熱鬧。"],
  ["souvenir", "/ˌsuː.vəˈnɪr/", "n.", "紀念品", "I bought a souvenir for you.", "我買了紀念品給你。"],
  ["tour", "/tʊr/", "n.", "行程；導覽", "We joined a city tour.", "我們參加了城市導覽。"],
  ["guide", "/ɡaɪd/", "n.", "導遊；指南", "Our guide was very friendly.", "我們的導遊很親切。"],
  ["abroad", "/əˈbrɔːd/", "adv.", "在國外", "She studied abroad for a year.", "她出國留學一年。"],
  ["journey", "/ˈdʒɜːr.ni/", "n.", "旅程", "Have a safe journey!", "旅途平安！"],
  ["arrive", "/əˈraɪv/", "v.", "到達", "We arrive at noon.", "我們中午抵達。"],
  ["delay", "/dɪˈleɪ/", "n./v.", "延誤", "The flight has a delay.", "航班延誤了。"],
  ["cancel", "/ˈkæn.səl/", "v.", "取消", "They canceled the trip.", "他們取消了行程。"],
  ["refund", "/ˈriː.fʌnd/", "n.", "退款", "Can I get a refund?", "我可以退款嗎？"],
  ["currency", "/ˈkɜːr.ən.si/", "n.", "貨幣", "What currency do they use?", "他們用什麼貨幣？"],
  ["exchange rate", "/ɪksˈtʃeɪndʒ reɪt/", "n.", "匯率", "The exchange rate is good today.", "今天匯率不錯。"],
  ["cruise", "/kruːz/", "n.", "郵輪之旅", "We took a cruise in February.", "我們二月搭了郵輪。"],
  ["harbor", "/ˈhɑːr.bər/", "n.", "港口", "The ship left the harbor.", "船離開了港口。"],
]);

const FOOD = section("food", [
  ["menu", "/ˈmen.juː/", "n.", "菜單", "Can I see the menu?", "可以給我看菜單嗎？"],
  ["order", "/ˈɔːr.dər/", "v./n.", "點餐；訂單", "Are you ready to order?", "你們準備好點餐了嗎？"],
  ["waiter", "/ˈweɪ.tər/", "n.", "服務生", "The waiter was very kind.", "服務生很親切。"],
  ["tip", "/tɪp/", "n.", "小費；訣竅", "We left a tip on the table.", "我們在桌上留了小費。"],
  ["delicious", "/dɪˈlɪʃ.əs/", "adj.", "美味的", "This soup is delicious.", "這湯很好喝。"],
  ["spicy", "/ˈspaɪ.si/", "adj.", "辣的", "I love spicy food.", "我愛吃辣。"],
  ["sweet", "/swiːt/", "adj.", "甜的", "The mango is very sweet.", "這芒果很甜。"],
  ["sour", "/ˈsaʊər/", "adj.", "酸的", "The lemon is sour.", "檸檬很酸。"],
  ["bitter", "/ˈbɪt.ər/", "adj.", "苦的", "Black coffee tastes bitter.", "黑咖啡有點苦。"],
  ["fresh", "/freʃ/", "adj.", "新鮮的", "The fish is fresh today.", "今天的魚很新鮮。"],
  ["frozen", "/ˈfroʊ.zən/", "adj.", "冷凍的", "We bought frozen dumplings.", "我們買了冷凍水餃。"],
  ["ingredient", "/ɪnˈɡriː.di.ənt/", "n.", "食材；成分", "Fresh ingredients matter.", "新鮮食材很重要。"],
  ["recipe", "/ˈres.ə.pi/", "n.", "食譜", "Can you share the recipe?", "可以分享食譜嗎？"],
  ["breakfast", "/ˈbrek.fəst/", "n.", "早餐", "I eat breakfast at seven.", "我七點吃早餐。"],
  ["lunch", "/lʌntʃ/", "n.", "午餐", "Let's have lunch together.", "我們一起吃午餐吧。"],
  ["dinner", "/ˈdɪn.ər/", "n.", "晚餐", "Dinner is ready!", "晚餐好了！"],
  ["snack", "/snæk/", "n.", "點心；零食", "I need a snack.", "我需要吃點東西。"],
  ["coffee", "/ˈkɔː.fi/", "n.", "咖啡", "I drink coffee every morning.", "我每天早上喝咖啡。"],
  ["price", "/praɪs/", "n.", "價格", "The price is reasonable.", "價格很合理。"],
  ["discount", "/ˈdɪs.kaʊnt/", "n.", "折扣", "Members get a discount.", "會員有折扣。"],
  ["sale", "/seɪl/", "n.", "特價；促銷", "The shoes are on sale.", "鞋子在特價。"],
  ["expensive", "/ɪkˈspen.sɪv/", "adj.", "昂貴的", "This bag is too expensive.", "這個包太貴了。"],
  ["cheap", "/tʃiːp/", "adj.", "便宜的", "Street food is cheap and tasty.", "小吃便宜又好吃。"],
  ["quality", "/ˈkwɑː.lə.ti/", "n.", "品質", "Quality is more important.", "品質比較重要。"],
  ["size", "/saɪz/", "n.", "尺寸", "Do you have a bigger size?", "有大一點的尺寸嗎？"],
  ["try on", "/traɪ ɑːn/", "phr.", "試穿", "Can I try on this jacket?", "我可以試穿這件外套嗎？"],
  ["fitting room", "/ˈfɪt.ɪŋ ruːm/", "n.", "試衣間", "The fitting room is over there.", "試衣間在那邊。"],
  ["cashier", "/kæˈʃɪr/", "n.", "收銀員", "Pay the cashier, please.", "請到收銀台付款。"],
  ["cash", "/kæʃ/", "n.", "現金", "Do you take cash?", "你們收現金嗎？"],
  ["credit card", "/ˈkred.ɪt kɑːrd/", "n.", "信用卡", "I paid by credit card.", "我用信用卡付了。"],
  ["change", "/tʃeɪndʒ/", "n./v.", "找零；改變", "Keep the change.", "不用找了。"],
  ["customer", "/ˈkʌs.tə.mər/", "n.", "顧客", "The customer is always right.", "顧客永遠是對的。"],
  ["delivery", "/dɪˈlɪv.ər.i/", "n.", "外送；配送", "Delivery takes thirty minutes.", "外送要三十分鐘。"],
  ["package", "/ˈpæk.ɪdʒ/", "n.", "包裹", "A package arrived for you.", "有你的包裹到了。"],
  ["brand", "/brænd/", "n.", "品牌", "This is a famous brand.", "這是知名品牌。"],
  ["product", "/ˈprɑː.dʌkt/", "n.", "產品", "This product sells well.", "這產品賣得很好。"],
  ["warranty", "/ˈwɔːr.ən.ti/", "n.", "保固", "It has a one-year warranty.", "它有一年保固。"],
  ["exchange", "/ɪksˈtʃeɪndʒ/", "v.", "換貨；交換", "Can I exchange this size?", "我可以換尺寸嗎？"],
  ["sold out", "/soʊld aʊt/", "phr.", "售完", "Sorry, it's sold out.", "抱歉，賣完了。"],
  ["vegetable", "/ˈvedʒ.tə.bəl/", "n.", "蔬菜", "Eat more vegetables.", "多吃蔬菜。"],
  ["fruit", "/fruːt/", "n.", "水果", "Fruit is good for you.", "水果對身體好。"],
  ["restaurant", "/ˈres.tər.ɑːnt/", "n.", "餐廳", "That restaurant is always busy.", "那家餐廳總是很多人。"],
  ["taste", "/teɪst/", "v./n.", "嚐；味道", "Taste this, it's great.", "嚐嚐這個，很好吃。"],
  ["hungry", "/ˈhʌŋ.ɡri/", "adj.", "肚子餓的", "I'm so hungry.", "我好餓。"],
  ["thirsty", "/ˈθɜːr.sti/", "adj.", "口渴的", "Are you thirsty?", "你口渴嗎？"],
]);

const WORK = section("work", [
  ["meeting", "/ˈmiː.tɪŋ/", "n.", "會議", "The meeting starts at ten.", "會議十點開始。"],
  ["deadline", "/ˈded.laɪn/", "n.", "截止期限", "The deadline is Friday.", "截止日是星期五。"],
  ["project", "/ˈprɑː.dʒekt/", "n.", "專案", "This project takes two months.", "這個專案要兩個月。"],
  ["task", "/tæsk/", "n.", "任務", "Finish this task first.", "先完成這個任務。"],
  ["report", "/rɪˈpɔːrt/", "n./v.", "報告", "I sent the report yesterday.", "我昨天寄了報告。"],
  ["presentation", "/ˌprez.ənˈteɪ.ʃən/", "n.", "簡報", "Her presentation was clear.", "她的簡報很清楚。"],
  ["document", "/ˈdɑː.kjə.mənt/", "n.", "文件", "Please check the document.", "請檢查這份文件。"],
  ["file", "/faɪl/", "n.", "檔案", "Save the file before leaving.", "離開前先存檔。"],
  ["print", "/prɪnt/", "v.", "列印", "Can you print this for me?", "可以幫我印這個嗎？"],
  ["sign", "/saɪn/", "v.", "簽名", "Please sign here.", "請在這裡簽名。"],
  ["contract", "/ˈkɑːn.trækt/", "n.", "合約", "Read the contract carefully.", "仔細看合約。"],
  ["salary", "/ˈsæl.ər.i/", "n.", "薪水", "Salary day is the fifth.", "五號發薪水。"],
  ["bonus", "/ˈboʊ.nəs/", "n.", "獎金", "We got a bonus this year.", "我們今年拿到獎金。"],
  ["overtime", "/ˈoʊ.vər.taɪm/", "n.", "加班", "I worked overtime last night.", "我昨晚加班。"],
  ["colleague", "/ˈkɑː.liːɡ/", "n.", "同事", "My colleague helped me a lot.", "同事幫了我很多。"],
  ["manager", "/ˈmæn.ɪ.dʒər/", "n.", "主管；經理", "Ask the manager first.", "先問主管。"],
  ["client", "/ˈklaɪ.ənt/", "n.", "客戶", "The client liked our plan.", "客戶喜歡我們的計畫。"],
  ["company", "/ˈkʌm.pə.ni/", "n.", "公司", "She works for a big company.", "她在一家大公司上班。"],
  ["office", "/ˈɔː.fɪs/", "n.", "辦公室", "Our office is downtown.", "我們辦公室在市中心。"],
  ["calendar", "/ˈkæl.ən.dər/", "n.", "行事曆", "Mark it on the calendar.", "記在行事曆上。"],
  ["plan", "/plæn/", "n./v.", "計畫", "What's your plan for today?", "你今天有什麼計畫？"],
  ["goal", "/ɡoʊl/", "n.", "目標", "My goal is to speak fluently.", "我的目標是說得流利。"],
  ["result", "/rɪˈzʌlt/", "n.", "結果", "The result was better than expected.", "結果比預期好。"],
  ["progress", "/ˈprɑː.ɡres/", "n.", "進度；進步", "You're making great progress.", "你進步很多。"],
  ["problem", "/ˈprɑː.bləm/", "n.", "問題", "Every problem has a solution.", "每個問題都有解法。"],
  ["solution", "/səˈluː.ʃən/", "n.", "解決方法", "We found a simple solution.", "我們找到簡單的解法。"],
  ["mistake", "/mɪˈsteɪk/", "n.", "錯誤", "Everyone makes mistakes.", "每個人都會犯錯。"],
  ["success", "/səkˈses/", "n.", "成功", "Hard work brings success.", "努力帶來成功。"],
  ["challenge", "/ˈtʃæl.ɪndʒ/", "n.", "挑戰", "Learning English is a fun challenge.", "學英文是有趣的挑戰。"],
  ["opportunity", "/ˌɑː.pərˈtuː.nə.ti/", "n.", "機會", "This is a great opportunity.", "這是很好的機會。"],
  ["effort", "/ˈef.ərt/", "n.", "努力", "Your effort shows.", "看得出你的努力。"],
  ["focus", "/ˈfoʊ.kəs/", "v./n.", "專注", "Focus on one thing at a time.", "一次專注一件事。"],
  ["productive", "/prəˈdʌk.tɪv/", "adj.", "有生產力的", "I had a productive morning.", "我早上很有效率。"],
  ["efficient", "/ɪˈfɪʃ.ənt/", "adj.", "有效率的", "This is an efficient way.", "這是有效率的方法。"],
  ["responsible", "/rɪˈspɑːn.sə.bəl/", "adj.", "負責任的", "He is responsible for sales.", "他負責業務。"],
  ["patient", "/ˈpeɪ.ʃənt/", "adj.", "有耐心的", "Be patient with yourself.", "對自己有耐心一點。"],
  ["confident", "/ˈkɑːn.fə.dənt/", "adj.", "有自信的", "Speak with confidence.", "自信地說出來。"],
  ["polite", "/pəˈlaɪt/", "adj.", "有禮貌的", "Always be polite.", "永遠保持禮貌。"],
  ["formal", "/ˈfɔːr.məl/", "adj.", "正式的", "This is a formal email.", "這是正式的電子郵件。"],
  ["discuss", "/dɪˈskʌs/", "v.", "討論", "Let's discuss it tomorrow.", "我們明天討論。"],
  ["explain", "/ɪkˈspleɪn/", "v.", "說明；解釋", "Can you explain that again?", "可以再說明一次嗎？"],
  ["suggest", "/səɡˈdʒest/", "v.", "建議", "I suggest taking a break.", "我建議休息一下。"],
  ["agree", "/əˈɡriː/", "v.", "同意", "I agree with you.", "我同意你的看法。"],
  ["decide", "/dɪˈsaɪd/", "v.", "決定", "We need to decide today.", "我們今天要做決定。"],
  ["choose", "/tʃuːz/", "v.", "選擇", "Choose what you love.", "選擇你喜歡的。"],
  ["careful", "/ˈker.fəl/", "adj.", "小心的", "Be careful with your money.", "小心你的錢。"],
]);

const HEALTH = section("health", [
  ["exercise", "/ˈek.sər.saɪz/", "n./v.", "運動", "Exercise keeps me healthy.", "運動讓我保持健康。"],
  ["workout", "/ˈwɜːrk.aʊt/", "n.", "健身訓練", "Today's workout was tough.", "今天的訓練很硬。"],
  ["muscle", "/ˈmʌs.əl/", "n.", "肌肉", "My muscles are sore.", "我肌肉痠痛。"],
  ["stretch", "/stretʃ/", "v.", "伸展", "Stretch before you run.", "跑步前先伸展。"],
  ["yoga", "/ˈjoʊ.ɡə/", "n.", "瑜珈", "Yoga helps me relax.", "瑜珈幫助我放鬆。"],
  ["push-up", "/ˈpʊʃ.ʌp/", "n.", "伏地挺身", "I do twenty push-ups a day.", "我一天做二十下伏地挺身。"],
  ["squat", "/skwɑːt/", "n./v.", "深蹲", "Squats make legs stronger.", "深蹲讓腿更強壯。"],
  ["running", "/ˈrʌn.ɪŋ/", "n.", "跑步", "Running clears my mind.", "跑步讓我頭腦清楚。"],
  ["weight", "/weɪt/", "n.", "體重；重量", "I check my weight weekly.", "我每週量體重。"],
  ["lose weight", "/luːz weɪt/", "phr.", "減重", "I want to lose weight slowly.", "我想慢慢減重。"],
  ["diet", "/ˈdaɪ.ət/", "n.", "飲食", "A balanced diet is important.", "均衡飲食很重要。"],
  ["healthy", "/ˈhel.θi/", "adj.", "健康的", "Healthy food, healthy life.", "健康飲食，健康生活。"],
  ["energy", "/ˈen.ər.dʒi/", "n.", "精力；能量", "Exercise gives me energy.", "運動給我精力。"],
  ["sleep", "/sliːp/", "n./v.", "睡眠；睡覺", "I need eight hours of sleep.", "我需要睡八小時。"],
  ["rest", "/rest/", "n./v.", "休息", "Take a rest after lunch.", "午餐後休息一下。"],
  ["pain", "/peɪn/", "n.", "疼痛", "I have pain in my knee.", "我膝蓋痛。"],
  ["knee", "/niː/", "n.", "膝蓋", "Be careful with your knee.", "小心你的膝蓋。"],
  ["shoulder", "/ˈʃoʊl.dər/", "n.", "肩膀", "My shoulders feel tight.", "我肩膀很緊。"],
  ["neck", "/nek/", "n.", "脖子", "Stretch your neck slowly.", "慢慢伸展脖子。"],
  ["headache", "/ˈhed.eɪk/", "n.", "頭痛", "I have a headache today.", "我今天頭痛。"],
  ["stomach", "/ˈstʌm.ək/", "n.", "胃；肚子", "My stomach hurts.", "我胃痛。"],
  ["fever", "/ˈfiː.vər/", "n.", "發燒", "She has a fever.", "她發燒了。"],
  ["cough", "/kɔːf/", "n./v.", "咳嗽", "He has a bad cough.", "他咳得很厲害。"],
  ["cold", "/koʊld/", "n./adj.", "感冒；冷的", "I caught a cold.", "我感冒了。"],
  ["medicine", "/ˈmed.ɪ.sən/", "n.", "藥", "Take your medicine after meals.", "飯後吃藥。"],
  ["doctor", "/ˈdɑːk.tər/", "n.", "醫生", "See a doctor if it hurts.", "如果痛就去看醫生。"],
  ["hospital", "/ˈhɑː.spɪ.təl/", "n.", "醫院", "The hospital is nearby.", "醫院在附近。"],
  ["clinic", "/ˈklɪn.ɪk/", "n.", "診所", "The clinic opens at nine.", "診所九點開。"],
  ["pharmacy", "/ˈfɑːr.mə.si/", "n.", "藥局", "Buy it at the pharmacy.", "去藥局買。"],
  ["insurance", "/ɪnˈʃʊr.əns/", "n.", "保險", "Health insurance is important.", "健康保險很重要。"],
  ["blood pressure", "/blʌd ˈpreʃ.ər/", "n.", "血壓", "Check your blood pressure.", "量一下血壓。"],
  ["heart", "/hɑːrt/", "n.", "心臟", "Exercise is good for the heart.", "運動對心臟好。"],
  ["breathe", "/briːð/", "v.", "呼吸", "Breathe in, breathe out.", "吸氣，吐氣。"],
  ["sweat", "/swet/", "n./v.", "汗；流汗", "I sweat a lot in summer.", "我夏天流很多汗。"],
  ["full", "/fʊl/", "adj.", "吃飽的；滿的", "I'm full, thank you.", "我吃飽了，謝謝。"],
  ["protein", "/ˈproʊ.tiːn/", "n.", "蛋白質", "Eggs have lots of protein.", "雞蛋有很多蛋白質。"],
  ["calorie", "/ˈkæl.ər.i/", "n.", "卡路里", "Count calories if you like.", "想算卡路里就去算。"],
  ["strength", "/streŋθ/", "n.", "力量", "Build strength step by step.", "一步一步練力量。"],
  ["balance", "/ˈbæl.əns/", "n.", "平衡", "Balance work and rest.", "平衡工作和休息。"],
  ["flexible", "/ˈflek.sə.bəl/", "adj.", "柔軟的；靈活的", "Yoga makes you flexible.", "瑜珈讓身體柔軟。"],
  ["vitamin", "/ˈvaɪ.tə.mɪn/", "n.", "維他命", "Fruit gives you vitamins.", "水果提供維他命。"],
  ["walk", "/wɔːk/", "v.", "走路", "I walk after dinner.", "我晚餐後散步。"],
  ["strong", "/strɔːŋ/", "adj.", "強壯的", "You are getting stronger.", "你越來越強壯了。"],
  ["tired", "/taɪərd/", "adj.", "累的", "I'm tired but happy.", "我累但開心。"],
]);

const SOCIAL = section("social", [
  ["happy", "/ˈhæp.i/", "adj.", "開心的", "You look happy today.", "你今天看起來很開心。"],
  ["sad", "/sæd/", "adj.", "難過的", "Don't be sad.", "別難過。"],
  ["angry", "/ˈæŋ.ɡri/", "adj.", "生氣的", "He is angry about the delay.", "他因為延誤生氣。"],
  ["nervous", "/ˈnɜːr.vəs/", "adj.", "緊張的", "I feel nervous before speaking.", "開口前我會緊張。"],
  ["excited", "/ɪkˈsaɪ.tɪd/", "adj.", "興奮的", "I'm excited about the trip.", "我對這趟旅行很興奮。"],
  ["worried", "/ˈwɜːr.id/", "adj.", "擔心的", "Don't be worried.", "別擔心。"],
  ["relaxed", "/rɪˈlækst/", "adj.", "放鬆的", "I feel relaxed after yoga.", "做完瑜珈我很放鬆。"],
  ["proud", "/praʊd/", "adj.", "自豪的", "I'm proud of you.", "我以你為榮。"],
  ["grateful", "/ˈɡreɪt.fəl/", "adj.", "感激的", "I'm grateful for your help.", "謝謝你的幫忙，我很感激。"],
  ["lonely", "/ˈloʊn.li/", "adj.", "孤單的", "Sometimes I feel lonely.", "有時候我覺得孤單。"],
  ["bored", "/bɔːrd/", "adj.", "無聊的", "I'm bored at home.", "我在家很無聊。"],
  ["interested", "/ˈɪn.trə.stɪd/", "adj.", "有興趣的", "I'm interested in stories.", "我對故事有興趣。"],
  ["surprised", "/sərˈpraɪzd/", "adj.", "驚訝的", "I was surprised by the news.", "我對這消息很驚訝。"],
  ["disappointed", "/ˌdɪs.əˈpɔɪn.tɪd/", "adj.", "失望的", "She felt disappointed.", "她覺得失望。"],
  ["embarrassed", "/ɪmˈber.əst/", "adj.", "尷尬的", "I felt embarrassed.", "我覺得很尷尬。"],
  ["comfortable", "/ˈkʌm.fər.tə.bəl/", "adj.", "舒服的；自在的", "This chair is comfortable.", "這張椅子很舒服。"],
  ["friendly", "/ˈfrend.li/", "adj.", "友善的", "People here are friendly.", "這裡的人很友善。"],
  ["kind", "/kaɪnd/", "adj.", "親切的", "Thank you for being kind.", "謝謝你的親切。"],
  ["honest", "/ˈɑː.nɪst/", "adj.", "誠實的", "Be honest with yourself.", "對自己誠實。"],
  ["funny", "/ˈfʌn.i/", "adj.", "有趣的；好笑的", "That story is funny.", "那個故事很好笑。"],
  ["serious", "/ˈsɪr.i.əs/", "adj.", "認真的；嚴肅的", "He is serious about learning.", "他對學習很認真。"],
  ["quiet", "/ˈkwaɪ.ət/", "adj.", "安靜的", "The library is quiet.", "圖書館很安靜。"],
  ["brave", "/breɪv/", "adj.", "勇敢的", "Be brave and speak up.", "勇敢開口說。"],
  ["shy", "/ʃaɪ/", "adj.", "害羞的", "I'm shy with strangers.", "我對陌生人害羞。"],
  ["congratulations", "/kənˌɡrætʃ.əˈleɪ.ʃənz/", "interj.", "恭喜", "Congratulations on your success!", "恭喜你成功！"],
  ["invitation", "/ˌɪn.vəˈteɪ.ʃən/", "n.", "邀請", "Thanks for the invitation.", "謝謝邀請。"],
  ["friend", "/frend/", "n.", "朋友", "A good friend listens.", "好朋友會傾聽。"],
  ["family", "/ˈfæm.əl.i/", "n.", "家人；家庭", "Family comes first.", "家人最重要。"],
  ["partner", "/ˈpɑːrt.nər/", "n.", "伴侶；夥伴", "My partner loves traveling.", "我的伴侶愛旅行。"],
  ["neighbor", "/ˈneɪ.bər/", "n.", "鄰居", "Our neighbor is very nice.", "我們鄰居人很好。"],
  ["stranger", "/ˈstreɪn.dʒər/", "n.", "陌生人", "Don't talk to strangers.", "不要跟陌生人說話。"],
  ["conversation", "/ˌkɑːn.vərˈseɪ.ʃən/", "n.", "對話", "We had a long conversation.", "我們聊了很久。"],
  ["opinion", "/əˈpɪn.jən/", "n.", "意見；看法", "What's your opinion?", "你的看法是？"],
  ["story", "/ˈstɔːr.i/", "n.", "故事", "Tell me a story.", "說個故事給我聽。"],
  ["joke", "/dʒoʊk/", "n.", "笑話", "That joke made me laugh.", "那笑話讓我笑了。"],
  ["laugh", "/læf/", "v.", "笑", "Laugh more, worry less.", "多笑，少煩惱。"],
  ["smile", "/smaɪl/", "v./n.", "微笑", "Smile, it's a new day.", "笑一個，新的一天。"],
  ["miss", "/mɪs/", "v.", "想念；錯過", "I miss you.", "我想你。"],
  ["hope", "/hoʊp/", "v./n.", "希望", "I hope you feel better.", "希望你好一點。"],
  ["wish", "/wɪʃ/", "v./n.", "願望；但願", "Make a wish.", "許個願吧。"],
  ["dream", "/driːm/", "n./v.", "夢想", "Follow your dream.", "追隨你的夢想。"],
  ["future", "/ˈfjuː.tʃər/", "n.", "未來", "The future is bright.", "未來是光明的。"],
  ["past", "/pæst/", "n.", "過去", "Leave the past behind.", "讓過去過去。"],
  ["present", "/ˈprez.ənt/", "n.", "現在；禮物", "Enjoy the present moment.", "享受當下。"],
  ["believe", "/bɪˈliːv/", "v.", "相信", "Believe in yourself.", "相信自己。"],
  ["support", "/səˈpɔːrt/", "v./n.", "支持", "Thank you for your support.", "謝謝你的支持。"],
]);

export const WORD_BANK: WordEntry[] = [
  ...STARTER,
  ...DAILY,
  ...TRAVEL,
  ...FOOD,
  ...WORK,
  ...HEALTH,
  ...SOCIAL,
];

// Core difficulty approximation by theme (extended words use frequency rank).
for (const w of WORD_BANK) {
  if (w.theme === "daily" || w.theme === "food" || w.theme === "social") w.level = 1;
}

export const CORE_WORD_COUNT = WORD_BANK.length;

/**
 * Lazily fetch and parse the extended bank (9,707 words, tab-separated:
 * word, phonetic, pos, zh, example, exampleZh, theme, level, rank).
 * Kept out of the main JS bundle as a separate asset for fast first paint.
 */
let extendedPromise: Promise<WordEntry[]> | null = null;

export function loadExtendedBank(): Promise<WordEntry[]> {
  if (!extendedPromise) {
    extendedPromise = fetch(extendedBankUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`wordbank ${res.status}`);
        return res.text();
      })
      .then((text) => parseExtendedBank(text))
      .catch((err) => {
        extendedPromise = null;
        throw err;
      });
  }
  return extendedPromise;
}

function parseExtendedBank(text: string): WordEntry[] {
  const coreKeys = new Set(WORD_BANK.map((w) => w.key));
  const out: WordEntry[] = [];
  for (const line of text.split("\n")) {
    if (!line) continue;
    const [word, phonetic, pos, zh, example, exampleZh, theme, level, rank] =
      line.split("\t");
    if (!word || !zh) continue;
    const key = word.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (coreKeys.has(key)) continue;
    const lv = Number(level);
    out.push({
      key,
      word,
      phonetic: phonetic ?? "",
      pos: pos ?? "",
      zh,
      example: example ?? "",
      exampleZh: exampleZh ?? "",
      theme: (theme as ThemeId) ?? "general",
      level: lv === 1 || lv === 3 ? lv : 2,
      rank: Number(rank) || 99999,
      core: false,
    });
  }
  return out;
}

export interface ShadowSentence {
  en: string;
  zh: string;
  level: 1 | 2 | 3;
}

export const SHADOW_SENTENCES: ShadowSentence[] = [
  { en: "I have a busy schedule today, but I still make time to exercise.", zh: "我今天行程很滿，但還是會擠出時間運動。", level: 2 },
  { en: "Good morning. How are you feeling today?", zh: "早安，你今天感覺如何？", level: 1 },
  { en: "I would like a cup of coffee, please.", zh: "請給我一杯咖啡。", level: 1 },
  { en: "Excuse me, where is the nearest station?", zh: "不好意思，最近的車站在哪裡？", level: 1 },
  { en: "I'm learning English step by step, every single day.", zh: "我每天一步一步學英文。", level: 2 },
  { en: "Could you speak a little more slowly, please?", zh: "你可以說慢一點嗎？", level: 1 },
  { en: "That sounds great. Let's do it this weekend.", zh: "聽起來很棒，我們這週末就做吧。", level: 2 },
  { en: "I usually wake up at seven and go for a walk.", zh: "我通常七點起床去散步。", level: 1 },
  { en: "The weather is perfect for a trip today.", zh: "今天天氣很適合出遊。", level: 1 },
  { en: "I'm sorry, I don't understand. Could you say that again?", zh: "抱歉我不懂，可以再說一次嗎？", level: 2 },
  { en: "Practice makes progress, not perfection.", zh: "練習帶來進步，不是完美。", level: 2 },
  { en: "I need to organize my desk before I start working.", zh: "開始工作前，我需要整理桌子。", level: 2 },
  { en: "How much is this? Do you have a discount?", zh: "這個多少錢？有折扣嗎？", level: 1 },
  { en: "We are planning a trip to Italy next February.", zh: "我們計畫明年二月去義大利旅行。", level: 2 },
  { en: "I feel healthier when I exercise and sleep well.", zh: "運動加睡好，我覺得更健康。", level: 2 },
  { en: "Thank you for your help. I really appreciate it.", zh: "謝謝你的幫忙，我真的很感激。", level: 2 },
  { en: "What time does the meeting start tomorrow?", zh: "明天的會議幾點開始？", level: 1 },
  { en: "I love listening to stories before I go to sleep.", zh: "我喜歡睡前聽故事。", level: 2 },
  { en: "Let's take a break and drink some water.", zh: "我們休息一下，喝點水。", level: 1 },
  { en: "I'm proud of myself for not giving up.", zh: "我為自己沒有放棄感到驕傲。", level: 2 },
  { en: "Could I have the bill, please?", zh: "可以給我帳單嗎？", level: 1 },
  { en: "The train leaves in ten minutes, so we should hurry.", zh: "火車十分鐘後開，我們要快一點。", level: 2 },
  { en: "I try to eat more vegetables and less sugar.", zh: "我盡量多吃蔬菜、少吃糖。", level: 2 },
  { en: "Every small step brings you closer to your goal.", zh: "每一步都讓你更接近目標。", level: 2 },
  { en: "I'm looking forward to seeing you again.", zh: "我很期待再見到你。", level: 2 },
  { en: "It takes time to build a new habit, so be patient.", zh: "養成新習慣需要時間，所以要有耐心。", level: 3 },
  { en: "When I travel, I like to try local food and meet local people.", zh: "旅行時我喜歡吃在地食物、認識在地人。", level: 3 },
  { en: "Speaking a new language is hard at first, but it gets easier.", zh: "說新語言一開始很難，但會越來越容易。", level: 3 },
  { en: "I keep my important things in the top drawer.", zh: "我把重要的東西放在最上面的抽屜。", level: 2 },
  { en: "Don't worry about making mistakes. Just keep talking.", zh: "別怕犯錯，繼續說就對了。", level: 2 },
  { en: "After dinner, we usually take a walk around the neighborhood.", zh: "晚餐後我們通常在社區散步。", level: 3 },
  { en: "I have an appointment with the doctor this afternoon.", zh: "我下午跟醫生有約。", level: 2 },
  { en: "This hotel is convenient because it's near the station.", zh: "這家飯店很方便，因為靠近車站。", level: 3 },
  { en: "I recommend starting with ten words a day.", zh: "我建議從一天十個單字開始。", level: 2 },
  { en: "Are you available this Friday evening?", zh: "你這星期五晚上有空嗎？", level: 1 },
  { en: "Please confirm your reservation before tomorrow.", zh: "請在明天之前確認你的訂位。", level: 2 },
  { en: "My luggage is ready, and I'm excited about the journey.", zh: "行李準備好了，我對這趟旅程很興奮。", level: 3 },
  { en: "A tidy desk helps me focus on my work.", zh: "整齊的桌子幫助我專注工作。", level: 2 },
  { en: "I was exhausted yesterday, so I went to bed early.", zh: "我昨天累壞了，所以早早就睡了。", level: 3 },
  { en: "Keep the receipt in case you need to return it.", zh: "保留收據，以防需要退貨。", level: 3 },
  { en: "Small wins every day add up to big changes.", zh: "每天的小勝利累積成大改變。", level: 2 },
  { en: "I believe I can do it if I keep practicing.", zh: "我相信只要持續練習，我做得到。", level: 2 },
];

export const SPEAKING_PROMPTS: { en: string; zh: string }[] = [
  { en: "What did you do this morning?", zh: "說說你今天早上做了什麼" },
  { en: "Describe your desk. What's on it?", zh: "描述你的桌子，上面有什麼？" },
  { en: "What is your favorite food, and why?", zh: "你最喜歡的食物是什麼？為什麼？" },
  { en: "Tell me about your weekend plans.", zh: "說說你的週末計畫" },
  { en: "Describe a trip you want to take.", zh: "描述一趟你想去的旅行" },
  { en: "What exercise did you do this week?", zh: "你這週做了什麼運動？" },
  { en: "Talk about a story you heard recently.", zh: "聊聊你最近聽到的一個故事" },
  { en: "What makes you happy these days?", zh: "最近什麼事讓你開心？" },
  { en: "Describe your neighborhood.", zh: "描述你住的社區" },
  { en: "What did you buy recently? Do you like it?", zh: "你最近買了什麼？喜歡嗎？" },
  { en: "Talk about your work or your daily routine.", zh: "聊聊你的工作或日常作息" },
  { en: "What is one thing you want to improve?", zh: "你想改善的一件事是什麼？" },
  { en: "Describe your best friend.", zh: "描述你最好的朋友" },
  { en: "What was the best part of today?", zh: "今天最棒的部分是什麼？" },
  { en: "Talk about a movie or show you like.", zh: "聊聊你喜歡的電影或節目" },
  { en: "What do you usually eat for breakfast?", zh: "你早餐通常吃什麼？" },
  { en: "Describe the weather today and how it feels.", zh: "描述今天的天氣和你的感覺" },
  { en: "What is your goal for this month?", zh: "你這個月的目標是什麼？" },
  { en: "Talk about something in your drawer.", zh: "聊聊你抽屜裡的某樣東西" },
  { en: "If you had a free day, what would you do?", zh: "如果有一天假，你會做什麼？" },
];

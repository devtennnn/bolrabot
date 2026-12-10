import type { Locale } from "@/i18n";
import type { ProductOption } from "@/db/schema";
import { parseChoices } from "@/modules/shop";
import type { Config } from "@/modules/types";

/**
 * Ready-made bots for common kinds of sellers. A template is a set of features with their settings filled in for that
 * business, plus sample products. Applying one replaces the settings of those features on a bot; the owner then
 * edits the details. Settings are merged over each feature's defaults, so anything left out keeps its default.
 */

/** Marks text the owner must replace with their own details (address, phone…). The bot page lists features that still have it. */
export const EDIT_MARK = "✏️";

export const TEMPLATE_IDS = ["coffee", "fashion", "online", "food", "services", "store"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
export const isTemplateId = (v: unknown): v is TemplateId => TEMPLATE_IDS.includes(v as TemplateId);

export type TemplateProduct = { name: string; description: string; price: number; category?: string; options?: ProductOption[] };
export type Template = {
  id: TemplateId;
  emoji: string;
  name: string;
  tagline: string;
  /** Kinds of business it suits. */
  forWho: string;
  modules: { id: string; config: Config }[];
  products: TemplateProduct[];
};

type Btn = { text: string; action: "menu" | "reply" | "url"; value: string };
const menuBtn = (text: string, value: string): Btn => ({ text, action: "menu", value });
const replyBtn = (text: string, value: string): Btn => ({ text, action: "reply", value });
const rule = (keywords: string, reply: string) => ({ keywords, match: "contains", reply });

function build(locale: Locale): Template[] {
  const L = (km: string, en: string) => (locale === "km" ? km : en);
  const E = (s: string) => `[${EDIT_MARK} ${s}]`;
  const opt = (name: string, choices: string): ProductOption => ({ name, choices: parseChoices(choices) });
  const size = (choices: string) => opt(L("ទំហំ", "Size"), choices);
  const sugar = opt(L("ស្ករ", "Sugar"), "100%, 70%, 50%, 0%");
  const cupSize = opt(L("ទំហំ", "Size"), L("ធម្មតា, ធំ +0.5", "Regular, Large +0.5"));
  const colour = (choices: string) => opt(L("ពណ៌", "Colour"), choices);
  const C = {
    drinks: L("ភេសជ្ជៈ", "Drinks"),
    pastries: L("នំ", "Pastries"),
    tops: L("អាវ", "Tops"),
    bottoms: L("ខោ", "Bottoms"),
    dresses: L("រ៉ូប", "Dresses"),
    accessories: L("គ្រឿងបន្ថែម", "Accessories"),
    skincare: L("ថែរក្សាស្បែក", "Skincare"),
    makeup: L("គ្រឿងសម្អាង", "Makeup"),
    phone: L("គ្រឿងទូរស័ព្ទ", "Phone accessories"),
    food: L("ម្ហូប", "Food"),
    groceries: L("គ្រឿងទេស", "Groceries"),
  };
  const pickup = { name: L("មកយកផ្ទាល់", "Pickup"), fee: "0" };
  const ppProvinces = [{ name: L("ភ្នំពេញ", "Phnom Penh"), fee: "1.5" }, { name: L("ខេត្ត", "Provinces"), fee: "2" }];

  // Texts several templates share.
  const hours = L(`🕖 ម៉ោងបើក៖ ${E("ច័ន្ទ–អាទិត្យ 7:00 – 21:00")}`, `🕖 Opening hours: ${E("Mon–Sun 7:00 – 21:00")}`);
  const location = L(`📍 ${E("អាសយដ្ឋានហាង")}\n🗺 ${E("តំណ Google Maps")}`, `📍 ${E("Shop address")}\n🗺 ${E("Google Maps link")}`);
  const contact = L(
    `📞 ${E("លេខទូរស័ព្ទ")}\n\nឬសរសេរសារមកទីនេះ យើងនឹងឆ្លើយឆាប់ៗ។`,
    `📞 ${E("Phone number")}\n\nOr write your message here and we will answer soon.`,
  );
  const payment = L(
    "💳 យើងទទួលការបង់ប្រាក់តាម KHQR (ABA, ACLEDA, Wing និងធនាគារទាំងអស់) ឬបង់ពេលទទួលទំនិញ។",
    "💳 We accept KHQR (ABA, ACLEDA, Wing and every bank app) or cash on delivery.",
  );
  const ack = L("🙏 អរគុណសម្រាប់សារ! យើងនឹងឆ្លើយអ្នកឆាប់ៗ។", "🙏 Thanks for your message! We will answer you soon.");
  const kwHours = "ម៉ោង, បើក, បិទ, hours, open, close";
  const kwWhere = "ទីតាំង, នៅណា, អាសយដ្ឋាន, location, address, where";
  const kwDelivery = "ដឹក, ថ្លៃដឹក, delivery, deliver, ship";
  const kwPay = "បង់, aba, khqr, pay, payment";
  const kwPrice = "តម្លៃ, ប៉ុន្មាន, ថ្លៃ, price, how much";
  const liveChat = { id: "live_chat", config: { ack } };
  const broadcast = { id: "broadcast", config: { footer: "" } };

  const coffee: Template = {
    id: "coffee",
    emoji: "☕",
    name: L("ហាងកាហ្វេ", "Coffee shop"),
    tagline: L("កម្ម៉ង់ភេសជ្ជៈ និងនំ ដឹកដល់ផ្ទះ ឬមកយកផ្ទាល់។", "Drinks and pastries to order for pickup or delivery."),
    forWho: L("ហាងកាហ្វេ · តែ · តែគុជ · នំ", "Cafés · tea · bubble tea · bakeries"),
    modules: [
      {
        id: "welcome",
        config: {
          text: L(
            `សួស្តី {first_name}! ☕ សូមស្វាគមន៍មកកាន់ ${E("ឈ្មោះហាង")}។\n\nកម្ម៉ង់កាហ្វេ និងនំនៅទីនេះបានភ្លាមៗ យើងនឹងរៀបចំជូនក្នុងពេលប៉ុន្មាននាទីប៉ុណ្ណោះ។`,
            `Hi {first_name}! ☕ Welcome to ${E("Shop name")}.\n\nOrder coffee and pastries right here — we will have them ready in minutes.`,
          ),
          buttons: [menuBtn(L("🛒 កម្ម៉ង់", "🛒 Order"), "shop"), menuBtn(L("📋 ព័ត៌មានហាង", "📋 Shop info"), "menu")],
          columns: "2",
        },
      },
      {
        id: "inline_menu",
        config: {
          menus: [
            {
              command: "menu",
              text: L("📋 តើអ្នកចង់ដឹងអំពីអ្វី?", "📋 What would you like to know?"),
              buttons: [
                menuBtn(L("🛒 កម្ម៉ង់", "🛒 Order"), "shop"),
                replyBtn(L("🕖 ម៉ោងបើក", "🕖 Hours"), hours),
                replyBtn(L("📍 ទីតាំង", "📍 Location"), location),
                replyBtn(
                  L("🛵 ដឹកជញ្ជូន", "🛵 Delivery"),
                  L(`🛵 យើងដឹកជូនក្នុងរង្វង់ ${E("3 គ.ម")} ថ្លៃដឹក ${E("$1")}។ ចុច 🛒 កម្ម៉ង់ ហើយបញ្ចូលអាសយដ្ឋានរបស់អ្នក។`, `🛵 We deliver within ${E("3 km")} for ${E("$1")}. Tap 🛒 Order and add your address.`),
                ),
                replyBtn(L("📶 WiFi", "📶 WiFi"), L(`📶 WiFi៖ ${E("ឈ្មោះ WiFi")}\n🔑 លេខសម្ងាត់៖ ${E("លេខសម្ងាត់")}`, `📶 WiFi: ${E("network name")}\n🔑 Password: ${E("password")}`)),
                replyBtn(L("📞 ទំនាក់ទំនង", "📞 Contact"), contact),
              ],
              columns: "2",
            },
          ],
        },
      },
      {
        id: "auto_reply",
        config: {
          rules: [
            rule(kwHours, hours),
            rule(kwWhere, location),
            rule("wifi, វ៉ាយហ្វាយ", L(`📶 WiFi៖ ${E("ឈ្មោះ WiFi")}\n🔑 លេខសម្ងាត់៖ ${E("លេខសម្ងាត់")}`, `📶 WiFi: ${E("network name")}\n🔑 Password: ${E("password")}`)),
            rule(kwDelivery, L(`🛵 យើងដឹកជូនក្នុងរង្វង់ ${E("3 គ.ម")} ថ្លៃដឹក ${E("$1")}។ វាយ /shop ដើម្បីកម្ម៉ង់។`, `🛵 We deliver within ${E("3 km")} for ${E("$1")}. Type /shop to order.`)),
          ],
          groups: false,
        },
      },
      {
        id: "shop",
        config: {
          command: "shop",
          intro: L("☕ ជ្រើសរើសភេសជ្ជៈ និងនំ រួចចុច «ដាក់ក្នុងកន្ត្រក»។", "☕ Pick your drinks and pastries, then tap “Add to cart”."),
          currency: "USD", lang: locale, keyboardButton: true, askAddress: true, payKhqr: true, payCod: true,
          deliveryZones: [pickup, { name: L("ដឹកជូន (ក្នុងរង្វង់ 3 គ.ម)", "Delivery (within 3 km)"), fee: "1" }],
          freeOver: "10",
        },
      },
      liveChat,
    ],
    products: [
      { name: L("ឡាតេទឹកកក", "Iced latte"), description: L("អេសប្រេស្សូ ទឹកដោះគោស្រស់ និងទឹកកក។ ផ្អែមតិច ឬធម្មតា។", "Espresso, fresh milk and ice. Less sweet or regular."), price: 2.5, category: C.drinks, options: [cupSize, sugar] },
      { name: L("អាមេរិកាណូ", "Americano"), description: L("អេសប្រេស្សូ និងទឹក។", "Espresso and water."), price: 2, category: C.drinks, options: [opt(L("ក្តៅ / ទឹកកក", "Hot / iced"), L("ក្តៅ, ទឹកកក", "Hot, Iced")), cupSize] },
      { name: L("ម៉ាត់ឆាឡាតេ", "Matcha latte"), description: L("តែបៃតងម៉ាត់ឆា ជាមួយទឹកដោះគោស្រស់។", "Matcha green tea with fresh milk."), price: 2.75, category: C.drinks, options: [cupSize, sugar] },
      { name: L("តែក្រូចឆ្មាទឹកកក", "Iced lemon tea"), description: L("តែខ្មៅ ក្រូចឆ្មាស្រស់ និងទឹកកក។", "Black tea, fresh lemon and ice."), price: 1.5, category: C.drinks, options: [sugar] },
      { name: L("នំក្រូសង់", "Croissant"), description: L("នំក្រូសង់ប៊ឺ ដុតថ្មីរៀងរាល់ព្រឹក។", "Butter croissant, baked fresh every morning."), price: 1.75, category: C.pastries },
    ],
  };

  const fashion: Template = {
    id: "fashion",
    emoji: "👗",
    name: L("ហាងសម្លៀកបំពាក់", "Clothing store"),
    tagline: L("លក់សម្លៀកបំពាក់ ណែនាំទំហំ ប្តូរទំនិញ និងផ្សាយទំនិញថ្មីៗ។", "Sell clothes, guide sizes, handle exchanges and announce new arrivals."),
    forWho: L("សម្លៀកបំពាក់ · ស្បែកជើង · កាបូប · គ្រឿងអលង្ការ", "Clothes · shoes · bags · accessories"),
    modules: [
      {
        id: "welcome",
        config: {
          text: L(
            `សួស្តី {first_name}! 👗 សូមស្វាគមន៍មកកាន់ ${E("ឈ្មោះហាង")}។\n\nមើលទំនិញថ្មីៗ ហើយកម្ម៉ង់នៅទីនេះ។ យើងដឹកជញ្ជូនទូទាំងប្រទេស។`,
            `Hi {first_name}! 👗 Welcome to ${E("Shop name")}.\n\nBrowse our latest styles and order right here. We deliver nationwide.`,
          ),
          buttons: [menuBtn(L("🛍 មើលទំនិញ", "🛍 Shop now"), "shop"), menuBtn(L("📏 ទំហំ និងព័ត៌មាន", "📏 Sizes & info"), "menu")],
          columns: "2",
        },
      },
      {
        id: "inline_menu",
        config: {
          menus: [
            {
              command: "menu",
              text: L("📋 ព័ត៌មានហាង", "📋 Shop info"),
              buttons: [
                menuBtn(L("🛍 មើលទំនិញ", "🛍 Shop now"), "shop"),
                replyBtn(
                  L("📏 តារាងទំហំ", "📏 Size guide"),
                  L(
                    `📏 តារាងទំហំ (ទម្ងន់ប្រហែល)\nS · 40–48 គ.ក\nM · 48–55 គ.ក\nL · 55–63 គ.ក\nXL · 63–72 គ.ក\n\n${E("កែតាមទំនិញរបស់អ្នក")}\nមិនប្រាកដ? ផ្ញើកម្ពស់ និងទម្ងន់មកយើង យើងនឹងជួយជ្រើសរើស។`,
                    `📏 Size guide (approximate weight)\nS · 40–48 kg\nM · 48–55 kg\nL · 55–63 kg\nXL · 63–72 kg\n\n${E("adjust to your products")}\nNot sure? Send us your height and weight and we will help.`,
                  ),
                ),
                replyBtn(
                  L("🔄 ការប្តូរទំនិញ", "🔄 Exchanges"),
                  L(`🔄 អាចប្តូរទំហំបានក្នុងរយៈពេល ${E("3 ថ្ងៃ")} បើទំនិញនៅថ្មី និងមានស្លាកដដែល។ សូមរក្សាវិក្កយបត្រ ឬរូបថតការកម្ម៉ង់។`, `🔄 Size exchanges within ${E("3 days")} if the item is unworn with its tag. Keep your order message as proof.`),
                ),
                replyBtn(
                  L("🚚 ដឹកជញ្ជូន", "🚚 Delivery"),
                  L(`🚚 ភ្នំពេញ៖ ${E("$1.50")} · ១ ថ្ងៃ\n🇰🇭 ខេត្ត៖ ${E("$2")} · ២–៣ ថ្ងៃ (តាម ${E("J&T / VET")})`, `🚚 Phnom Penh: ${E("$1.50")} · 1 day\n🇰🇭 Provinces: ${E("$2")} · 2–3 days (by ${E("J&T / VET")})`),
                ),
                replyBtn(L("💳 ការបង់ប្រាក់", "💳 Payment"), payment),
                replyBtn(L("📞 ទំនាក់ទំនង", "📞 Contact"), contact),
              ],
              columns: "2",
            },
          ],
        },
      },
      {
        id: "auto_reply",
        config: {
          rules: [
            rule("ទំហំ, size, សាយ, ធំ, តូច", L("📏 សូមផ្ញើកម្ពស់ និងទម្ងន់មកយើង យើងនឹងណែនាំទំហំដែលសមនឹងអ្នក។ ឬវាយ /menu ដើម្បីមើលតារាងទំហំ។", "📏 Send us your height and weight and we will suggest your size. Or type /menu for the size guide.")),
            rule(kwDelivery, L(`🚚 ភ្នំពេញ ${E("$1.50")} · ខេត្ត ${E("$2")}។ វាយ /shop ដើម្បីកម្ម៉ង់។`, `🚚 Phnom Penh ${E("$1.50")} · provinces ${E("$2")}. Type /shop to order.`)),
            rule("ប្តូរ, exchange, return", L(`🔄 អាចប្តូរទំហំបានក្នុងរយៈពេល ${E("3 ថ្ងៃ")} បើទំនិញនៅថ្មី និងមានស្លាកដដែល។`, `🔄 Size exchanges within ${E("3 days")} if the item is unworn with its tag.`)),
            rule(kwPay, payment),
          ],
          groups: false,
        },
      },
      {
        id: "shop",
        config: {
          command: "shop",
          intro: L("👗 ទំនិញថ្មីៗរបស់យើង។ ចុចលើទំនិញដើម្បីមើលរូប និងព័ត៌មាន។", "👗 Our latest styles. Tap an item to see its photo and details."),
          currency: "USD", lang: locale, keyboardButton: true, askAddress: true, payKhqr: true, payCod: true,
          deliveryZones: ppProvinces,
          freeOver: "",
        },
      },
      liveChat,
      broadcast,
    ],
    products: [
      { name: L("អាវយឺតកប្បាស", "Cotton T-shirt"), description: L("កប្បាស 100% ទន់ និងត្រជាក់។ ទំហំ S–XL។ ពណ៌៖ ស ខ្មៅ ប្រផេះ។", "100% cotton, soft and cool. Sizes S–XL. White, black, grey."), price: 8, category: C.tops, options: [size("S, M, L, XL"), colour(L("ស, ខ្មៅ, ប្រផេះ", "White, Black, Grey"))] },
      { name: L("ខោខូវប៊ូយ", "Slim jeans"), description: L("ខោខូវប៊ូយរាងស្លីម យឺតបន្តិច។ ទំហំ 28–34។", "Slim fit with a little stretch. Sizes 28–34."), price: 15, category: C.bottoms, options: [size("28, 29, 30, 31, 32, 33, 34")] },
      { name: L("រ៉ូបរដូវក្តៅ", "Summer dress"), description: L("ក្រណាត់ស្រាល ពាក់ស្រួល។ ទំហំ S–L។", "Light fabric, easy to wear. Sizes S–L."), price: 18, category: C.dresses, options: [size("S, M, L")] },
      { name: L("អាវក្រណាត់ក្រាស់មានមួក", "Hoodie"), description: L("ក្រណាត់ក្រាស់ កក់ក្តៅ។ ទំហំ M–XXL។", "Warm, thick fabric. Sizes M–XXL."), price: 14, category: C.tops, options: [size("M, L, XL, XXL +1")] },
      { name: L("មួក", "Cap"), description: L("មួកកីឡា អាចកែទំហំបាន។", "Adjustable baseball cap."), price: 6, category: C.accessories },
    ],
  };

  const online: Template = {
    id: "online",
    emoji: "📦",
    name: L("អ្នកលក់អនឡាញ", "Online seller"),
    tagline: L("ទទួលការកម្ម៉ង់ ៧ ថ្ងៃ ២៤ ម៉ោង ឆ្លើយសំណួរដដែលៗដោយស្វ័យប្រវត្តិ។", "Take orders 24/7 and answer the same questions automatically."),
    forWho: L("លក់តាម Facebook / TikTok / Telegram · គ្រឿងសម្អាង · ទំនិញប្រើប្រាស់", "Facebook / TikTok / Telegram sellers · cosmetics · gadgets"),
    modules: [
      {
        id: "welcome",
        config: {
          text: L(
            `សួស្តី {first_name}! 👋 អរគុណដែលចាប់អារម្មណ៍លើ ${E("ឈ្មោះហាង")}។\n\n🛒 កម្ម៉ង់បាន ២៤ ម៉ោង\n🚚 ដឹកជញ្ជូនទូទាំងប្រទេស\n💳 បង់តាម KHQR ឬបង់ពេលទទួលទំនិញ\n\n🎁 អតិថិជនថ្មី៖ ប្រើកូដ NEW10 បញ្ចុះ 10%`,
            `Hi {first_name}! 👋 Thanks for visiting ${E("Shop name")}.\n\n🛒 Order any time, 24/7\n🚚 Nationwide delivery\n💳 Pay by KHQR or cash on delivery\n\n🎁 New customer? Use code NEW10 for 10% off`,
          ),
          buttons: [menuBtn(L("🛒 កម្ម៉ង់ឥឡូវ", "🛒 Order now"), "shop"), menuBtn(L("❓ របៀបកម្ម៉ង់", "❓ How to order"), "menu")],
          columns: "2",
        },
      },
      {
        id: "inline_menu",
        config: {
          menus: [
            {
              command: "menu",
              text: L("❓ សំណួរដែលអតិថិជនសួរញឹកញាប់", "❓ Frequently asked questions"),
              buttons: [
                menuBtn(L("🛒 កម្ម៉ង់ឥឡូវ", "🛒 Order now"), "shop"),
                replyBtn(
                  L("📝 របៀបកម្ម៉ង់", "📝 How to order"),
                  L(
                    "📝 របៀបកម្ម៉ង់\n1️⃣ ចុច 🛒 កម្ម៉ង់ឥឡូវ\n2️⃣ ជ្រើសទំនិញ ហើយដាក់ក្នុងកន្ត្រក\n3️⃣ ចុច «កម្ម៉ង់» រួចផ្ញើលេខទូរស័ព្ទ និងអាសយដ្ឋាន\n4️⃣ បង់តាម KHQR ឬបង់ពេលទទួលទំនិញ\n\nយើងនឹងបញ្ជាក់ការកម្ម៉ង់ក្នុងពេលឆាប់ៗ ✅",
                    "📝 How to order\n1️⃣ Tap 🛒 Order now\n2️⃣ Pick items and add them to your cart\n3️⃣ Tap “Checkout” and send your phone and address\n4️⃣ Pay by KHQR or cash on delivery\n\nWe will confirm your order shortly ✅",
                  ),
                ),
                replyBtn(
                  L("🚚 ដឹកជញ្ជូន", "🚚 Delivery"),
                  L(`🚚 ភ្នំពេញ៖ ${E("$1.50")} · ១ ថ្ងៃ\n🇰🇭 ខេត្ត៖ ${E("$2")} · ២–៣ ថ្ងៃ\n🎁 ដឹកឥតគិតថ្លៃ ពេលទិញលើស ${E("$30")}`, `🚚 Phnom Penh: ${E("$1.50")} · 1 day\n🇰🇭 Provinces: ${E("$2")} · 2–3 days\n🎁 Free delivery over ${E("$30")}`),
                ),
                replyBtn(L("💳 ការបង់ប្រាក់", "💳 Payment"), payment),
                replyBtn(
                  L("✅ ទំនិញពិត?", "✅ Genuine?"),
                  L(`✅ ទំនិញទាំងអស់ជាទំនិញពិត 100%។ ${E("ពន្យល់ពីប្រភពទំនិញរបស់អ្នក")}`, `✅ Every product is 100% genuine. ${E("say where your products come from")}`),
                ),
                replyBtn(L("📞 ទំនាក់ទំនង", "📞 Contact"), contact),
              ],
              columns: "2",
            },
          ],
        },
      },
      {
        id: "auto_reply",
        config: {
          rules: [
            rule(kwPrice, L("💰 តម្លៃទំនិញទាំងអស់មាននៅក្នុងហាង។ វាយ /shop ដើម្បីមើល 🛒", "💰 Every price is in our shop. Type /shop to see them 🛒")),
            rule(kwDelivery, L(`🚚 ភ្នំពេញ ${E("$1.50")} · ខេត្ត ${E("$2")} · ដឹកឥតគិតថ្លៃ ពេលទិញលើស ${E("$30")}។`, `🚚 Phnom Penh ${E("$1.50")} · provinces ${E("$2")} · free over ${E("$30")}.`)),
            rule(kwPay + ", cod", payment),
            rule("មានស្តុក, នៅមាន, stock, available", L("✅ ទំនិញដែលបង្ហាញក្នុង /shop នៅមានស្តុកទាំងអស់។", "✅ Everything in /shop is in stock.")),
          ],
          groups: false,
        },
      },
      {
        id: "shop",
        config: {
          command: "shop",
          intro: L("🛍 ជ្រើសទំនិញ រួចចុច «ដាក់ក្នុងកន្ត្រក»។ បង់តាម KHQR ឬបង់ពេលទទួលទំនិញ។", "🛍 Pick your items and tap “Add to cart”. Pay by KHQR or cash on delivery."),
          currency: "USD", lang: locale, keyboardButton: true, askAddress: true, payKhqr: true, payCod: true,
          deliveryZones: ppProvinces,
          freeOver: "30",
          coupons: [{ code: "NEW10", kind: "percent", value: "10", minTotal: "" }],
        },
      },
      liveChat,
      broadcast,
    ],
    products: [
      { name: L("ឡេការពារកម្តៅថ្ងៃ SPF50", "Sunscreen SPF50"), description: L("ស្រាល មិនស្អិត សមស្របសម្រាប់អាកាសធាតុក្តៅ។ 50ml។", "Light and non-sticky, made for hot weather. 50 ml."), price: 9.5, category: C.skincare },
      { name: L("សេរ៉ូមមុខ", "Face serum"), description: L("ជួយឱ្យស្បែកមុខសើម និងភ្លឺថ្លា។ 30ml។", "Hydrates and brightens. 30 ml."), price: 12, category: C.skincare },
      { name: L("ក្រែមលាបបបូរមាត់", "Lip tint"), description: L("ពណ៌ស្រស់ ជាប់បានយូរ។ មាន ៤ ពណ៌។", "Fresh colour that lasts. 4 shades."), price: 4.5, category: C.makeup, options: [colour(L("ក្រហម, ផ្កាឈូក, ទឹកក្រូច, ត្នោត", "Red, Pink, Orange, Brown"))] },
      { name: L("ស្រោមទូរស័ព្ទ", "Phone case"), description: L("ការពារការធ្លាក់ មានសម្រាប់ iPhone និង Samsung។", "Drop protection. For iPhone and Samsung."), price: 3, category: C.phone, options: [opt(L("ម៉ូដែល", "Model"), "iPhone 15, iPhone 16, iPhone 17, Samsung S25")] },
    ],
  };

  const food: Template = {
    id: "food",
    emoji: "🍜",
    name: L("ម្ហូប និងអាហារដឹកជញ្ជូន", "Restaurant & food delivery"),
    tagline: L("ម៉ឺនុយម្ហូបជាប្រាក់រៀល កម្ម៉ង់មកយក ឬដឹកដល់ផ្ទះ។", "A food menu in riel, for pickup or delivery."),
    forWho: L("ភោជនីយដ្ឋាន · ហាងបាយ · ហាងគុយទាវ · ផ្ទះបាយតាមផ្ទះ", "Restaurants · rice and noodle shops · home kitchens"),
    modules: [
      {
        id: "welcome",
        config: {
          text: L(
            `សួស្តី {first_name}! 🍜 សូមស្វាគមន៍មកកាន់ ${E("ឈ្មោះហាង")}។\n\nម្ហូបក្តៅៗ រៀបចំថ្មីរាល់ថ្ងៃ។ កម្ម៉ង់មកយក ឬឱ្យយើងដឹកដល់ផ្ទះ។`,
            `Hi {first_name}! 🍜 Welcome to ${E("Restaurant name")}.\n\nFresh, hot food every day. Order for pickup or delivery.`,
          ),
          buttons: [menuBtn(L("🍽 មើលម៉ឺនុយ", "🍽 See menu"), "shop"), menuBtn(L("📋 ព័ត៌មានហាង", "📋 Info"), "menu")],
          columns: "2",
        },
      },
      {
        id: "inline_menu",
        config: {
          menus: [
            {
              command: "menu",
              text: L("📋 ព័ត៌មានហាង", "📋 Restaurant info"),
              buttons: [
                menuBtn(L("🍽 មើលម៉ឺនុយ", "🍽 See menu"), "shop"),
                replyBtn(L("🕖 ម៉ោងបើក", "🕖 Hours"), hours),
                replyBtn(L("📍 ទីតាំង", "📍 Location"), location),
                replyBtn(
                  L("🛵 ដឹកជញ្ជូន", "🛵 Delivery"),
                  L(`🛵 ដឹកជូនក្នុងរង្វង់ ${E("5 គ.ម")} ថ្លៃដឹក ${E("4,000៛")}។ ប្រហែល ${E("30–45 នាទី")}។`, `🛵 Delivery within ${E("5 km")} for ${E("4,000៛")}. About ${E("30–45 minutes")}.`),
                ),
                replyBtn(L("🎉 កម្ម៉ង់ច្រើន / ពិធីបុណ្យ", "🎉 Catering"), L(`🎉 ទទួលកម្ម៉ង់សម្រាប់ពិធីបុណ្យ និងការិយាល័យ។ សូមកម្ម៉ង់មុន ${E("1 ថ្ងៃ")}។ សរសេរសារមកយើងបាន។`, `🎉 We cater for parties and offices. Please order ${E("1 day")} ahead — just write to us.`)),
                replyBtn(L("📞 ទំនាក់ទំនង", "📞 Contact"), contact),
              ],
              columns: "2",
            },
          ],
        },
      },
      {
        id: "auto_reply",
        config: {
          rules: [
            rule(kwHours, hours),
            rule(kwWhere, location),
            rule(kwDelivery, L(`🛵 ដឹកជូនក្នុងរង្វង់ ${E("5 គ.ម")} ថ្លៃដឹក ${E("4,000៛")}។ វាយ /shop ដើម្បីកម្ម៉ង់។`, `🛵 Delivery within ${E("5 km")} for ${E("4,000៛")}. Type /shop to order.`)),
            rule("ម៉ឺនុយ, ម្ហូប, menu, food", L("🍽 វាយ /shop ដើម្បីមើលម៉ឺនុយ និងតម្លៃទាំងអស់។", "🍽 Type /shop to see the full menu and prices.")),
          ],
          groups: false,
        },
      },
      {
        id: "shop",
        config: {
          command: "shop",
          intro: L("🍽 ម៉ឺនុយថ្ងៃនេះ។ ជ្រើសម្ហូប រួចចុច «ដាក់ក្នុងកន្ត្រក»។", "🍽 Today's menu. Pick your dishes and tap “Add to cart”."),
          currency: "KHR", lang: locale, keyboardButton: true, askAddress: true, payKhqr: true, payCod: true,
          deliveryZones: [pickup, { name: L("ដឹកជូន (ក្នុងរង្វង់ 5 គ.ម)", "Delivery (within 5 km)"), fee: "4000" }],
          freeOver: "",
        },
      },
      liveChat,
    ],
    products: [
      { name: L("បាយសាច់ជ្រូក", "Grilled pork with rice"), description: L("សាច់ជ្រូកអាំង បាយ ជ្រក់ និងស៊ុបមួយចាន។", "Grilled pork, rice, pickles and a small soup."), price: 8000, category: C.food },
      { name: L("ឡុកឡាក់សាច់គោ", "Beef lok lak"), description: L("សាច់គោឆា បាយ ពងមាន់ និងទឹកម្រេចក្រូចឆ្មា។", "Stir-fried beef with rice, egg and lime-pepper dip."), price: 15000, category: C.food },
      { name: L("បាយឆា", "Fried rice"), description: L("បាយឆាសាច់ជ្រូក ឬសាច់មាន់។", "Fried rice with pork or chicken."), price: 10000, category: C.food, options: [opt(L("សាច់", "Meat"), L("សាច់ជ្រូក, សាច់មាន់, គ្រឿងសមុទ្រ +3000", "Pork, Chicken, Seafood +3000"))] },
      { name: L("នំបញ្ចុក", "Num banh chok"), description: L("នំបញ្ចុកសម្លខ្មែរ ជាមួយបន្លែស្រស់។", "Rice noodles with Khmer green curry and fresh vegetables."), price: 6000, category: C.food },
      { name: L("ទឹកអំពៅ", "Sugarcane juice"), description: L("ទឹកអំពៅស្រស់ ជាមួយក្រូចឆ្មា។", "Fresh sugarcane juice with lime."), price: 3000, category: C.drinks },
    ],
  };

  const services: Template = {
    id: "services",
    emoji: "💇",
    name: L("សេវាកម្ម និងការកក់", "Services & booking"),
    tagline: L("ទទួលការកក់ពេលវេលា ផ្ញើតារាងតម្លៃ និងឆ្លើយសំណួរ។", "Take bookings, share your price list and answer questions."),
    forWho: L("ហាងកាត់សក់ · ស្ប៉ា · ហាងជួសជុល · ថ្នាក់រៀន · គ្លីនិក", "Salons · spas · repair shops · classes · clinics"),
    modules: [
      {
        id: "welcome",
        config: {
          text: L(
            `សួស្តី {first_name}! ✨ សូមស្វាគមន៍មកកាន់ ${E("ឈ្មោះហាង")}។\n\nកក់ពេលវេលានៅទីនេះបានភ្លាមៗ មិនចាំបាច់រង់ចាំទេ។`,
            `Hi {first_name}! ✨ Welcome to ${E("Business name")}.\n\nBook your appointment right here — no waiting.`,
          ),
          buttons: [menuBtn(L("📅 កក់ពេលវេលា", "📅 Book now"), "book"), menuBtn(L("💰 តារាងតម្លៃ", "💰 Prices"), "menu")],
          columns: "2",
        },
      },
      {
        id: "inline_menu",
        config: {
          menus: [
            {
              command: "menu",
              text: L("📋 សេវាកម្មរបស់យើង", "📋 Our services"),
              buttons: [
                menuBtn(L("📅 កក់ពេលវេលា", "📅 Book now"), "book"),
                replyBtn(
                  L("💰 តារាងតម្លៃ", "💰 Price list"),
                  L(
                    `💰 តារាងតម្លៃ\n✂️ កាត់សក់ · ${E("$5")}\n💆 ម៉ាស្សា ១ ម៉ោង · ${E("$12")}\n💅 ធ្វើក្រចក · ${E("$8")}\n\n${E("ដាក់សេវាកម្ម និងតម្លៃរបស់អ្នក")}`,
                    `💰 Price list\n✂️ Haircut · ${E("$5")}\n💆 Massage, 1 hour · ${E("$12")}\n💅 Nails · ${E("$8")}\n\n${E("list your own services and prices")}`,
                  ),
                ),
                replyBtn(L("🕖 ម៉ោងបើក", "🕖 Hours"), hours),
                replyBtn(L("📍 ទីតាំង", "📍 Location"), location),
                replyBtn(L("📞 ទំនាក់ទំនង", "📞 Contact"), contact),
              ],
              columns: "2",
            },
          ],
        },
      },
      {
        id: "lead_form",
        config: {
          command: "book",
          intro: L("📅 កក់ពេលវេលា — សំណួរតែ ៤ ប៉ុណ្ណោះ។ វាយ /cancel ដើម្បីឈប់។", "📅 Book an appointment — just 4 questions. Type /cancel to stop."),
          questions: [
            { text: L("តើអ្នកឈ្មោះអ្វី?", "What is your name?"), type: "text", choices: "" },
            { text: L("សូមផ្ញើលេខទូរស័ព្ទរបស់អ្នក។", "Please share your phone number."), type: "phone", choices: "" },
            { text: L("តើអ្នកចង់បានសេវាកម្មអ្វី?", "Which service would you like?"), type: "choice", choices: L("✂️ កាត់សក់, 💆 ម៉ាស្សា, 💅 ធ្វើក្រចក, ផ្សេងទៀត", "✂️ Haircut, 💆 Massage, 💅 Nails, Other") },
            { text: L("ថ្ងៃ និងម៉ោងណាដែលអ្នកចង់មក? (ឧ. ថ្ងៃសៅរ៍ ម៉ោង ៣ រសៀល)", "Which day and time suit you? (e.g. Saturday 3 pm)"), type: "text", choices: "" },
          ],
          done: L("✅ អរគុណ {first_name}! យើងបានទទួលការកក់របស់អ្នក ហើយនឹងទាក់ទងទៅបញ្ជាក់ក្នុងពេលឆាប់ៗ។", "✅ Thank you {first_name}! We received your booking and will contact you shortly to confirm."),
        },
      },
      {
        id: "auto_reply",
        config: {
          rules: [
            rule(kwPrice, L("💰 វាយ /menu ដើម្បីមើលតារាងតម្លៃ ឬ /book ដើម្បីកក់ពេលវេលា។", "💰 Type /menu for our prices or /book to book.")),
            rule("កក់, ណាត់, book, appointment", L("📅 វាយ /book ដើម្បីកក់ពេលវេលា។", "📅 Type /book to book an appointment.")),
            rule(kwHours, hours),
            rule(kwWhere, location),
          ],
          groups: false,
        },
      },
      liveChat,
    ],
    products: [],
  };

  const store: Template = {
    id: "store",
    emoji: "🏪",
    name: L("ហាងទូទៅ / អ្នកលក់ផ្សេងៗ", "General store / other sellers"),
    tagline: L("ចំណុចចាប់ផ្តើមសម្រាប់អាជីវកម្មគ្រប់ប្រភេទ៖ ហាង ម៉ឺនុយ និងចម្លើយស្វ័យប្រវត្តិ។", "A starting point for any business: a shop, a menu and automatic answers."),
    forWho: L("ម៉ាត · គ្រឿងទេស · សម្ភារៈ · កសិផល · អ្នកលក់ផ្សេងៗ", "Marts · groceries · supplies · farm produce · any seller"),
    modules: [
      {
        id: "welcome",
        config: {
          text: L(
            `សួស្តី {first_name}! 🏪 សូមស្វាគមន៍មកកាន់ ${E("ឈ្មោះហាង")}។\n\nមើលទំនិញ និងកម្ម៉ង់នៅទីនេះបានភ្លាមៗ។`,
            `Hi {first_name}! 🏪 Welcome to ${E("Shop name")}.\n\nBrowse and order right here.`,
          ),
          buttons: [menuBtn(L("🛒 ទិញទំនិញ", "🛒 Shop"), "shop"), menuBtn(L("📋 ព័ត៌មាន", "📋 Info"), "menu")],
          columns: "2",
        },
      },
      {
        id: "inline_menu",
        config: {
          menus: [
            {
              command: "menu",
              text: L("📋 ព័ត៌មានហាង", "📋 Shop info"),
              buttons: [
                menuBtn(L("🛒 ទិញទំនិញ", "🛒 Shop"), "shop"),
                replyBtn(L("🕖 ម៉ោងបើក", "🕖 Hours"), hours),
                replyBtn(L("📍 ទីតាំង", "📍 Location"), location),
                replyBtn(L("🚚 ដឹកជញ្ជូន", "🚚 Delivery"), L(`🚚 ថ្លៃដឹក ${E("$1")}។ ដឹកឥតគិតថ្លៃ ពេលទិញលើស ${E("$20")}។`, `🚚 Delivery ${E("$1")}. Free over ${E("$20")}.`)),
                replyBtn(L("💳 ការបង់ប្រាក់", "💳 Payment"), payment),
                replyBtn(L("📞 ទំនាក់ទំនង", "📞 Contact"), contact),
              ],
              columns: "2",
            },
          ],
        },
      },
      {
        id: "auto_reply",
        config: {
          rules: [
            rule(kwHours, hours),
            rule(kwWhere, location),
            rule(kwPrice, L("💰 វាយ /shop ដើម្បីមើលទំនិញ និងតម្លៃទាំងអស់។", "💰 Type /shop to see every product and price.")),
            rule(kwPay, payment),
          ],
          groups: false,
        },
      },
      {
        id: "shop",
        config: {
          command: "shop",
          intro: L("🛒 ជ្រើសទំនិញ រួចចុច «ដាក់ក្នុងកន្ត្រក»។", "🛒 Pick your items and tap “Add to cart”."),
          currency: "USD", lang: locale, keyboardButton: true, askAddress: true, payKhqr: true, payCod: true,
          deliveryZones: [pickup, { name: L("ដឹកជូន", "Delivery"), fee: "1" }],
          freeOver: "20",
        },
      },
      liveChat,
    ],
    products: [
      { name: L("ទឹកសុទ្ធ 1.5L", "Drinking water 1.5 L"), description: L("ទឹកសុទ្ធ ១ ដប។", "One bottle."), price: 0.5, category: C.drinks },
      { name: L("អង្ករ 5 គ.ក", "Rice 5 kg"), description: L("អង្ករផ្កាម្លិះ។", "Jasmine rice."), price: 6, category: C.groceries },
      { name: L("ប្រេងឆា 1L", "Cooking oil 1 L"), description: L("ប្រេងសណ្តែក ១ លីត្រ។", "Soybean oil, 1 litre."), price: 2.5, category: C.groceries },
      { name: L("មីកញ្ចប់ (១ កេស)", "Instant noodles (box of 30)"), description: L("មី ៣០ កញ្ចប់។", "30 packs."), price: 9, category: C.groceries },
    ],
  };

  return [coffee, fashion, online, food, services, store];
}

const cache: Partial<Record<Locale, Template[]>> = {};
/** Every template, with texts in the given language. */
export const getTemplates = (locale: Locale) => (cache[locale] ??= build(locale));
export const getTemplate = (id: string, locale: Locale) => getTemplates(locale).find((t) => t.id === id);

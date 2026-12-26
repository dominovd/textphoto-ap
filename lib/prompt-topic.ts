/**
 * Coarse topic of an edit request, for /admin/stats: how many people edit
 * products and how many edit people. Only the topic is counted, never the text.
 * Words decide, the photo is not looked at, so "change the background" is
 * "unclear" and the product share is a lower bound.
 */
export type PromptTopic = "product" | "person" | "animal" | "unclear";

const PRODUCT =
  /(?<!\p{L})(products?|product photo|packshot|e-?commerce|amazon|etsy|ebay|shopify|listing|catalog(?:ue)?|packag(?:e|ing)|bottles?|jars?|mugs?|candles?|perfume|cosmetics?|jewel(?:ry|lery)|necklace|earrings?|handbags?|sneakers?|shoes? on|sofa|furniture|mockup|brand|label|logo|advert\p{L}*|promo\p{L}*|producto?s?|produkte?|produits?|prodott[oi]|ürün\p{L}*|товар\p{L}*|упаковк\p{L}*|этикетк\p{L}*|маркетплейс\p{L}*)(?!\p{L})|商品|产品|منتج/iu;
const PERSON =
  /(?<!\p{L})(m[ae]n|wom[ae]n|girls?|boys?|person|people|guy|lady|face|hair|beard|skin|smile|eyes?|teeth|body|shirt|dress|suit|jacket|sweater|jeans|bikini|clothes|clothing|outfit|glasses|sunglasses|portrait|selfie|headshot|m(?:y|e) (?:wife|husband|friend|son|daughter)|him|her|she|he|mujer|hombre|chica|ropa|pelo|cara|frau|mann|haare|gesicht|femme|homme|cheveux|visage|donna|uomo|mulher|homem|cabelo|kadın|erkek|kobiet\p{L}*|женщин\p{L}*|мужчин\p{L}*|девушк\p{L}*|парн\p{L}*|лиц[оа]|волос\p{L}*|одежд\p{L}*|жінк\p{L}*|чоловік\p{L}*|дівчин\p{L}*|облич\p{L}*|одяг\p{L}*)(?!\p{L})|女|男|脸|头发|امرأة|رجل/iu;
const ANIMAL =
  /(?<!\p{L})(dogs?|pupp(?:y|ies)|cats?|kittens?|pets?|horses?|birds?|perros?|gatos?|hund\p{L}*|katze\p{L}*|chiens?|chats?|cane|gatto|собак\p{L}*|кот|кошк\p{L}*|кіт|кішк\p{L}*)(?!\p{L})|狗|猫/iu;

export function promptTopic(prompt: string): PromptTopic {
  if (PRODUCT.test(prompt)) return "product";
  if (PERSON.test(prompt)) return "person";
  if (ANIMAL.test(prompt)) return "animal";
  return "unclear";
}

#!/usr/bin/env python3
"""商品LP自動生成スクリプト

愛華楼の自社商品（肉焼売・海老焼売・ニラまんじゅう等）の個別LPと
商品一覧ページ（aikaro.jp/products/）を生成する。

商品データはこのスクリプト内で管理（後日マスタDB化も可能）。

実行: python3 scripts/generate_product_lps.py
"""

import json
import re
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS_DIR = ROOT / "products"

# 上の帯・下の看板・見た目の読み込みは、下のページ共通の部品（scripts/sub_parts.py）から
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sub_parts import HEAD_LINKS, header_html, footer_html  # noqa: E402

PRODUCTS = [
    {
        "slug": "yakishoronpo",
        "name": "焼き小籠包",
        "name_en": "Yaki Xiaolongbao",
        "image": "/images/yakishoronpo2.jpg",
        "tagline": "外カリッ！中ジュワ〜！コラーゲンスープが美味しい人気の品",
        "description": "1度は食べてみたい一品！焼くことで皮はカリッと、中からコラーゲンたっぷりのスープがあふれ出します。",
        "weight": "1個 45g",
        # HPでは4個入・6個入・10個入で売る（2026-12-05 社長決定・12/06「6個と10個も足しといて」）。
        # 値段はトップページ index.html の注文フォーム（4個 ¥855・6個 ¥1,282・10個 ¥2,137）と同じ。
        # 6個・10個は4個の倍数ではない「行ごとの実額」。入数・値段を変えるときは index.html の
        # 注文行・サイズボタンと、催事アプリ order_mgmt/hp_pricing.py の HP_PACK_PRICES も一緒に直すこと。
        "price_original": 900,
        "price_hp": 855,
        "unit_text": "4個（税込）",
        "size_variants": [
            {"label": "4個入", "price_original": 900, "price_hp": 855},
            {"label": "6個入", "price_original": 1350, "price_hp": 1282},
            {"label": "10個入", "price_original": 2250, "price_hp": 2137},
        ],
        # 内容量の注記。入数で選ぶ商品は1個の重さも残す
        "weight_note": "4個入・6個入・10個入（1個 45g）",
        "allergens_icons": ["小麦"],
        "allergens_full": "小麦・大豆・豚肉・鶏肉・ゼラチン・ごま",
        "ingredients": "豚肉(国産)、オイスターソース(香港製造)、砂糖、野菜（玉葱、ねぎ）、胡麻油、胡椒、ゼラチン、醤油、食塩、チキンパウダー、皮（小麦粉(国内製造)、イースト）（一部に小麦・大豆・豚肉・鶏肉・ゼラチン・ごまを含む）／調味料（アミノ酸等）、香料、増粘剤(加工デンプン)、カラメル色素、ベーキングパウダー、アルコール、乳化剤（ソルビタン脂肪酸エステル）、V.C.",
        "nutrition": {
            "kcal": "—",
            "protein": "4.1g",
            "fat": "5.4g",
            "carb": "—",
            "salt": "0.44g",
        },
        # 温め方は2つ（2026-12-12 社長決定）：手軽なら電子レンジ・おいしく食べるならフライパンの蒸し焼き。
        # 数字はトップ index.html の「焼き小籠包の温め方」「焼き小籠包の焼き方」と同じ。直す時は両方を一緒に。
        "cooking_methods": [
            ("simple", "手軽に：電子レンジ", "お皿に移し、ラップをかけずに温める。2個で1分10秒、4個で2分が目安。温め中にふくらんできたら出来上がりのサイン。ふくらみすぎると皮が破れてスープが出る場合があるので、様子を見ながら温めてください。"),
            ("simple", "おいしく：フライパンで蒸し焼き", "フライパンに油をひき、凍ったまま並べる。差し水を入れフタをして3〜5分蒸し焼き。水分が飛んだらフタを取り、底面がカリッとするまで焼き上げる。"),
        ],
        "storage": "冷凍（−18℃以下）で保存",
        "supplier_note": "製造者: 株式会社 王府井（神奈川県横浜市）",
        # 「人気No.1」は外した（No.1 ではない・2026-12-12 社長）
        "tag": "人気の品",
    },
    {
        "slug": "nikushumai",
        "name": "肉焼売",
        "name_en": "Pork Shumai",
        "image": "/images/nikushyumai.jpg",
        "tagline": "国産豚肉ジューシー、タレ要らずの定番点心",
        "description": "国産豚肉をふんだんに使った、タレの要らないにくにくジューシーな焼売。一口噛むと肉汁があふれる、箸が止まらない一品です。",
        "weight": "1個 40g",
        "price_original": 800,
        "price_hp": 760,
        "unit_text": "4個（税込）",
        "allergens_icons": ["小麦", "卵"],
        "allergens_full": "小麦・卵・ごま・大豆・豚肉",
        "ingredients": "豚肉(国産)、玉葱、皮（小麦粉(国内製造)、でん粉）、片栗粉、背脂、砂糖、オイスターソース、清酒、ごま油、生姜、ラード、卵白、食塩、コショウ、醤油（一部に小麦・卵・ごま・大豆・豚肉を含む）／調味料（アミノ酸等）、加工でん粉、ソルビトール、酒精、酸味料",
        "nutrition": {
            "kcal": "72kcal",
            "protein": "4.19g",
            "fat": "3.41g",
            "carb": "3.51g",
            "salt": "0.45g",
        },
        "cooking_methods": [
            ("raw", "🔹 生冷凍", "蒸し器または鍋に水を入れ沸騰させ、凍ったまま並べてフタをして10〜15分蒸す"),
            ("cooked", "🔥❄️ 加熱済冷凍", "霧吹き等で水をかけ、電子レンジで4個あたり600W約1分／500W約1分20秒"),
        ],
        # 蒸し時間は 10〜15分（2026-12-12 社長決定。トップ index.html と同じ）
        "storage": "冷凍（−18℃以下）で保存",
        "supplier_note": "製造者: 株式会社今津屋（福岡県福津市花見が丘3-22-20）",
        "tag": "定番",
    },
    {
        "slug": "ebi-shumai",
        "name": "海老焼売",
        "name_en": "Shrimp Shumai",
        "image": "/images/ebi-shumai.jpg",
        "tagline": "海老プリプリ、新食感のえび焼売",
        "description": "海老をふんだんに使ったプリプリ感がやみつきになる新食感！これぞ海老焼売という存在感のある一品です。",
        "weight": "1個 40g",
        "price_original": 800,
        "price_hp": 760,
        "unit_text": "4個（税込）",
        "allergens_icons": ["えび", "小麦", "卵"],
        "allergens_full": "えび・小麦・卵・ごま・大豆・豚肉",
        "ingredients": "えび(インドネシア産)、筍、皮（小麦粉(国内製造)、でん粉）、背脂、コーンスターチ、砂糖、醤油、ラード、卵白、ねりごま、生姜、ごま油、清酒、食塩（一部にえび・小麦・卵・ごま・大豆・豚肉を含む）／調味料（アミノ酸等）、加工でん粉、ソルビトール、酒精、酸味料",
        "nutrition": {
            "kcal": "77kcal",
            "protein": "6.08g",
            "fat": "1.56g",
            "carb": "6.03g",
            "salt": "0.38g",
        },
        "cooking_methods": [
            ("raw", "🔹 生冷凍", "蒸し器または鍋に水を入れ沸騰させ、凍ったまま並べてフタをして10〜15分蒸す"),
            ("cooked", "🔥❄️ 加熱済冷凍", "霧吹き等で水をかけ、電子レンジで4個あたり600W約1分／500W約1分20秒"),
        ],
        # 蒸し時間は 10〜15分（2026-12-12 社長決定。トップ index.html と同じ）
        "storage": "冷凍（−18℃以下）で保存",
        "supplier_note": "製造者: 株式会社今津屋（福岡県福津市花見が丘3-22-20）",
        "tag": "おすすめ",
    },
    {
        "slug": "niraniku",
        "name": "肉にら饅頭",
        "name_en": "Nira-Niku Manju",
        "image": "/images/niraniku.jpg",
        "tagline": "肉とニラのジューシーな相性、お酒の肴にも最高",
        "description": "餃子の一種、お酒の肴、ご飯のお供！肉とニラの相性が堪らない肉たっぷりなニラ饅頭。香ばしく焼き上げて出来上がりです。",
        "weight": "1個 30g",
        "price_original": 800,
        "price_hp": 760,
        "unit_text": "4個（税込）",
        "allergens_icons": ["小麦", "卵"],
        "allergens_full": "小麦・卵・ごま・大豆・豚肉",
        "ingredients": "豚肉(国産)、ニラ、玉葱、皮（小麦粉(国内製造)、でん粉）、片栗粉、背脂、醤油、砂糖、オイスターソース、生姜、清酒、ごま油、卵白、食塩、コショウ（一部に小麦・卵・ごま・大豆・豚肉を含む）／調味料（アミノ酸等）、加工でん粉、ソルビトール、酒精、酸味料",
        "nutrition": {
            "kcal": "57kcal",
            "protein": "3.28g",
            "fat": "2.52g",
            "carb": "3.49g",
            "salt": "0.32g",
        },
        "cooking_methods": [
            ("raw", "🔹 生冷凍", "フライパン（テフロン加工は油なし）に凍ったまま並べ、差し水を少量入れフタをして蒸し焼き。皮が半透明になったらフタを取り、両面をカリッと焼き上げる"),
            ("cooked", "🔥❄️ 加熱済冷凍", "フライパン（テフロン加工は油なし）に凍ったまま並べ、両面が狐色になるまで焼く"),
        ],
        "storage": "冷凍（−18℃以下）で保存",
        "supplier_note": "製造者: 株式会社今津屋（福岡県福津市花見が丘3-22-20）",
        "tag": "定番",
    },
    {
        "slug": "chimaki",
        "name": "ちまき",
        "name_en": "Chinese Chimaki",
        "image": "/images/chimaki.jpg",
        "tagline": "豚肉角煮入りモッチモチ、何個でも食べられる",
        "description": "豚肉角煮が入ったモッチモチなちまき！何個でも食べてしまう飽きの来ない一品です。",
        "weight": "1個 60g",
        # HPでは2個入から売る（2026-12-06 社長決定「じゃ2個からで」）。1個売りはしない。
        # 値段はトップページ index.html の注文フォーム（2個 ¥744・4個 ¥1,488・6個 ¥2,232）と同じ。
        # 入数・値段を変えるときは index.html の注文行・カードと一緒に直すこと。
        "price_original": 784,
        "price_hp": 744,
        "unit_text": "2個（税込）",
        "size_variants": [
            {"label": "2個入", "price_original": 784, "price_hp": 744},
            {"label": "4個入", "price_original": 1568, "price_hp": 1488},
            {"label": "6個入", "price_original": 2352, "price_hp": 2232},
        ],
        # 内容量の注記。入数で選ぶ商品は1個の重さも残す（無い商品は従来どおり自動）
        "weight_note": "2個入・4個入・6個入（1個 60g）",
        "allergens_icons": ["小麦", "えび", "かに"],
        "allergens_full": "小麦・えび・かに・豚肉・大豆・鶏肉・りんご・ゼラチン・ごま",
        "ingredients": "もち米、豚肉、椎茸、醤油、香味油、ラード、干しエビ、干し大根、ポーク、チキンエキス、中国醤油、揚げネギ、砂糖、赤ワイン、清酒、ごま油、大豆油、にんにく、醸造酒、食塩、桂花醤、豆鼓、香辛料、生姜（一部に小麦・えび・かに・豚肉・大豆・鶏肉・りんご・ゼラチン・ごまを含む）／調味料（アミノ酸等）",
        "nutrition": {
            "kcal": "132kcal",
            "protein": "3.4g",
            "fat": "5.7g",
            "carb": "16.7g",
            "salt": "0.66g",
        },
        "cooking_methods": [
            ("simple", "電子レンジの場合", "軽く水にくぐらせてお皿に移し、電子レンジで1分30秒温める（1個あたり）。"),
            ("simple", "蒸し器の場合", "蒸し器で約10分蒸す。"),
        ],
        "storage": "冷凍（−18℃以下）で保存",
        # 仕入れ品。仕入れ先の名前はHPに載せない（社長決定 2026-12-12）＝販売者（当社）だけ出す。住所は付けない。
        "supplier_note": "販売者: 株式会社今津屋",
        "tag": "人気",
    },
    {
        "slug": "nikuman",
        "name": "肉まん",
        "name_en": "Pork Bun",
        "image": "/images/nikuman.jpg",
        "tagline": "ふっくら生地に具がぎっしり、ボリューム満点",
        "description": "手作りの皮にこだわったふっくら生地に合う餡が絶妙な肉まん。具がぎっしり入ってボリューム感たっぷり！1度食べると味が忘れられない一品。",
        "weight": "1個 120g",
        "price_original": 540,
        "price_hp": 513,
        "unit_text": "1個（税込）",
        "allergens_icons": ["小麦", "乳"],
        "allergens_full": "小麦・大豆・乳・豚肉・ごま・ゼラチン",
        "ingredients": "小麦粉、食塩、大豆粉、イースト、ラード、豚肉、玉葱、椎茸、醤油、砂糖、ねぎ、ごま油、中国醤油、桂花醤、香辛料、生姜、ゼラチン、でん粉、香味油、みりん、長ネギ、粉末水あめ、大豆、ごま（一部に小麦・大豆・乳・豚肉・ごま・ゼラチンを含む）／調味料（アミノ酸等）、酸味料",
        "nutrition": {
            "kcal": "266kcal",
            "protein": "9.0g",
            "fat": "7.1g",
            "carb": "41.8g",
            "salt": "0.96g",
        },
        "cooking_methods": [
            ("simple", "電子レンジの場合", "皮を軽く水で濡らし、ラップをせずに電子レンジで1分温める（1個あたり）。蒸したようにふっくらと仕上がります。"),
            ("simple", "蒸し器の場合", "蒸し器で約10〜15分蒸し上げる。"),
        ],
        "storage": "冷凍（−18℃以下）で保存",
        # 仕入れ品。仕入れ先の名前はHPに載せない（社長決定 2026-12-12）＝販売者（当社）だけ出す。住所は付けない。
        "supplier_note": "販売者: 株式会社今津屋",
        "tag": "ボリューム",
    },
    {
        "slug": "kakuni-burger",
        "name": "角煮バーガー",
        "name_en": "Kakuni Burger",
        "image": "/images/kakuni-burger.jpg",
        "tagline": "甘だれ角煮を割りパンに挟んだ堪らない一品",
        "description": "じっくりコトコトに煮込んだ甘だれの角煮を、割りパンに挟んだ堪らない一品。中華風バーガーをお楽しみください。",
        "weight": "1個 90g",
        "price_original": 540,
        "price_hp": 513,
        "unit_text": "1個（税込）",
        "allergens_icons": ["小麦", "卵", "かに"],
        "allergens_full": "小麦・卵・かに・豚肉・大豆・ゼラチン",
        "ingredients": "小麦粉、食塩、大豆粉、イースト、ラード、加工卵黄、豚肉、醤油、砂糖、生姜、長ネギ、清酒、赤ワイン、桂花醤、豆鼓、中国醤油、でん粉、大豆油、香味料（一部に小麦・卵・かに・豚肉・大豆・ゼラチンを含む）／醸造酒、香辛料、膨張剤、増粘剤、調味料（アミノ酸等）",
        "nutrition": {
            "kcal": "280kcal",
            "protein": "8.3g",
            "fat": "13.8g",
            "carb": "30.6g",
            "salt": "0.27g",
        },
        "cooking_methods": [
            ("simple", "電子レンジの場合", "皮を軽く水で濡らし、ラップをせずに電子レンジで1分温める（1個あたり）。蒸したようにふっくらと仕上がります。"),
        ],
        "storage": "冷凍（−18℃以下）で保存",
        # 仕入れ品。仕入れ先の名前はHPに載せない（社長決定 2026-12-12）＝販売者（当社）だけ出す。住所は付けない。
        "supplier_note": "販売者: 株式会社今津屋",
        "tag": "ボリューム",
        # 一時お休み（2026-12-10 社長承認）。商品ページ・商品一覧・リンク集に「ただいまお休み中」の札とこの文を出し、
        # 商品ページの「通販で注文」「LINEで注文」を外す。再開する時はこの1行を消して生成し直す
        # （トップ index.html の data-oyasumi・disabled・お知らせの箱も一緒に外す）。
        "oyasumi": "角煮バーガーは、ただいま製造の都合によりお休みしております。再開の際はこちらでお知らせいたします。",
    },
    {
        "slug": "charshuman",
        "name": "チャーシューまん",
        "name_en": "Char Siu Bun",
        "image": "/images/charshuman.jpg",
        "tagline": "ミルク練り込みの細やかな生地にチャーシュー餡",
        "description": "ミルクを練りこんだキメの細かい生地！チャーシュー餡を包んだ飲茶！おやつなど小腹の空いた時にぴったり！",
        "weight": "1個 50g",
        # HPでは2個入から売る（2026-12-06 社長決定「じゃ2個からで」）。1個売りはしない。
        # 値段はトップページ index.html の注文フォーム（2個 ¥744・4個 ¥1,488・6個 ¥2,232）と同じ。
        # 入数・値段を変えるときは index.html の注文行・カードと一緒に直すこと。
        "price_original": 784,
        "price_hp": 744,
        "unit_text": "2個（税込）",
        "size_variants": [
            {"label": "2個入", "price_original": 784, "price_hp": 744},
            {"label": "4個入", "price_original": 1568, "price_hp": 1488},
            {"label": "6個入", "price_original": 2352, "price_hp": 2232},
        ],
        # 内容量の注記。入数で選ぶ商品は1個の重さも残す（無い商品は従来どおり自動）
        "weight_note": "2個入・4個入・6個入（1個 50g）",
        "allergens_icons": ["小麦", "卵"],
        "allergens_full": "小麦・卵・豚肉・大豆・ごま",
        "ingredients": "小麦粉、卵白、ラード、小麦たん白、イースト、大豆粉、豚肉、砂糖、醤油、香味油、でん粉、中国醤油、玉葱、生姜、長ネギ、オイスターソース、食塩、ごま油、大豆油、味噌、芝麻醤、醸造酒、紅南乳、甘味噌、香辛料（一部に小麦・卵・豚肉・大豆・ごまを含む）／膨張剤、増粘剤、調味料（アミノ酸等）、安定剤、着色料、リン酸塩、酢酸Na、香料、ビタミンB1",
        "nutrition": {
            "kcal": "118kcal",
            "protein": "3.4g",
            "fat": "2.9g",
            "carb": "19.7g",
            "salt": "0.75g",
        },
        "cooking_methods": [
            ("simple", "電子レンジの場合", "皮を軽く水で濡らし、ラップをせずに電子レンジで1分温める（1個あたり）。蒸したようにふっくらと仕上がります。"),
            ("simple", "蒸し器の場合", "蒸し器で約8〜10分蒸し上げる。"),
        ],
        "storage": "冷凍（−18℃以下）で保存",
        # 仕入れ品。仕入れ先の名前はHPに載せない（社長決定 2026-12-12）＝販売者（当社）だけ出す。住所は付けない。
        "supplier_note": "販売者: 株式会社今津屋",
        "tag": "おやつ",
    },
    {
        "slug": "zasai",
        "name": "ザーサイ",
        "name_en": "Zha Cai (Pickled Mustard)",
        "image": "/images/zasai.jpg",
        "tagline": "食物繊維豊富な中華のお漬物、お酒の肴やラーメンに",
        "description": "中華のお漬物、食物繊維が豊富でお酒の肴に！ご飯のお供！1度食べるとやみつきになる事間違いなし！ラーメンにも相性抜群！",
        "weight": "140g",
        "price_original": 800,
        "price_hp": 760,
        "unit_text": "140g（税込）",
        "allergens_icons": ["大豆", "ごま"],
        "allergens_full": "大豆・ごま（※特定原材料8品目には該当なし）",
        "ingredients": "ザーサイ(中国)、漬け原材料（還元水飴、アミノ酸液、胡麻油、食塩、ラー油、植物油）（一部に大豆・ごまを含む）／調味料（アミノ酸等）、塩化Ca、酸味料、保存料（ソルビン酸K）、香辛料抽出物",
        "nutrition": {
            "kcal": "102kcal",
            "protein": "2.4g",
            "fat": "6.0g",
            "carb": "11.3g",
            "salt": "3.4g",
            "note": "100g当たり",
        },
        "cooking_methods": [
            ("simple", "おすすめの召し上がり方", "そのままお召し上がりいただけます。ラーメンの具、ご飯のお供、お酒の肴にどうぞ。要冷蔵（10℃以下で保存）。"),
        ],
        # 3サイズとも「要冷蔵」で通す（2026-09-17 社長判断・蒸し返さない）
        "storage": "要冷蔵（10℃以下で保存）",
        "supplier_note": "製造者: マニハ食品株式会社（群馬県）",
        "tag": "やみつき",
        # 内容量ごとの実額（税込）。倍率ではないのでサイズごとに定価・HP価格を持つ。
        # トップページ index.html の注文フォームの実額と必ず一致させること。
        #
        # ┌──────────────────────────────────────────────────────────────┐
        # │ 【1kg は一時的に非表示中】2026-09-17（社長判断）                │
        # │  恒久的な廃止ではない。再開の指示が出たら下の 1〜4 を戻す。      │
        # │  ※ 取り下げの事情は社内記録のみ。HP（ページ本文）には書かない。 │
        # │                                                                │
        # │ ＜再開手順＞                                                   │
        # │  0) いちばん簡単な方法: 取り下げコミット                        │
        # │     「ザーサイの1kgサイズを一旦取り下げ」を git revert する。    │
        # │     それで 1〜4 がまとめて戻る。手で戻す場合は以下。            │
        # │  1) このすぐ下のコメント行（1kg の1行）の「# 」を外す。         │
        # │  2) python3 scripts/generate_product_lps.py を実行。            │
        # │     → products/zasai/index.html の価格表・内容量注記・          │
        # │       構造化データ（JSON-LD の Offer）が自動で戻る。            │
        # │  3) index.html の2か所にボタンを戻す。                          │
        # │     ・商品カード .menu-size-select[data-product="ザーサイ"]     │
        # │       <button type="button" class="menu-size-btn"              │
        # │         onclick="selectSize(this)"                             │
        # │         data-unit-label="1kg">1kg ¥5,428</button>               │
        # │     ・注文フォーム .order-product-row.has-unit-size の          │
        # │       .order-size-select                                       │
        # │       <button type="button" class="order-size-btn"              │
        # │         onclick="selectOrderUnitSize(this)"                     │
        # │         data-unit-price="5428" data-unit-orig="5714"            │
        # │         data-unit-label="1kg">1kg</button>                     │
        # │  4) products/index.html のザーサイの価格表記を                   │
        # │     「¥760〜 / 140g・280g・1kg（税込）」に戻す。                │
        # │  5) 念のため app.js のコメント（140g/280g と書いた3か所）も      │
        # │     1kg を含む表記に戻す（処理には影響しない）。                 │
        # └──────────────────────────────────────────────────────────────┘
        "size_variants": [
            {"label": "140g", "price_original": 800, "price_hp": 760},
            {"label": "280g", "price_original": 1600, "price_hp": 1520},
            # ↓ここが1kg。非表示中。再開するときは行頭の「# 」を外す。
            # {"label": "1kg", "price_original": 5714, "price_hp": 5428},
        ],
    },
    {
        # モンゴル茶（2026-12-12 社長決定でページを作った）。点心ではないので 5%OFF の対象外＝定価（price_original）は持たない。
        # 値段はトップ index.html の注文フォーム（1袋 ¥4,000・2袋 ¥7,500・3袋 ¥10,800）と同じ。変える時は両方を一緒に。
        # 保存方法は常温（社長 2026-12-12）。製造者＝芳子のお茶本舗（社長 2026-12-12・会社名だけで住所は書かない）。
        # 原材料・アレルゲンは袋の表示で確認中＝確認が取れたら "ingredients"・"allergens_icons"・"allergens_full" を足して生成し直す
        # （キーが無い間は、その欄をページに出さない。仮の中身や「確認中」は書かない）。
        "slug": "mongol-tea",
        "name": "モンゴル茶",
        "name_en": "Mongolian Tea",
        "image": "/images/mongol-tea.jpg",
        "tagline": "モンゴル伝統のお茶、1袋30個入り",
        "description": "モンゴル伝統のお茶。1袋30個入り。まとめ買いがお得です。",
        "supplier_note": "製造者: 芳子のお茶本舗",
        "weight": "1袋30個入",
        "price_hp": 4000,
        "unit_text": "1袋30個入（税込）",
        "size_variants": [
            {"label": "1袋セット", "price_hp": 4000},
            {"label": "2袋セット", "price_hp": 7500},
            {"label": "3袋セット", "price_hp": 10800},
        ],
        "weight_note": "1袋30個入",
        "no_discount": True,
        "storage": "常温（直射日光・高温多湿を避けて）で保存",
        "tag": "新商品",
    },
]


def plain_label(label):
    """調理方法の札の頭に付いている絵文字（🔹・🔥❄️）を外す。台帳の文字はそのまま、画面に出す時だけ。
    札の色分け（生冷凍＝白い枠／加熱済冷凍＝朱）は sub.css の .pp-cook-badge が受け持つ。"""
    return re.sub(r'^[^0-9A-Za-zぁ-んァ-ヶ一-龠]+', '', label)


def render_product_lp(p):
    """商品LP HTML"""
    title = f"{p['name']}｜本格中華 愛華楼"
    description = f"{p['name']} — {p['tagline']}。{p['description'][:60]}…"
    canonical = f"https://aikaro.jp/products/{p['slug']}/"

    allergens_icons_html = "".join(
        f'<span class="pp-allergen-icon">{escape(a)}</span>' for a in p.get("allergens_icons", [])
    )

    cook_blocks = []
    badge_class = {"raw": "raw", "cooked": "cooked", "simple": "simple"}
    for kind, label, body in p.get("cooking_methods", []):
        bc = badge_class.get(kind, "simple")
        cook_blocks.append(f"""
      <div class="pp-cook-card">
        <div class="pp-cook-badge {bc}">{escape(plain_label(label))}</div>
        <p>{escape(body)}</p>
      </div>""")
    cook_html = "\n".join(cook_blocks)
    nut = p.get("nutrition")
    supplier_note_html = f'<p class="pp-supplier-note">{escape(p["supplier_note"])}</p>' if p.get("supplier_note") else ""
    nut_note = (nut.get("note") or f"1個{p['weight'].split(' ')[1] if ' ' in p['weight'] else p['weight']}当たり") if nut else ""

    # 内容量ごとに価格が違う商品（ザーサイ）は、サイズ別の価格表を出す
    variants = p.get("size_variants") or []
    # 注記に出す内容量。サイズ展開商品は全サイズを並べる（例: 140g / 280g）
    weight_note = p.get("weight_note") or (" / ".join(v["label"] for v in variants) if variants else p["weight"])
    if variants:
        rows = "".join(
            f'\n      <tr><th>{escape(v["label"])}</th>'
            + (f'<td><span class="pp-variant-original">¥{v["price_original"]:,}</span> ' if v.get("price_original") else '<td>')
            + f'<span class="pp-variant-hp">¥{v["price_hp"]:,}</span></td></tr>'
            for v in variants
        )
        variants_html = (
            '\n    <table class="pp-variants">'
            '\n      <tr><th>内容量</th><td>価格（税込）</td></tr>'
            f'{rows}'
            '\n    </table>'
        )
    else:
        variants_html = ""

    # 一時お休みの品：札とお知らせの文を「商品について」の前に出し、注文への案内を外す。
    # キーが無い品のページには、札も文も出ない
    oyasumi = p.get("oyasumi") or ""
    if oyasumi:
        oyasumi_html = (
            '\n  <section class="pp-section pp-oyasumi" role="note">'
            '\n    <p class="pp-oyasumi-fuda">ただいまお休み中</p>'
            f'\n    <p class="pp-oyasumi-tx">{escape(oyasumi)}</p>'
            '\n  </section>\n'
        )
        cta_html = """  <section class="pp-cta">
    <div class="pp-cta-btns">
      <a class="pp-cta-btn hp" href="/products/">他の商品</a>
    </div>
  </section>"""
    else:
        oyasumi_html = ""
        cta_html = """  <section class="pp-cta">
    <h3>ご注文はこちらから</h3>
    <p>LINE・通販フォーム、お好みの方法でどうぞ</p>
    <div class="pp-cta-btns">
      <a class="pp-cta-btn shop" href="/#orderform">通販で注文</a>
      <a class="pp-cta-btn line" href="https://lin.ee/wbAZif6" target="_blank" rel="noopener">LINEで注文</a>
      <a class="pp-cta-btn hp" href="/products/">他の商品</a>
    </div>
  </section>"""
    availability = "https://schema.org/OutOfStock" if oyasumi else "https://schema.org/InStock"

    schema = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": p["name"],
        "description": p["description"],
        "image": f"https://aikaro.jp{p['image']}",
        "brand": {"@type": "Brand", "name": "愛華楼"},
        "offers": {
            "@type": "Offer",
            "url": canonical,
            "priceCurrency": "JPY",
            "price": p["price_hp"],
            "availability": availability,
        },
    }
    if variants:
        schema["offers"] = [
            {
                "@type": "Offer",
                "name": f"{p['name']} {v['label']}",
                "url": canonical,
                "priceCurrency": "JPY",
                "price": v["price_hp"],
                "availability": availability,
            }
            for v in variants
        ]
    schema_json = json.dumps(schema, ensure_ascii=False, indent=2)

    # 定価（打ち消し線の値段）と 5%OFF の注記は、割引のある品だけ
    if p.get("price_original"):
        price_original_html = f"\n      <span class=\"pp-price-original\">¥{p['price_original']:,}</span>"
    else:
        price_original_html = ""
    if p.get("no_discount"):
        price_note = f"内容量: {weight_note}"
    else:
        price_note = f"※ HP価格は催事リピーター 5%OFF 適用後の表示価格です。内容量: {weight_note}"

    # 保存方法（2026-12-12 社長決定・全商品に出す）
    storage_html = f"""
  <section class="pp-section">
    <h2>保存方法</h2>
    <p class="pp-desc">{escape(p['storage'])}</p>
  </section>
""" if p.get("storage") else ""

    allergen_html = f"""
  <section class="pp-section">
    <h2>アレルゲン</h2>
    <div class="pp-allergen-row">{allergens_icons_html}</div>
    <div class="pp-allergen-full"><strong>含まれるアレルゲン</strong>{escape(p['allergens_full'])}</div>
  </section>
""" if p.get("allergens_full") else ""

    cook_section_html = f"""
  <section class="pp-section">
    <h2>調理方法</h2>
    <div class="pp-cook-grid">{cook_html}
    </div>
  </section>
""" if cook_blocks else ""

    if p.get("ingredients"):
        ingredients_html = f"""
  <section class="pp-section">
    <h2>原材料名</h2>
    <p class="pp-ingredients">{escape(p['ingredients'])}</p>
    {supplier_note_html}
  </section>
"""
    elif supplier_note_html:
        ingredients_html = f"""
  <section class="pp-section">
    <h2>{escape(p["supplier_note"].split(":")[0])}</h2>
    {supplier_note_html}
  </section>
"""
    else:
        ingredients_html = ""

    nutrition_html = f"""
  <section class="pp-section">
    <h2>栄養成分（{escape(nut_note)}）</h2>
    <table class="pp-nutrition">
      <tr><th>エネルギー</th><td>{escape(nut['kcal'])}</td></tr>
      <tr><th>たんぱく質</th><td>{escape(nut['protein'])}</td></tr>
      <tr><th>脂質</th><td>{escape(nut['fat'])}</td></tr>
      <tr><th>炭水化物</th><td>{escape(nut['carb'])}</td></tr>
      <tr><th>食塩相当量</th><td>{escape(nut['salt'])}</td></tr>
    </table>
    <p class="pp-nutrition-note">この表示値は、目安です。</p>
  </section>
""" if nut else ""

    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{canonical}">
<meta property="og:type" content="product">
<meta property="og:locale" content="ja_JP">
<meta property="og:image" content="https://aikaro.jp{p['image']}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{escape(title)}">
<meta name="twitter:description" content="{escape(description)}">
<script type="application/ld+json">
{schema_json}
</script>
{HEAD_LINKS}
</head>
<body>
{header_html()}

<main id="main" class="pp-page">
<div class="pp-hero">
  <p class="breadcrumb"><a href="/">愛華楼トップ</a> ＞ <a href="/products/">商品一覧</a> ＞ {escape(p['name'])}</p>
  <h1>{escape(p['name'])}</h1>
  <p class="en">{escape(p.get('name_en', ''))}</p>
  <p class="tagline">{escape(p['tagline'])}</p>
</div>

<div class="pp-wrap">
<div class="pp-image-wrap">
  <img class="pp-image" src="{escape(p['image'])}" alt="{escape(p['name'])}">
</div>

<div class="pp-body">{oyasumi_html}
  <section class="pp-section">
    <h2>商品について</h2>
    <p class="pp-desc">{escape(p['description'])}</p>
  </section>

  <section class="pp-section">
    <h2>価格・内容量</h2>
    <div class="pp-price-row">{price_original_html}
      <span class="pp-price-hp">¥{p['price_hp']:,}</span>
      <span class="pp-price-unit">/ {escape(p['unit_text'])}</span>
      <span class="pp-tag">{escape(p['tag'])}</span>
    </div>
    <p class="pp-nutrition-note">{escape(price_note)}</p>{variants_html}
  </section>
{allergen_html}{cook_section_html}{storage_html}{ingredients_html}{nutrition_html}
{cta_html}
</div>
</div>
</main>

{footer_html()}
</body>
</html>
"""


def render_products_index():
    """商品一覧ページ"""
    cards_html = []
    for p in PRODUCTS:
        variants = p.get("size_variants") or []
        if variants:
            price_html = (
                f'¥{min(v["price_hp"] for v in variants):,}〜 '
                f'<small>/ ' + '・'.join(escape(v["label"]) for v in variants) + '（税込）</small>'
            )
        else:
            price_html = f'¥{p["price_hp"]:,} <small>/ {escape(p["unit_text"])}</small>'
        # 一時お休みの品は、品名の横に小さな札（キーが無い品は従来どおり）
        fuda_html = ' <span class="pi-card-oyasumi">ただいまお休み中</span>' if p.get("oyasumi") else ""
        cards_html.append(f"""
      <a class="pi-card" href="/products/{p['slug']}/">
        <img src="{escape(p['image'])}" alt="{escape(p['name'])}">
        <div class="pi-card-body">
          <div class="pi-card-name">{escape(p['name'])}{fuda_html}</div>
          <div class="pi-card-tagline">{escape(p['tagline'])}</div>
          <div class="pi-card-price">{price_html}</div>
        </div>
      </a>""")
    cards = "\n".join(cards_html)
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>商品一覧｜本格中華 愛華楼</title>
<meta name="description" content="本格中華 愛華楼の商品一覧。肉焼売・海老焼売・肉にら饅頭など本格点心の詳細情報をご紹介。">
<link rel="canonical" href="https://aikaro.jp/products/">
<meta property="og:title" content="商品一覧｜本格中華 愛華楼">
<meta property="og:description" content="愛華楼の本格点心 商品一覧。アレルゲン・原材料・調理方法も掲載。">
<meta property="og:url" content="https://aikaro.jp/products/">
<meta property="og:type" content="website">
<meta property="og:image" content="https://aikaro.jp/images/yakishoronpo.jpg">
{HEAD_LINKS}
</head>
<body>
{header_html()}

<main id="main" class="pi-page">
<div class="pi-hero">
  <p class="breadcrumb"><a href="/">愛華楼トップ</a> ＞ 商品一覧</p>
  <h1>商品一覧</h1>
  <p>本格点心の詳細情報</p>
</div>
<div class="pi-list">
{cards}
</div>
</main>

{footer_html()}
</body>
</html>
"""


def main():
    PRODUCTS_DIR.mkdir(exist_ok=True)
    for p in PRODUCTS:
        product_dir = PRODUCTS_DIR / p["slug"]
        product_dir.mkdir(exist_ok=True)
        (product_dir / "index.html").write_text(render_product_lp(p), encoding="utf-8")
        print(f"  + generated: products/{p['slug']}/ ({p['name']})")

    (PRODUCTS_DIR / "index.html").write_text(render_products_index(), encoding="utf-8")
    print(f"  + generated: products/index.html ({len(PRODUCTS)} products)")
    print(f"✓ 完了: 商品LP {len(PRODUCTS)}件")
    return 0


if __name__ == "__main__":
    sys.exit(main())

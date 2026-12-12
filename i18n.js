/* 愛華楼HP トップページ：言葉の切り替え（外国のお客様向け・2026-12-04 社長承認）。

   ・言葉は 日本語／English／中文（簡体字）／한국어／Tiếng Việt。最初は日本語。選んだ言葉は端末の中に覚えておく。
   ・訳すのは「温め方・焼き方」「商品の説明（メニューのカードの中の文字）」「上の帯の項目名・章の見出し」だけ。
     注文フォームは日本語のまま（お届けは日本国内のみ）。外国語の間は、フォームの手前に案内の一文を出す。
   ・日本語のままのお客様には、このファイルは何もしない（画面の字に触らない）。

   作り：
   ・訳は下の表 T に「日本語の元の文 → [English, 中文, 한국어, Tiếng Việt]」で持つ。
     HTML の目印（data-i18n）が付いた所と、メニューのカードの中の決まった部品の字を、表で引いて差し替える。
     表に無い文は、訳さず日本語のまま出す（間違った訳を出さない）。
     index.html の日本語を直したら、ここも直す（tests/test_top_lang.cjs が「表に無い文」を見つけて知らせる）。
   ・top.js が後から書く字（入数と値段・目安の一文・生冷凍／調理済みの一文・「カートに …」・下の帯）は、
     top.js が日本語で書いた直後に、ここが訳し直す（見張り＝MutationObserver）。top.js の計算や注文の中身には触らない。
   ・温度・時間・ワット数などの数字は、日本語と同じ（テストが見張る）。
   ・書かない言葉（手作り・手包み・無添加・不使用 に当たる言葉）は、どの言葉でも書かない（テストが見張る）。
     肉まんの説明は、日本語の「手作りの」に当たる言葉だけを訳に入れていない。 */
(function (root) {
  'use strict';

  var LANGS = ['ja', 'en', 'zh-Hans', 'ko', 'vi'];
  var COL = { en: 0, 'zh-Hans': 1, ko: 2, vi: 3 };
  var STORE_KEY = 'aikaLang';

  // ── 訳の表：日本語の元の文 → [English, 中文（簡体字）, 한국어, Tiếng Việt] ──────────────
  var T = {
    // 上の帯・章の見出し
    '愛華楼について': ['About Us', '关于我们', '소개', 'Giới thiệu'],
    'メニュー': ['Menu', '菜单', '메뉴', 'Thực đơn'],
    '注文する': ['Order', '订购', '주문하기', 'Đặt hàng'],
    '温め方': ['How to Heat', '加热方法', '데우는 법', 'Cách hâm nóng'],
    '催事スケジュール': ['Event Schedule', '活动日程', '행사 일정', 'Lịch sự kiện'],
    'ご注文方法': ['How to Order', '订购方式', '주문 방법', 'Cách đặt hàng'],
    'お問い合わせ': ['Contact', '联系我们', '문의', 'Liên hệ'],
    'ご注文フォーム': ['Order Form', '订购表单', '주문서', 'Mẫu đặt hàng'],
    'LINE注文': ['LINE', 'LINE订购', 'LINE 주문', 'LINE'],
    '本格的な中華を<br>ご家庭でも': ['Authentic Chinese food,<br>at home too', '正宗中华料理<br>在家也能享用', '정통 중화요리를<br>집에서도', 'Món Hoa chính hiệu<br>ngay tại nhà'],
    'ご注文はこちら': ['Order Here', '点此订购', '주문은 여기서', 'Đặt hàng tại đây'],

    // 品名
    '焼き小籠包': ['Pan-Fried Soup Dumplings', '生煎小笼包', '구운 샤오롱바오', 'Tiểu long bao áp chảo'],
    '肉焼売': ['Pork Shumai', '猪肉烧卖', '고기 샤오마이', 'Xíu mại thịt'],
    '海老焼売': ['Shrimp Shumai', '虾仁烧卖', '새우 샤오마이', 'Xíu mại tôm'],
    '肉にら饅頭': ['Pork & Chive Dumplings', '猪肉韭菜饼', '고기 부추만두', 'Bánh hẹ nhân thịt'],
    'ちまき': ['Sticky Rice Dumplings', '粽子', '쫑쯔', 'Bánh ú'],
    '肉まん': ['Pork Bun', '肉包', '고기 찐빵', 'Bánh bao nhân thịt'],
    '角煮バーガー': ['Braised Pork Belly Burger', '红烧肉割包', '동파육 버거', 'Bánh bao kẹp thịt kho'],
    'チャーシューまん': ['Char Siu Bun', '叉烧包', '차슈 찐빵', 'Bánh bao xá xíu'],
    'ザーサイ': ['Zha Cai Pickles', '榨菜', '자차이', 'Dưa cải zha cai'],
    'モンゴル茶': ['Mongolian Tea', '蒙古茶', '몽골차', 'Trà Mông Cổ'],

    // 札
    '店長イチオシ': ['Manager’s Pick', '店长推荐', '점장 추천', 'Quản lý khuyên dùng'],
    '人気の品': ['Popular Item', '人气商品', '인기 상품', 'Món được ưa chuộng'],
    '定番': ['Classic', '经典', '대표 메뉴', 'Món quen thuộc'],
    'おすすめ': ['Recommended', '推荐', '추천', 'Gợi ý'],
    '人気': ['Popular', '人气', '인기', 'Được ưa chuộng'],
    'お手頃': ['Good Value', '实惠', '부담 없는 가격', 'Giá phải chăng'],
    '要冷蔵': ['Keep Refrigerated', '需冷藏', '냉장 보관', 'Bảo quản ngăn mát'],
    // 保存の印（2026-12-12 社長決定：冷凍／要冷蔵／常温が分かるように）
    '冷凍': ['Frozen', '冷冻', '냉동', 'Đông lạnh'],
    '常温': ['Room Temperature', '常温', '상온', 'Nhiệt độ thường'],
    '新商品': ['New', '新品', '신상품', 'Sản phẩm mới'],
    'お得': ['Save', '更划算', '할인', 'Tiết kiệm'],
    '最安': ['Best Price', '最划算', '최저가', 'Rẻ nhất'],

    // 商品の説明
    '海老をふんだんに使った、プリプリ食感がやみつきになる新感覚の焼売。一口噛めば広がる海老の旨みと、ジューシーな肉汁のハーモニー。一度食べたら忘れられない、愛華楼自慢の逸品です。': [
      'A new kind of shumai packed with shrimp, with a springy bite you will keep coming back to. One bite and the savory flavor of shrimp spreads, in harmony with the juicy meat. Try it once and you won’t forget it — the pride of Aikaro.',
      '虾仁用料十足，弹牙口感让人上瘾的新感觉烧卖。咬上一口，虾的鲜味与多汁的肉汁在口中交融。吃过一次便难以忘怀，是爱华楼的得意之作。',
      '새우를 듬뿍 넣어 탱글탱글한 식감에 자꾸 손이 가는 새로운 감각의 샤오마이. 한입 베어 물면 퍼지는 새우의 감칠맛과 풍부한 육즙의 조화. 한 번 먹으면 잊을 수 없는, 아이카로가 자신 있게 권하는 일품입니다.',
      'Xíu mại kiểu mới với thật nhiều tôm, giòn sần sật, ăn là ghiền. Cắn một miếng, vị ngọt của tôm lan tỏa, hòa cùng nước thịt mọng. Ăn một lần là nhớ mãi – món tâm đắc của Aikaro.'],
    '外カリッ！中ジュワ〜！1度は食べてみたい一品！コラーゲンスープが美味しい焼き小籠包。': [
      'Crisp outside, bursting with juice inside! One to try at least once. Pan-fried soup dumplings with a tasty collagen broth.',
      '外皮焦脆，内里汤汁四溢！值得尝一次的一品！胶原蛋白汤汁鲜美的生煎小笼包。',
      '겉은 바삭! 속은 촉촉! 한 번쯤은 꼭 먹어 보고 싶은 메뉴! 콜라겐 육즙이 맛있는 구운 샤오롱바오.',
      'Ngoài giòn rụm, trong mọng nước! Món nên thử ít nhất một lần! Tiểu long bao áp chảo với nước súp collagen thơm ngon.'],
    '国産豚肉をふんだんに使った、タレの要らないにくにくジューシーで箸が止まらない一品。': [
      'Made with plenty of Japanese pork. So meaty and juicy that it needs no sauce — you won’t be able to put your chopsticks down.',
      '选用大量日本国产猪肉，肉感十足、鲜嫩多汁，无需蘸料，让人停不下筷子的一品。',
      '일본산 돼지고기를 듬뿍 넣어 소스 없이도 맛있는, 고기 맛 가득하고 육즙 풍부한 메뉴. 젓가락이 멈추지 않습니다.',
      'Dùng thật nhiều thịt heo Nhật Bản, đậm vị thịt và mọng nước, không cần chấm sốt. Ăn rồi là không dừng đũa được.'],
    '海老をふんだんに使ったプリプリ感がやみつき新食感！これぞ海老焼売！': [
      'Packed with shrimp for a springy, addictive new texture! This is what shrimp shumai should be!',
      '虾仁用料十足，弹牙口感让人上瘾的新食感！这才是虾仁烧卖！',
      '새우를 듬뿍 넣어 탱글탱글한 식감에 자꾸 손이 가는 새로운 맛! 이것이 바로 새우 샤오마이!',
      'Thật nhiều tôm, giòn sần sật, ăn là ghiền với cảm giác mới lạ! Xíu mại tôm đúng nghĩa là đây!'],
    '餃子の一種、お酒の肴、ご飯のお供！肉とニラの相性が堪らない肉たっぷりなニラ饅頭。': [
      'A kind of dumpling that goes well with drinks or with rice! Meaty chive dumplings in which pork and garlic chives are an irresistible match.',
      '属于饺子的一种，既是下酒菜，也很下饭！肉与韭菜堪称绝配，肉馅十足的韭菜饼。',
      '만두의 한 종류로 술안주로도, 밥반찬으로도 좋아요! 고기와 부추의 궁합이 일품인, 고기가 듬뿍 든 부추만두.',
      'Một loại sủi cảo, hợp làm mồi nhậu lẫn ăn cùng cơm! Bánh hẹ đầy ắp thịt, thịt và hẹ hòa quyện khó cưỡng.'],
    '豚肉角煮が入ったモッチモチなちまき！何個でも食べてしまう飽きの来ない一品。': [
      'Soft, chewy sticky rice dumplings with braised pork belly inside! You can eat one after another and never tire of them.',
      '包入红烧猪肉块、口感软糯的粽子！吃多少个都不腻的一品。',
      '동파육이 들어간 쫀득쫀득한 쫑쯔! 몇 개를 먹어도 질리지 않는 메뉴.',
      'Bánh ú dẻo thơm có nhân thịt heo kho! Ăn bao nhiêu cái cũng không ngán.'],
    '手作りの皮にこだわったふっくら生地に合う餡が絶妙な肉まん。具がぎっしり入ってボリューム感たっぷり！1度食べると味が忘れられない一品。': [
      'A pork bun whose filling is a perfect match for the soft, fluffy dough we take great care over. Generously filled and very satisfying! Try it once and you won’t forget the taste.',
      '讲究面皮，松软的面皮与馅料搭配绝妙的肉包。馅料饱满，分量十足！吃过一次就难忘的味道。',
      '피까지 신경 쓴 폭신한 반죽과 속이 절묘하게 어울리는 고기 찐빵. 속이 꽉 차 푸짐합니다! 한 번 먹으면 잊을 수 없는 맛.',
      'Bánh bao nhân thịt với vỏ bánh được chăm chút, mềm xốp, hòa hợp tuyệt vời với phần nhân. Nhân đầy đặn, ăn rất no! Ăn một lần là nhớ mãi hương vị.'],
    'じっくりコトコトに煮込んだ甘だれの角煮を割りパンに挟んだ堪らない一品。': [
      'Pork belly simmered slowly in a sweet sauce and tucked into a split steamed bun. Simply irresistible.',
      '用甜酱汁慢火细炖的红烧肉，夹入对半剖开的荷叶饼中，令人欲罢不能的一品。',
      '달콤한 양념에 오래 뭉근히 조린 동파육을 반으로 가른 찐빵에 끼운, 참을 수 없이 맛있는 메뉴.',
      'Thịt ba chỉ ninh kỹ với sốt ngọt, kẹp trong bánh bao bổ đôi. Ngon khó cưỡng.'],
    'ミルクを練りこんだキメの細かい生地！チャーシュー餡を包んだ飲茶！おやつなど小腹の空いた時にぴったり！': [
      'Fine-textured dough kneaded with milk! A dim sum bun filled with char siu pork! Just right as a snack when you are a little hungry!',
      '揉入牛奶、质地细腻的面皮！包着叉烧馅的茶点！当作零食或小饿时吃正合适！',
      '우유를 넣어 반죽한 결이 고운 피! 차슈 소를 넣은 딤섬! 간식 등 출출할 때 딱 좋아요!',
      'Vỏ bánh mịn, nhào cùng sữa! Món điểm tâm nhân xá xíu! Rất hợp để ăn vặt hay lúc hơi đói bụng!'],
    '中華のお漬物、食物繊維が豊富でお酒の肴に！ご飯のお供！1度食べるとやみつきになる事間違いなし！ラーメンにも相性抜群！': [
      'Chinese pickles, rich in dietary fiber and great with drinks! Great with rice! One taste and you are sure to be hooked! A perfect match for ramen, too!',
      '中华风味腌菜，富含膳食纤维，可作下酒菜！也很下饭！吃过一次保证上瘾！和拉面也是绝配！',
      '중화풍 절임 반찬으로 식이섬유가 풍부하고 술안주로 좋아요! 밥반찬으로도! 한 번 먹으면 틀림없이 자꾸 생각나는 맛! 라멘과도 찰떡궁합!',
      'Dưa muối kiểu Hoa, giàu chất xơ, làm mồi nhậu rất hợp! Ăn với cơm cũng ngon! Ăn một lần chắc chắn sẽ ghiền! Ăn kèm mì ramen cũng cực hợp!'],
    'モンゴル伝統のお茶。1袋30個入り。まとめ買いがお得です。': [
      'A traditional Mongolian tea. 1 bag contains 30 pieces. Buying several bags together saves you money.',
      '蒙古传统茶。1袋30个装。多袋一起买更划算。',
      '몽골 전통 차. 1봉지 30개입. 여러 봉지를 함께 사면 더 저렴합니다.',
      'Trà truyền thống của Mông Cổ. 1 túi gồm 30 gói. Mua nhiều túi một lần sẽ lợi hơn.'],

    // アレルゲン
    'アレルゲン': ['Allergens', '过敏原', '알레르기 유발 성분', 'Chất gây dị ứng'],
    '※特定原材料8品目には該当なし': ['* None of the 8 specified allergenic ingredients apply', '※不属于8种特定原材料', '※ 특정 원재료 8품목에는 해당 없음', '* Không thuộc 8 nguyên liệu đặc định'],

    // カードの中の案内・ボタン
    '焼き小籠包の温め方': ['How to heat pan-fried soup dumplings', '生煎小笼包的加热方法', '구운 샤오롱바오 데우는 법', 'Cách hâm nóng tiểu long bao áp chảo'],
    '肉焼売・海老焼売の蒸し方': ['How to steam pork shumai and shrimp shumai', '猪肉烧卖、虾仁烧卖的蒸法', '고기 샤오마이·새우 샤오마이 찌는 법', 'Cách hấp xíu mại thịt và xíu mại tôm'],
    '調理済商品の温め方': ['How to heat precooked items', '熟制商品的加热方法', '조리 완료 상품 데우는 법', 'Cách hâm nóng sản phẩm đã nấu chín'],
    '肉にら饅頭の焼き方': ['How to pan-fry pork & chive dumplings', '猪肉韭菜饼的煎法', '고기 부추만두 굽는 법', 'Cách chiên bánh hẹ nhân thịt'],
    'ちまきの温め方': ['How to heat sticky rice dumplings', '粽子的加热方法', '쫑쯔 데우는 법', 'Cách hâm nóng bánh ú'],
    '肉まん・角煮まん・叉焼まんの温め方': ['How to heat pork buns, braised pork belly burgers and char siu buns', '肉包、红烧肉割包、叉烧包的加热方法', '고기 찐빵·동파육 버거·차슈 찐빵 데우는 법', 'Cách hâm nóng bánh bao nhân thịt, bánh bao kẹp thịt kho và bánh bao xá xíu'],
    '4個入：お弁当に・1人前の目安': ['4 pcs: for a lunch box, about 1 serving', '4个装：适合带便当，约1人份', '4개입: 도시락용, 약 1인분', 'Gói 4 cái: hợp cho hộp cơm, khoảng 1 phần ăn'],
    '8個入：ふたりの食卓に・2人前の目安': ['8 pcs: for a meal for two, about 2 servings', '8个装：适合两人用餐，约2人份', '8개입: 둘이서 식사할 때, 약 2인분', 'Gói 8 cái: cho bữa ăn hai người, khoảng 2 phần ăn'],
    '12個入：家族で・3人前の目安': ['12 pcs: for the family, about 3 servings', '12个装：适合全家，约3人份', '12개입: 가족용, 약 3인분', 'Gói 12 cái: cho cả gia đình, khoảng 3 phần ăn'],
    '生冷凍': ['Frozen raw', '冷冻生制', '생냉동', 'Đông lạnh sống'],
    '調理済み': ['Precooked', '已熟制', '조리 완료', 'Đã nấu chín'],
    '生冷凍：凍ったまま10〜15分蒸して出来上がり': ['Frozen raw: steam from frozen for 10–15 minutes and they are ready', '冷冻生制：无需解冻，直接蒸10～15分钟即可', '생냉동: 언 상태 그대로 10~15분 찌면 완성', 'Đông lạnh sống: để nguyên đông lạnh, hấp 10–15 phút là xong'],
    '調理済み：電子レンジ500Wで1分温める': ['Precooked: heat in a 500W microwave for 1 minute', '已熟制：用微波炉500W加热1分钟', '조리 완료: 전자레인지 500W로 1분 데우기', 'Đã nấu chín: hâm bằng lò vi sóng 500W trong 1 phút'],
    '調理済み：凍ったまま油も水も使わず、フライパンで中火5〜6分焼くだけ（電子レンジ500Wで1分でも）': [
      'Precooked: just pan-fry from frozen over medium heat for 5–6 min, with no oil or water (or heat in a 500W microwave for 1 minute)',
      '已熟制：无需解冻，不加油和水，用平底锅中火煎5～6分钟即可（也可用微波炉500W加热1分钟）',
      '조리 완료: 언 상태 그대로 기름도 물도 쓰지 않고 프라이팬에 중불로 5~6분 굽기만 하면 됩니다(전자레인지 500W로 1분 데워도 됩니다)',
      'Đã nấu chín: để nguyên đông lạnh, không cần dầu hay nước, chỉ cần áp chảo lửa vừa trong 5–6 phút (hoặc hâm bằng lò vi sóng 500W trong 1 phút)'],
    '生冷凍：凍ったままフライパンで蒸し焼き': ['Frozen raw: steam-fry from frozen in a frying pan', '冷冻生制：无需解冻，直接用平底锅焖煎', '생냉동: 언 상태 그대로 프라이팬에서 찌듯이 굽기', 'Đông lạnh sống: để nguyên đông lạnh, chiên hấp bằng chảo'],
    '＋ カートに追加': ['+ Add to cart', '＋ 加入购物车', '＋ 장바구니에 담기', '+ Thêm vào giỏ'],
    // お休み中の品のお知らせ（2026-12-10・角煮バーガー）。再開して index.html から箱を外したら、この2行も消す
    'ただいまお休み中': ['Currently unavailable', '暂停销售中', '현재 판매 중지', 'Tạm ngừng bán'],
    '角煮バーガーは、ただいま製造の都合によりお休みしております。再開の際はこちらでお知らせいたします。': [
      'The braised pork belly burger is currently unavailable for production reasons. We will let you know here when it is back.',
      '红烧肉割包因生产安排，目前暂停销售。恢复销售时将在此处通知。',
      '동파육 버거는 현재 제조 사정으로 판매를 쉬고 있습니다. 판매를 다시 시작할 때 이곳에서 알려 드리겠습니다.',
      'Bánh bao kẹp thịt kho hiện tạm ngừng bán vì lý do sản xuất. Khi bán lại, chúng tôi sẽ thông báo tại đây.'],

    // 下の帯（カート）
    '点 ・ 商品小計': [' items · Subtotal', '件 ・ 商品小计', '개 ・ 상품 소계', ' món · Tạm tính'],
    '※北海道・沖縄・離島は別途送料': ['* Extra shipping for Hokkaido, Okinawa and remote islands', '※北海道、冲绳、离岛运费另计', '※ 홋카이도·오키나와·도서 지역은 배송비 별도', '* Hokkaido, Okinawa, đảo xa: phí vận chuyển tính riêng'],
    '送料は別途ご案内します': ['Shipping will be quoted separately', '运费另行通知', '배송비는 별도로 안내해 드립니다', 'Phí vận chuyển sẽ được báo riêng'],
    '送料無料になりました': ['You now get free shipping', '已享免运费', '무료 배송이 적용되었습니다', 'Bạn đã được miễn phí vận chuyển'],
    '対象地域は送料無料です': ['Free shipping to eligible areas', '对象地区免运费', '대상 지역은 무료 배송입니다', 'Miễn phí vận chuyển cho khu vực áp dụng'],
    '注文へ進む': ['Go to order', '去下单', '주문하러 가기', 'Tiến hành đặt hàng'],
    '注文内容を': ['Review ', '确认', '주문 내용 ', 'Xem lại '],
    '確認する': ['your order', '订单内容', '확인하기', 'đơn hàng'],

    // 温め方の章
    '焼売・にら饅頭など': ['Shumai, chive dumplings, etc.', '烧卖、韭菜饼等', '샤오마이, 부추만두 등', 'Xíu mại, bánh hẹ, v.v.'],
    '冷凍商品': ['Frozen items', '冷冻商品', '냉동 상품', 'Sản phẩm đông lạnh'],
    '冷凍商品 ／ 電子レンジ（ラップ不要）': ['Frozen items / Microwave (no plastic wrap needed)', '冷冻商品 ／ 微波炉（无需保鲜膜）', '냉동 상품 / 전자레인지(랩 불필요)', 'Sản phẩm đông lạnh / Lò vi sóng (không cần màng bọc)'],
    '冷凍商品 ／ 電子レンジ・蒸し器': ['Frozen items / Microwave or steamer', '冷冻商品 ／ 微波炉・蒸锅', '냉동 상품 / 전자레인지·찜기', 'Sản phẩm đông lạnh / Lò vi sóng hoặc xửng hấp'],
    '冷凍商品 ／ フライパン': ['Frozen items / Frying pan', '冷冻商品 ／ 平底锅', '냉동 상품 / 프라이팬', 'Sản phẩm đông lạnh / Chảo'],
    '焼き小籠包の焼き方': ['How to pan-fry soup dumplings', '生煎小笼包的煎法', '구운 샤오롱바오 굽는 법', 'Cách áp chảo tiểu long bao'],
    '<strong>電子レンジの場合</strong>：500Wで<strong class="t">1分</strong>温める': [
      '<strong>Microwave</strong>: heat at 500W for <strong class="t">1 min</strong>',
      '<strong>使用微波炉时</strong>：500W加热<strong class="t">1分钟</strong>',
      '<strong>전자레인지</strong>: 500W로 <strong class="t">1분</strong> 데웁니다',
      '<strong>Lò vi sóng</strong>: hâm ở 500W trong <strong class="t">1 phút</strong>'],
    '<strong>オーブントースターの場合</strong>：レンジ加熱後、180度で<strong class="t">2〜3分</strong>加熱': [
      '<strong>Toaster oven</strong>: after microwaving, heat at 180°C for <strong class="t">2–3 min</strong>',
      '<strong>使用小烤箱时</strong>：微波炉加热后，180度加热<strong class="t">2～3分钟</strong>',
      '<strong>오븐 토스터</strong>: 전자레인지로 데운 뒤 180도에서 <strong class="t">2~3분</strong> 가열합니다',
      '<strong>Lò nướng</strong>: sau khi hâm bằng lò vi sóng, nướng ở 180°C trong <strong class="t">2–3 phút</strong>'],
    '<strong>フライパンの場合</strong>：中火で<strong class="t">5〜6分</strong>加熱': [
      '<strong>Frying pan</strong>: heat over medium heat for <strong class="t">5–6 min</strong>',
      '<strong>使用平底锅时</strong>：中火加热<strong class="t">5～6分钟</strong>',
      '<strong>프라이팬</strong>: 중불에서 <strong class="t">5~6분</strong> 가열합니다',
      '<strong>Chảo</strong>: đun lửa vừa trong <strong class="t">5–6 phút</strong>'],
    '※ トースター・フライパンは加熱しすぎると焼き色がつく場合があります': [
      '* In a toaster oven or frying pan, heating for too long may brown the surface',
      '※ 使用小烤箱或平底锅时，加热过久表面可能会烤出焦色',
      '※ 토스터나 프라이팬은 너무 오래 가열하면 겉이 노릇하게 구워질 수 있습니다',
      '* Với lò nướng hoặc chảo, nếu làm nóng quá lâu, mặt bánh có thể bị xém vàng'],
    '※ 肉にら饅頭（調理済み）は、凍ったまま（解凍なし）、油も水も使わずに、フライパンで中火5〜6分、両面を焼くだけでも召し上がれます': [
      '* Precooked pork & chive dumplings can also be enjoyed by simply pan-frying both sides from frozen (no thawing) over medium heat for 5–6 min, with no oil or water',
      '※ 猪肉韭菜饼（已熟制）无需解冻，不加油和水，直接用平底锅中火将两面煎5～6分钟，也可食用',
      '※ 고기 부추만두(조리 완료)는 언 상태 그대로(해동 없이) 기름도 물도 쓰지 않고 프라이팬에 중불로 5~6분 양면을 굽기만 해도 드실 수 있습니다',
      '* Bánh hẹ nhân thịt (đã nấu chín) cũng có thể dùng bằng cách để nguyên đông lạnh (không rã đông), không cần dầu hay nước, chỉ cần áp chảo hai mặt với lửa vừa trong 5–6 phút'],
    'フライパンに油を引き、にら饅頭を<strong>凍ったまま</strong>並べる': [
      'Oil a frying pan and arrange the chive dumplings in it <strong>while still frozen</strong>',
      '平底锅内抹油，将韭菜饼<strong>无需解冻</strong>直接摆入',
      '프라이팬에 기름을 두르고 부추만두를 <strong>언 상태 그대로</strong> 올립니다',
      'Tráng dầu vào chảo, xếp bánh hẹ vào <strong>khi còn đông lạnh</strong>'],
    '差し水を少量入れ、<strong>フタをして蒸し焼き</strong>にする': [
      'Add a little water, then <strong>cover and steam-fry</strong>',
      '加入少量水，<strong>盖上锅盖焖煎</strong>',
      '물을 조금 붓고 <strong>뚜껑을 덮어 찌듯이 굽습니다</strong>',
      'Thêm một ít nước, <strong>đậy nắp và chiên hấp</strong>'],
    '皮が<strong>半透明</strong>になったらフタを取る': [
      'When the wrappers turn <strong>translucent</strong>, take off the lid',
      '面皮变得<strong>半透明</strong>后，取下锅盖',
      '피가 <strong>반투명</strong>해지면 뚜껑을 엽니다',
      'Khi vỏ bánh chuyển sang <strong>trong mờ</strong> thì mở nắp'],
    '両面を<strong>カリッと焼き上げて</strong>出来上がり': [
      '<strong>Fry both sides until crisp</strong>, and they are ready',
      '将两面<strong>煎至焦脆</strong>即可',
      '양면을 <strong>바삭하게 구우면</strong> 완성',
      '<strong>Chiên giòn</strong> hai mặt là xong'],
    '蒸し器もしくは鍋に水を入れ、<strong>沸騰</strong>させておく': [
      'Put water in a steamer or pot and bring it to a <strong>boil</strong>',
      '在蒸锅或锅中加水，先<strong>烧开</strong>',
      '찜기나 냄비에 물을 넣고 <strong>끓여</strong> 둡니다',
      'Cho nước vào xửng hấp hoặc nồi rồi <strong>đun sôi</strong>'],
    '沸騰したら焼売を<strong>凍ったまま</strong>並べる': [
      'Once it is boiling, arrange the shumai inside <strong>while still frozen</strong>',
      '水开后，将烧卖<strong>无需解冻</strong>直接摆入',
      '물이 끓으면 샤오마이를 <strong>언 상태 그대로</strong> 올립니다',
      'Khi nước sôi, xếp xíu mại vào <strong>khi còn đông lạnh</strong>'],
    'フタをして<strong class="t">10〜15分</strong>蒸して出来上がり': [
      'Cover and steam for <strong class="t">10–15 min</strong>, and they are ready',
      '盖上锅盖蒸<strong class="t">10～15分钟</strong>即可',
      '뚜껑을 덮고 <strong class="t">10~15분</strong> 찌면 완성',
      'Đậy nắp, hấp <strong class="t">10–15 phút</strong> là xong'],
    'お皿に移し、<strong>ラップをかけずに</strong>温める': [
      'Place on a plate and heat <strong>without plastic wrap</strong>',
      '移到盘中，<strong>不盖保鲜膜</strong>加热',
      '접시에 옮겨 <strong>랩을 씌우지 않고</strong> 데웁니다',
      'Cho ra đĩa và hâm nóng, <strong>không bọc màng bọc thực phẩm</strong>'],
    '2個：<strong class="t">1分10秒</strong> ／ 4個：<strong class="t">2分</strong> が目安': [
      'As a guide — 2 pcs: <strong class="t">1 min 10 sec</strong> / 4 pcs: <strong class="t">2 min</strong>',
      '参考时间：2个<strong class="t">1分10秒</strong> ／ 4个<strong class="t">2分钟</strong>',
      '기준 시간은 2개: <strong class="t">1분 10초</strong> / 4개: <strong class="t">2분</strong>',
      'Thời gian tham khảo – 2 cái: <strong class="t">1 phút 10 giây</strong> / 4 cái: <strong class="t">2 phút</strong>'],
    '温め中に<strong>ふくらんできたら</strong>出来上がりのサイン': [
      'When they <strong>start to puff up</strong> during heating, that is the sign they are ready',
      '加热过程中<strong>开始鼓起</strong>，就是加热完成的信号',
      '데우는 중에 <strong>부풀어 오르면</strong> 다 되었다는 신호입니다',
      'Khi bánh <strong>bắt đầu phồng lên</strong> trong lúc hâm là dấu hiệu đã xong'],
    '※ ふくらみすぎると皮が破れてスープが出る場合があります。様子を見ながら温めてください': [
      '* If they puff up too much, the wrapper may tear and the soup may leak out. Keep an eye on them while heating',
      '※ 鼓得太大时，面皮可能破裂，汤汁流出。请边观察边加热',
      '※ 너무 부풀면 피가 터져 육즙이 흘러나올 수 있습니다. 상태를 보면서 데워 주세요',
      '* Nếu phồng quá mức, vỏ bánh có thể rách và nước súp chảy ra. Hãy vừa hâm vừa quan sát'],
    '※ 手軽に温めるなら電子レンジ、よりおいしく召し上がるならフライパンの蒸し焼き（焼き小籠包の焼き方）がおすすめです': [
      '* For a quick option use the microwave; for the best taste we recommend steam-frying in a frying pan (see how to pan-fry soup dumplings)',
      '※ 想方便的话用微波炉加热，想吃得更美味的话推荐用平底锅焖煎（见生煎小笼包的煎法）',
      '※ 간편하게 데우려면 전자레인지, 더 맛있게 드시려면 프라이팬에 찌듯이 굽는 방법(구운 샤오롱바오 굽는 법)을 추천합니다',
      '* Muốn nhanh gọn thì dùng lò vi sóng, muốn ngon hơn thì nên chiên hấp bằng chảo (xem cách áp chảo tiểu long bao)'],
    'フライパンに油をひき、焼き小籠包を<strong>凍ったまま</strong>並べる': [
      'Oil a frying pan and arrange the soup dumplings in it <strong>while still frozen</strong>',
      '平底锅内抹油，将生煎小笼包<strong>无需解冻</strong>直接摆入',
      '프라이팬에 기름을 두르고 구운 샤오롱바오를 <strong>언 상태 그대로</strong> 올립니다',
      'Tráng dầu vào chảo, xếp tiểu long bao vào <strong>khi còn đông lạnh</strong>'],
    '差し水を入れ、<strong>フタをして</strong><strong class="t">3〜5分</strong>蒸し焼きにする': [
      'Add a little water, <strong>cover</strong> and steam-fry for <strong class="t">3–5 min</strong>',
      '加入少量水，<strong>盖上锅盖</strong>焖煎<strong class="t">3～5分钟</strong>',
      '물을 조금 붓고 <strong>뚜껑을 덮어</strong> <strong class="t">3~5분</strong> 찌듯이 굽습니다',
      'Thêm một ít nước, <strong>đậy nắp</strong> và chiên hấp trong <strong class="t">3–5 phút</strong>'],
    '水分が飛んだらフタを取り、底面が<strong>カリッとするまで</strong>焼き上げる': [
      'When the water has cooked off, take off the lid and fry <strong>until the bottoms are crisp</strong>',
      '水分收干后取下锅盖，煎至底部<strong>焦脆</strong>',
      '물기가 날아가면 뚜껑을 열고 바닥이 <strong>바삭해질 때까지</strong> 굽습니다',
      'Khi nước cạn, mở nắp và chiên <strong>đến khi đáy giòn</strong>'],
    '<strong>電子レンジの場合</strong>：皮を軽く<strong>水で濡らし</strong>、<strong>ラップをせずに</strong><strong class="t">1分</strong>温める（1個あたり）': [
      '<strong>Microwave</strong>: lightly <strong>wet the surface with water</strong> and heat <strong>without plastic wrap</strong> for <strong class="t">1 min</strong> (for 1 piece)',
      '<strong>使用微波炉时</strong>：将面皮稍微<strong>用水沾湿</strong>，<strong>不盖保鲜膜</strong>加热<strong class="t">1分钟</strong>（每1个）',
      '<strong>전자레인지</strong>: 피를 살짝 <strong>물에 적시고</strong> <strong>랩을 씌우지 않고</strong> <strong class="t">1분</strong> 데웁니다(1개 기준)',
      '<strong>Lò vi sóng</strong>: <strong>thấm nước</strong> nhẹ lên vỏ bánh, hâm <strong>không bọc màng bọc thực phẩm</strong> trong <strong class="t">1 phút</strong> (cho 1 cái)'],
    '<strong>蒸し器の場合</strong>：肉まんは約<strong class="t">10〜15分</strong>、叉焼まんは約<strong class="t">8〜10分</strong>蒸し上げる': [
      '<strong>Steamer</strong>: steam pork buns for about <strong class="t">10–15 min</strong> and char siu buns for about <strong class="t">8–10 min</strong>',
      '<strong>使用蒸锅时</strong>：肉包约蒸<strong class="t">10～15分钟</strong>，叉烧包约蒸<strong class="t">8～10分钟</strong>',
      '<strong>찜기</strong>: 고기 찐빵은 약 <strong class="t">10~15분</strong>, 차슈 찐빵은 약 <strong class="t">8~10분</strong> 찝니다',
      '<strong>Xửng hấp</strong>: hấp bánh bao nhân thịt khoảng <strong class="t">10–15 phút</strong>, bánh bao xá xíu khoảng <strong class="t">8–10 phút</strong>'],
    '※ 電子レンジでも、蒸したようにふっくらと仕上がります': [
      '* Even in the microwave, they come out soft and fluffy, as if steamed',
      '※ 用微波炉加热，口感也如同蒸出来的一样松软',
      '※ 전자레인지로도 찐 것처럼 폭신하게 완성됩니다',
      '* Dù dùng lò vi sóng, bánh vẫn mềm xốp như vừa hấp'],
    '<strong>電子レンジの場合</strong>：軽く<strong>水にくぐらせて</strong>お皿に移し、<strong class="t">1分30秒</strong>温める（1個あたり）': [
      '<strong>Microwave</strong>: <strong>dip briefly in water</strong>, place on a plate and heat for <strong class="t">1 min 30 sec</strong> (for 1 piece)',
      '<strong>使用微波炉时</strong>：稍微<strong>过一下水</strong>，移到盘中，加热<strong class="t">1分30秒</strong>（每1个）',
      '<strong>전자레인지</strong>: 가볍게 <strong>물에 적신 뒤</strong> 접시에 옮겨 <strong class="t">1분 30초</strong> 데웁니다(1개 기준)',
      '<strong>Lò vi sóng</strong>: <strong>nhúng nhanh qua nước</strong>, cho ra đĩa rồi hâm trong <strong class="t">1 phút 30 giây</strong> (cho 1 cái)'],
    '<strong>蒸し器の場合</strong>：約<strong class="t">10分</strong>蒸す': [
      '<strong>Steamer</strong>: steam for about <strong class="t">10 min</strong>',
      '<strong>使用蒸锅时</strong>：约蒸<strong class="t">10分钟</strong>',
      '<strong>찜기</strong>: 약 <strong class="t">10분</strong> 찝니다',
      '<strong>Xửng hấp</strong>: hấp khoảng <strong class="t">10 phút</strong>']
  };

  // アレルゲンの名前（「小麦・卵・ごま」のような並びは、1つずつ引いて、その言葉の区切りでつなぐ）
  var ALLERGEN = {
    '小麦': ['Wheat', '小麦', '밀', 'Lúa mì'],
    '卵': ['Egg', '鸡蛋', '달걀', 'Trứng'],
    '乳': ['Milk', '牛奶', '우유', 'Sữa'],
    'えび': ['Shrimp', '虾', '새우', 'Tôm'],
    'かに': ['Crab', '蟹', '게', 'Cua'],
    '大豆': ['Soy', '大豆', '대두', 'Đậu nành'],
    '豚肉': ['Pork', '猪肉', '돼지고기', 'Thịt heo'],
    '鶏肉': ['Chicken', '鸡肉', '닭고기', 'Thịt gà'],
    'ゼラチン': ['Gelatin', '明胶', '젤라틴', 'Gelatin'],
    'ごま': ['Sesame', '芝麻', '참깨', 'Mè (vừng)'],
    'りんご': ['Apple', '苹果', '사과', 'Táo']
  };
  var LIST_SEP = [', ', '、', ', ', ', '];

  // 外国語の間だけ、注文フォームの手前に出す一文（LINE はお店の公式LINEへ）
  var LINE_URL = 'https://lin.ee/wbAZif6';
  var LINE_A = '<a href="' + LINE_URL + '" target="_blank" rel="noopener">';
  var NOTE = [
    'The order form below is in Japanese (delivery within Japan only). If anything is unclear, please ' + LINE_A + 'contact us on LINE</a>.',
    '以下订购页面为日文（仅限日本国内配送）。如有不明之处，请' + LINE_A + '通过LINE咨询</a>。',
    '주문 화면은 일본어로 되어 있습니다(배송은 일본 국내만 가능). 궁금한 점은 ' + LINE_A + 'LINE으로 문의</a>해 주세요.',
    'Trang đặt hàng bên dưới bằng tiếng Nhật (chỉ giao hàng trong nước Nhật). Nếu có điều gì chưa rõ, vui lòng ' + LINE_A + 'liên hệ qua LINE</a>.'
  ];

  // ── 数が入る字（入数・値段・カートの札など）：言葉ごとの組み立て ──────────────
  var F = [
    { // English
      pcs: function (n) { return n + (String(n) === '1' ? ' pc' : ' pcs'); },
      pack: function (n) { return n + (String(n) === '1' ? ' pc' : ' pcs'); },
      bag: function (n) { return n + (String(n) === '1' ? ' bag' : ' bags'); },
      bagSet: function (n) { return n + '-bag set'; },
      bagOf: function (a, b) { return a + ' bag of ' + b; },
      tax: ' (tax incl.)', inCart: 'In cart: ', gap: ' ', times: ' ×', sep: ', ',
      minOrder: function (min, rest) { return 'Minimum order ' + min + ' incl. tax (' + rest + ' to go)'; },
      toFree: function (rest) { return rest + ' more for free shipping'; },
      aAdd: function (x) { return 'Add ' + x + ' to cart'; }, aQty: function (x) { return x + ': quantity'; },
      aLess: function (x) { return x + ': remove 1'; }, aDrop: function (x) { return x + ': remove from cart'; }, aMore: function (x) { return x + ': add 1'; },
      aSize: function (x) { return x + ': size'; }, aKind: function (x) { return x + ': type'; },
      kindWrap: function (name, kind) { return name + ' (' + kind + ')'; }
    },
    { // 中文
      pcs: function (n) { return n + '个'; },
      pack: function (n) { return n + '个装'; },
      bag: function (n) { return n + '袋'; },
      bagSet: function (n) { return n + '袋套装'; },
      bagOf: function (a, b) { return a + '袋' + b + '个装'; },
      tax: '（含税）', inCart: '购物车：', gap: ' ', times: '×', sep: '、',
      minOrder: function (min, rest) { return '订购金额含税' + min + '起（还差' + rest + '）'; },
      toFree: function (rest) { return '还差' + rest + '即可免运费'; },
      aAdd: function (x) { return '将' + x + '加入购物车'; }, aQty: function (x) { return x + '的数量'; },
      aLess: function (x) { return x + '减少1个'; }, aDrop: function (x) { return '取消' + x; }, aMore: function (x) { return x + '增加1个'; },
      aSize: function (x) { return x + '的规格'; }, aKind: function (x) { return x + '的种类'; },
      kindWrap: function (name, kind) { return name + '（' + kind + '）'; }
    },
    { // 한국어
      pcs: function (n) { return n + '개'; },
      pack: function (n) { return n + '개입'; },
      bag: function (n) { return n + '봉지'; },
      bagSet: function (n) { return n + '봉지 세트'; },
      bagOf: function (a, b) { return a + '봉지 ' + b + '개입'; },
      tax: ' (세금 포함)', inCart: '장바구니: ', gap: ' ', times: '×', sep: ', ',
      minOrder: function (min, rest) { return '주문은 세금 포함 ' + min + '부터 (' + rest + ' 남음)'; },
      toFree: function (rest) { return '무료 배송까지 ' + rest + ' 남음'; },
      aAdd: function (x) { return x + ' 장바구니에 담기'; }, aQty: function (x) { return x + ' 수량'; },
      aLess: function (x) { return x + ' 1개 줄이기'; }, aDrop: function (x) { return x + ' 취소'; }, aMore: function (x) { return x + ' 1개 늘리기'; },
      aSize: function (x) { return x + ' 사이즈'; }, aKind: function (x) { return x + ' 종류'; },
      kindWrap: function (name, kind) { return name + '(' + kind + ')'; }
    },
    { // Tiếng Việt
      pcs: function (n) { return n + ' cái'; },
      pack: function (n) { return 'gói ' + n + ' cái'; },
      bag: function (n) { return n + ' túi'; },
      bagSet: function (n) { return 'bộ ' + n + ' túi'; },
      bagOf: function (a, b) { return a + ' túi ' + b + ' gói'; },
      tax: ' (đã gồm thuế)', inCart: 'Trong giỏ: ', gap: ' ', times: ' ×', sep: ', ',
      minOrder: function (min, rest) { return 'Đơn hàng từ ' + min + ' đã gồm thuế (còn thiếu ' + rest + ')'; },
      toFree: function (rest) { return 'Thêm ' + rest + ' để được miễn phí vận chuyển'; },
      aAdd: function (x) { return 'Thêm ' + x + ' vào giỏ'; }, aQty: function (x) { return 'Số lượng ' + x; },
      aLess: function (x) { return 'Bớt 1 ' + x; }, aDrop: function (x) { return 'Bỏ ' + x + ' khỏi giỏ'; }, aMore: function (x) { return 'Thêm 1 ' + x; },
      aSize: function (x) { return 'Kích cỡ ' + x; }, aKind: function (x) { return 'Loại ' + x; },
      kindWrap: function (name, kind) { return name + ' (' + kind + ')'; }
    }
  ];

  function dict(table, key, c) {
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key][c] : null;
  }
  // 入数の札（注文フォームの行の data-size-label と同じ字）：「4個入」「140g」「2袋セット」
  function sizeLabel(ja, f) {
    var m;
    if ((m = /^(\d+)個入$/.exec(ja))) return f.pack(m[1]);
    if ((m = /^(\d+)袋セット$/.exec(ja))) return f.bagSet(m[1]);
    if (/^\d+g$/.test(ja)) return ja;
    return null;
  }
  // 値段の横の単位：「4個」「140g」「1袋」「1袋30個入」
  function unitLabel(ja, f) {
    var m;
    if ((m = /^(\d+)個$/.exec(ja))) return f.pcs(m[1]);
    if ((m = /^(\d+)袋$/.exec(ja))) return f.bag(m[1]);
    if ((m = /^(\d+)袋(\d+)個入$/.exec(ja))) return f.bagOf(m[1], m[2]);
    if (/^\d+g$/.test(ja)) return ja;
    return null;
  }
  var KIND_OF = { '生冷凍': '生冷凍', '調理済み冷凍': '調理済み', '調理済み': '調理済み' };
  // 読み上げ用の呼び名：「肉焼売【生冷凍】 8個入」→ その言葉の品名（種類）入数
  function itemLabel(ja, c) {
    var m = /^(.+?)(?:【(生冷凍|調理済み冷凍)】)?(?: (\S+))?$/.exec(ja);
    if (!m) return null;
    var name = dict(T, m[1], c);
    if (name === null) return null;
    if (m[2]) name = F[c].kindWrap(name, dict(T, KIND_OF[m[2]], c));
    if (m[3]) {
      var size = sizeLabel(m[3], F[c]);
      if (size === null) return null;
      name += ' ' + size;
    }
    return name;
  }

  // 日本語の1文を、その言葉にする。表にも決まった形にも無ければ null（＝日本語のまま出す）
  function translate(ja, lang) {
    if (!Object.prototype.hasOwnProperty.call(COL, lang)) return null;
    var c = COL[lang], f = F[c], m, hit;
    if ((hit = dict(T, ja, c)) !== null) return hit;
    // アレルゲンの並び
    var parts = ja.split('・');
    if (parts.every(function (p) { return Object.prototype.hasOwnProperty.call(ALLERGEN, p); })) {
      return parts.map(function (p) { return ALLERGEN[p][c]; }).join(LIST_SEP[c]);
    }
    // 入数のボタン：「4個 ¥855」「140g ¥760」「2袋 ¥7,500」
    if ((m = /^(\S+) (¥[\d,]+)$/.exec(ja)) && (hit = unitLabel(m[1], f)) !== null) return hit + ' ' + m[2];
    // 値段の横：「/ 4個（税込）」
    if ((m = /^\/ (.+)（税込）$/.exec(ja))) {
      hit = unitLabel(m[1], f);
      return '/ ' + (hit === null ? m[1] : hit) + f.tax;
    }
    // カードの「カートに 調理済み 8個入×2・」
    if ((m = /^(カートに )?(?:(生冷凍|調理済み) )?(\S+)×(\d+)(・?)$/.exec(ja)) && (hit = sizeLabel(m[3], f)) !== null) {
      return (m[1] ? f.inCart : '') + (m[2] ? dict(T, m[2], c) + f.gap : '') + hit + f.times + m[4] + (m[5] ? f.sep : '');
    }
    // 下の帯の送料の案内
    if ((m = /^ご注文は税込(¥[\d,]+)から（あと(¥[\d,]+)）$/.exec(ja))) return f.minOrder(m[1], m[2]);
    if ((m = /^送料無料まで あと(¥[\d,]+)$/.exec(ja))) return f.toFree(m[1]);
    return null;
  }
  // 読み上げ用の名前（aria-label）
  function translateLabel(ja, lang) {
    if (!Object.prototype.hasOwnProperty.call(COL, lang)) return null;
    var c = COL[lang], f = F[c], m, x;
    var forms = [[/^(.+)をカートに追加$/, f.aAdd], [/^(.+)の数量$/, f.aQty], [/^(.+)を1つ減らす$/, f.aLess],
      [/^(.+)を取り消す$/, f.aDrop], [/^(.+)を1つ増やす$/, f.aMore], [/^(.+)のサイズ$/, f.aSize], [/^(.+)の種類$/, f.aKind]];
    for (var i = 0; i < forms.length; i++) {
      if ((m = forms[i][0].exec(ja)) && (x = itemLabel(m[1], c)) !== null) return forms[i][1](x);
    }
    return null;
  }

  var api = { LANGS: LANGS, COL: COL, T: T, ALLERGEN: ALLERGEN, NOTE: NOTE, STORE_KEY: STORE_KEY, translate: translate, translateLabel: translateLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root || !root.document) return;

  // ── ここから画面 ──────────────
  var doc = root.document;
  // 字だけを差し替える所（中の部品はそのまま）
  var TEXT_SEL = '[data-i18n]:not([data-i18n="html"]),.tz-name,.card-name,.card .tag,.card-desc,.heat a,.alg-ic,.alg-tx,.alg-tx strong,.alg-note,'
    + '.sz,.sz-badge,.kd,.sz-hint,.kd-hint,.kago-btn,.incart .nw,.stp .sn small,.card .price small,.feat-price small,#floatingCartShipping,.cb-t,.cb-t .nw';
  // 太字などを含めて、中身ごと差し替える所
  var HTML_SEL = '[data-i18n="html"]';
  var LABEL_SEL = '.card .kago-btn,.card .stp,.card .stp .sb,.card .sizes,.card .kinds';
  // top.js が後から字を書く場所（ここだけ見張る）
  var WATCH_SEL = '#menu,.feat-price,#floatingCart';
  var current = 'ja';
  var watcher = null;

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  // その部品が「何語か」の印。訳した部品が日本語の章の中にある時・訳せず日本語のまま残った時だけ付ける（書体の出し分けに使う）
  function markLang(el, want) {
    var up = el.parentElement && el.parentElement.closest('[lang]');
    var inherited = up ? up.getAttribute('lang') : 'ja';
    if (want !== inherited) { el.setAttribute('lang', want); el._lg = 1; }
    else if (el._lg) { el.removeAttribute('lang'); el._lg = 0; }
  }

  function applyText(el) {
    var hit = false, miss = false, first = null;
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      var cur = n.nodeValue;
      if (n._out === undefined || cur !== n._out) n._ja = cur;      // top.js が日本語で書き直した直後
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(n._ja), out = n._ja;
      if (first === null) first = m[2];
      if (current !== 'ja') {
        var t = translate(m[2], current);
        if (t === null) miss = true; else { hit = true; out = m[1] + t + m[3]; }
      }
      if (cur !== out) n.nodeValue = out;
      n._out = out;
    }
    if (first === null) return;
    if (current === 'ja') {
      if (el._lg) { el.removeAttribute('lang'); el._lg = 0; }
      if (el._dj) { el.removeAttribute('data-ja'); el.removeAttribute('data-tl'); el._dj = 0; }
      return;
    }
    markLang(el, hit || !miss ? current : 'ja');
    // top.js が読む字は日本語の元の字のまま渡す（data-ja）。太字にした時の幅の取り置きは訳した字で（data-tl・top.css）
    if (el.matches('.kd,.sz,.feat-tx h2')) {
      el.setAttribute('data-ja', first);
      el.setAttribute('data-tl', el.textContent);
      el._dj = 1;
    }
  }

  function applyHtml(el) {
    if (el._jh === undefined) { if (current === 'ja') return; el._jh = el.innerHTML; el._now = el._jh; }
    var t = current === 'ja' ? null : translate(norm(el._jh), current);
    var out = t === null ? el._jh : t;
    if (el._now !== out) { el.innerHTML = out; el._now = out; }
    if (current === 'ja') { if (el._lg) { el.removeAttribute('lang'); el._lg = 0; } }
    else markLang(el, t === null ? 'ja' : current);
  }

  function applyLabel(el) {
    var cur = el.getAttribute('aria-label');
    if (cur === null) return;
    if (el._lo === undefined || cur !== el._lo) el._lj = cur;
    var t = current === 'ja' ? null : translateLabel(el._lj, current);
    var out = t === null ? el._lj : t;
    if (cur !== out) el.setAttribute('aria-label', out);
    el._lo = out;
  }

  function each(scope, sel, fn) {
    if (scope.matches && scope.matches(sel)) fn(scope);
    Array.prototype.forEach.call(scope.querySelectorAll(sel), fn);
  }
  function applyIn(scope) {
    each(scope, HTML_SEL, applyHtml);
    each(scope, TEXT_SEL, applyText);
    each(scope, LABEL_SEL, applyLabel);
  }
  // 下の帯は、字の長さで高さが変わる。右下の Instagram・LINE が重ならないよう、高さを top.css に渡し直す（top.js と同じ値の出し方）
  function syncBarHeight() {
    var cart = doc.getElementById('floatingCart');
    if (cart && !cart.classList.contains('off')) doc.documentElement.style.setProperty('--cb', cart.offsetHeight + 'px');
  }
  function watch(on) {
    if (!('MutationObserver' in root)) return;
    if (!on) { if (watcher) { watcher.disconnect(); watcher = null; } return; }
    if (watcher) return;
    watcher = new MutationObserver(function () {
      Array.prototype.forEach.call(doc.querySelectorAll(WATCH_SEL), applyIn);
      watcher.takeRecords();          // 自分で書いた分は数えない
      syncBarHeight();
    });
    Array.prototype.forEach.call(doc.querySelectorAll(WATCH_SEL), function (el) {
      watcher.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  function showNote() {
    var note = doc.getElementById('langNote');
    if (!note) return;
    if (current === 'ja') { note.hidden = true; note.textContent = ''; note.removeAttribute('lang'); return; }
    note.innerHTML = NOTE[COL[current]];
    note.setAttribute('lang', current);
    note.hidden = false;
  }
  function showChoice() {
    Array.prototype.forEach.call(doc.querySelectorAll('.lang-b'), function (b) {
      var on = b.getAttribute('data-lang') === current;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setLang(lang, keep) {
    if (LANGS.indexOf(lang) === -1) lang = 'ja';
    var was = current;
    current = lang;
    if (keep) { try { root.localStorage.setItem(STORE_KEY, lang); } catch (e) { /* 覚えられない端末では、その場だけ切り替える */ } }
    showChoice();
    if (lang === 'ja' && was === 'ja') return;        // 日本語のままのお客様には何もしない
    watch(false);
    doc.documentElement.setAttribute('lang', lang);
    applyIn(doc.body);
    showNote();
    if (lang !== 'ja') watch(true);
    syncBarHeight();
  }
  function getLang() { return current; }

  function init() {
    var box = doc.getElementById('langBox'), row = doc.getElementById('langRow'), mnav = doc.querySelector('.mnav');
    if (box) box.hidden = false;
    if (row) row.hidden = false;
    doc.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.lang-b') : null;
      if (b) {
        setLang(b.getAttribute('data-lang'), true);
        if (box) box.open = false;
        return;
      }
      if (box && box.open && !box.contains(e.target)) box.open = false;
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box && box.open) { box.open = false; box.querySelector('summary').focus(); }
    });
    // 言葉の一覧とスマホのメニューは、片方を開いたらもう片方を閉じる（重ならないように）
    if (box && mnav) {
      box.addEventListener('toggle', function () { if (box.open) mnav.open = false; });
      mnav.addEventListener('toggle', function () { if (mnav.open) box.open = false; });
    }
    var saved = 'ja';
    try { saved = root.localStorage.getItem(STORE_KEY) || 'ja'; } catch (e) { saved = 'ja'; }
    setLang(saved, false);
  }

  root.AikaLang = { set: function (lang) { setLang(lang, true); }, get: getLang, LANGS: LANGS };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : null);

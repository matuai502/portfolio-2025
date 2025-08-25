'use strict'; // ← 厳格モード。ケアレスミス（暗黙のグローバル変数など）を防ぐためのおまじない

/** ================================
 *  セクションのフェードイン（IntersectionObserver）
 *  画面に入ってきたらフワッと表示させる仕組み
 * ================================ */
const sections = document.querySelectorAll('section'); // ページ内の<section>を全部とってくる
if ('IntersectionObserver' in window) { // ブラウザが対応してるかチェック
  // IntersectionObserver…「要素が画面にどれくらい入ってきたか」を教えてくれる便利API
  const observer = new IntersectionObserver((entries) => {
    // entries: 監視中の要素に対して「入ってきた/出ていった」がまとまって渡ってくる
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('show');
      // isIntersecting=true…対象がビューポートに入ってきた合図
      // .show を付与 → CSS側で opacity/transform を元に戻す（＝ふわっと表示）
    });
  }, { threshold: 0.2 }); // threshold: 20%入ってきたら反応する（0〜1の割合）

  sections.forEach((sec) => observer.observe(sec)); // すべての<section>を監視開始
} else {
  // 古いブラウザ（Observer非対応）のときは、とりあえず全部見せる処理にフォールバック
  sections.forEach((sec) => sec.classList.add('show'));
}

/** ================================
 *  「トップへ戻る」ボタン
 *  一定以上スクロールしたら表示、押したら上までスッと戻る
 * ================================ */
const toTop = document.getElementById('toTop'); // HTML側の #toTop 要素を取得
if (toTop) { // 念のため存在チェック（ページによって無い場合も想定）
  const onScroll = () => {
    // window.scrollY … 今どれだけ縦にスクロールしてるか（px）
    // 200pxを超えたら表示、未満なら非表示。display切替はCSSで見た目をOFF/ON
    toTop.style.display = (window.scrollY > 200) ? 'flex' : 'none';
  };
  // passive:true … スクロールのたびに呼ばれるイベント。ブラウザ最適化のヒント（パフォーマンス向上）
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // ページ読み込み直後の状態も正しく反映しておく

  toTop.addEventListener('click', () => {
    // ページ一番上（top:0）に「スムーズスクロール」で移動
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ==========================
   ローディング開始処理
   ========================== */
// どのタイミングで読み込みが始まったかを記録しておく（後で最小表示時間の計算に使う）
window.__LOADER_START = performance.now(); // performance.now()…高精度な現在時刻（ms）
document.documentElement.classList.add('is-loading'); 
// <html>に is-loading を付ける → CSSで「スクロール禁止」「ローダー表示」などを適用

/* ==========================
   ローディング終了処理（最低1秒保証）
   読み込みが速すぎても「最低1秒はローダーを見せる」ための仕掛け
   ========================== */
(function(){
  const MIN_SHOW_MS = 1000; // ← 最小表示1秒（1000ミリ秒）
  const startAt = window.__LOADER_START || performance.now(); 
  // 念のため保険：上で取れなかった場合でも今の時刻を開始時刻とする

  function hideLoader(){
    // 実際にローダー（#loader）をフェードアウト→消す処理
    const el = document.getElementById('loader'); // ローダー本体の要素を取得
    if(!el || el.classList.contains('hide')) return; 
    // すでに消した後にもう一回呼ばれても何もしない（二重実行防止）

    el.classList.add('hide'); 
    // CSS側の .hide で「opacityを0にしてフェードアウト」する想定

    // transitionend…CSSのアニメーション（トランジション）が終わったタイミングのイベント
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    // once:true…1回だけ反応して消える（イベントの付けっぱなし防止）

    document.documentElement.classList.remove('is-loading');
    // <html>から is-loading を外す → スクロール禁止などを解除
  }

  window.addEventListener('load', () => {
    // ページ内の画像など「すべてのリソースの読み込み完了」で発火
    const elapsed = performance.now() - startAt; // 読み込みに実際かかった時間（ms）
    const remain  = Math.max(MIN_SHOW_MS - elapsed, 0);
    // 最小表示時間 - 実際の経過時間 = 残り見せるべき時間
    // もしもう1秒以上経っているなら残りは0（すぐ消す）

    setTimeout(hideLoader, remain); 
    // 残り時間ぶん待ってからローダーを閉じる（＝最低1秒は見せられる）
  });

  setTimeout(hideLoader, 10000);
  // セーフティ：万が一 load が来ない・何かで詰まった場合でも10秒で強制的に閉じる
})();

/** ================================
 *  スライダー（画像が横に流れていくやつ）
 *  3秒ごとに次の画像へ、自分でも前後ボタンで操作できる
 * ================================ */
document.addEventListener("DOMContentLoaded", () => {
  // DOMContentLoaded … HTMLの構造が読み込み終わったタイミング（画像の読み込みは待たない）
  const slides = document.getElementById("slides"); // 横並びにする「中身の帯」の要素
  if (!slides) return; // #slides が無いページでは何もしない（エラー防止）

  const total = 10;            // 画像の枚数（img1.jpg ～ img10.jpg を使う想定）
  const basePath = "images/";  // 画像が置いてあるフォルダ（相対パス）
  const images = [];           // 画像ファイルのリストを入れていく配列

  // 1〜10の連番でファイル名を作って配列に詰める
  for (let i = 1; i <= total; i++) {
    images.push(`${basePath}img${i}.jpg`);
  }

  // <img>タグを作って #slides の中にどんどん追加する
  images.forEach(src => {
    const img = document.createElement("img"); // <img>要素をJSで作成
    img.src = src;                              // 画像の場所を指定
    img.alt = "";                               // alt（代替テキスト）は必要なら説明を入れる
    slides.appendChild(img);                    // できた<img>をDOMに入れる
  });

  let index = 0; // いま何枚目を表示しているか（0からスタート）

  function showSlide(i) {
    // i（見せたい番号）を受け取り、範囲外に出ないようにグルっと巻き戻す
    index = (i + images.length) % images.length;
    // 横に並べた画像を、帯ごと左にズラす（-100%ずらすと1枚分左へ）
    slides.style.transform = `translateX(${-index * 100}%)`;
  }

  // 前へ・次へボタン
  const prev = document.getElementById("prev");
  const next = document.getElementById("next");
  if (prev) prev.addEventListener("click", () => showSlide(index - 1)); // 1つ前の画像へ
  if (next) next.addEventListener("click", () => showSlide(index + 1)); // 1つ次の画像へ

  // 自動再生：3秒ごとに次の画像へ
  setInterval(() => showSlide(index + 1), 3000);

  showSlide(0); // 最初に0番目（1枚目）を表示
});

/** ================================
 *  ハンバーガーメニュー（スマホ用の右から出てくるナビ）
 *  ボタンで開閉、背景タップやESCキーでも閉じる
 * ================================ */
(function(){
  const btn   = document.getElementById('menuToggle'); // 開閉ボタン（ハンバーガーアイコン）
  const nav   = document.getElementById('siteNav');    // ナビ本体（右からスライドインするやつ）
  const scrim = document.getElementById('scrim');      // ナビの背後に出る半透明の暗幕
  if(!btn || !nav || !scrim) return; // 必要な要素が揃ってなければ何もしない（安全策）

  // メニューを開くときの処理
  const openMenu = () => {
    btn.setAttribute('aria-expanded', 'true');     // スクリーンリーダー向け：「開いてます」
    nav.classList.add('open');                      // CSSの .open で右から表示させる
    scrim.hidden = false;                           // まずは非表示解除（display相当）
    requestAnimationFrame(() => scrim.classList.add('show')); 
    // rAFで1フレーム後に .show を付ける → CSSのtransitionでふわっと表示
    document.body.classList.add('menu-open');      // 背景スクロールを止める（CSSでoverflow hidden）
    btn.setAttribute('aria-label', 'メニューを閉じる'); // 音声読み上げ用の説明を更新
  };

  // メニューを閉じるときの処理
  const closeMenu = () => {
    btn.setAttribute('aria-expanded', 'false');    // 「閉じてます」
    nav.classList.remove('open');                  // スライドインを解除（右へ戻す）
    scrim.classList.remove('show');                // 暗幕のフェードアウト開始
    document.body.classList.remove('menu-open');   // スクロール停止を解除
    btn.setAttribute('aria-label', 'メニューを開く');  // ボタン説明を元に戻す
    setTimeout(() => { scrim.hidden = true; }, 200); 
    // CSSのフェードアウト時間に合わせて少し待ってから完全非表示
  };

  // ボタンをクリックしたら、開いていれば閉じる／閉じていれば開く
  btn.addEventListener('click', () => {
    const expanded = btn.getAttribute('aria-expanded') === 'true'; // いま開いてる？
    expanded ? closeMenu() : openMenu(); // 三項演算子で分岐
  });

  // 背景（暗幕）をクリックしても閉じる
  scrim.addEventListener('click', closeMenu);

  // ナビ内のリンクをクリックしたら閉じる（ページ遷移前にメニューをしまう）
  nav.addEventListener('click', e => { 
    if(e.target.closest('a')) closeMenu(); // クリック元の祖先に<a>があるか判定
  });

  // キーボードのESCキーでも閉じる（アクセシビリティ対応）
  window.addEventListener('keydown', e => {
    if(e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') closeMenu();
  });
})();

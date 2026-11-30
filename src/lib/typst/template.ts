// Typst önsöz (preamble) — sayfa geometrisi + #set kuralları + #show yardımcıları.
// Tek dizge döner; tüm "görünüm" buradan okunur (diff'lenebilir).

import type { TypstBookInput } from "./serialize";
import { typstFontExpr } from "./fonts";
import { TYPOGRAPHY_RULES } from "@/lib/layout/typographyRules";

// Typst leading = satır KUTULARI arası boşluk; bizim leadingPt = taban-taban
// toplam satır yüksekliği. ÖLÇÜMLE kalibre edildi (Vollkorn 11pt): leading=4pt →
// pitch 11.4pt, yani satır kutusu ≈ 0.67·punto. Hedef pitch = leadingPt →
// leading = leadingPt - 0.67·punto. (Otomatik: ~%120 ≈ 0.53·punto leading.)
const FONT_BOX_RATIO = 0.67;
function leadingExpr(leadingPt: number, bodySizePt: number): string {
  const lead = leadingPt > 0 ? leadingPt - FONT_BOX_RATIO * bodySizePt : 0.53 * bodySizePt;
  return `${Math.max(0, lead).toFixed(2)}pt`;
}

// Kesim (kros) işaretleri — pdf.ts drawCropMarks geometrisinin Typst portu.
// Her trim köşesinde, taşma kenarı ile kâğıt kenarı arasındaki DIŞ bantta, trim
// kenarına hizalı dikey + yatay tik. Sayfa arka planına (#place, MediaBox mutlak)
// çizilir. cropMarks kapalıysa "none".
function cropMarksBg(pw: number, ph: number, to: number, bleedMm: number): string {
  const b = to - bleedMm; // dış bant genişliği (kros uzunluğu)
  if (b <= 0) return "none";
  const S = "0.4pt + black";
  const mm = (n: number) => `${n.toFixed(3)}mm`;
  const seg = (x1: number, y1: number, x2: number, y2: number) =>
    `place(top + left, line(start: (${mm(x1)}, ${mm(y1)}), end: (${mm(x2)}, ${mm(y2)}), stroke: ${S}))`;
  const marks = [
    seg(to, 0, to, b), seg(0, to, b, to), // sol-üst
    seg(pw - to, 0, pw - to, b), seg(pw - b, to, pw, to), // sağ-üst
    seg(to, ph - b, to, ph), seg(0, ph - to, b, ph - to), // sol-alt
    seg(pw - to, ph - b, pw - to, ph), seg(pw - b, ph - to, pw, ph - to), // sağ-alt
  ];
  return `{\n  ${marks.join("\n  ")}\n}`;
}

// Statik Typst yardımcıları (başlık seviyeleri + bölüm açılışı + drop-cap + ara
// başlık). String.raw → drop-cap ölçümündeki "\" satır-sonu kaçmasın. JS
// interpolasyonu YOK (hepsi sabit).
const HELPERS = String.raw`#set heading(numbering: none)
// Başlıklar ASLA yaslanmaz + hecelenmez (dizgi kuralı): gövdenin justify/
// hyphenate ayarı başlığa sızarsa kelime araları açılır ve "YÖN-TEMİ" gibi
// heceden bölünmeler çıkar.
//
// TİPOGRAFİ KURALLARI (typographyRules.ts — iki motor ortak):
//  • Önce-boşluğu (_hb / ardışıkta _ht) SERİALİZER emit eder (önceki bloğu o
//    bilir, kural 6); v(weak) sayfa başında kendiliğinden düşer (kural 7).
//  • _hguard: başlık, kullanılabilir yüksekliğin son bölgesinde başlayamaz
//    (kural 3) — sınır _hlim önsözde hesaplanır.
//  • block(sticky, breakable: false): başlık sayfa sonunda tek kalamaz, takip
//    eden bloğa yapışır (kural 2/5); Typst'in dul/yetim maliyeti ilk satırın
//    yalnız kalmasını zaten engeller (kural 4). below: _ha = sonra 1 satır.
// İÇ TASARIM KONSEPTİ: _cfg (önsözde) bölüm/ara başlık/alıntı/üst bilgi/sayfa
// numarası/sahne ayracı biçimini; _hf başlık yazı tipini taşır. Varsayılanlar
// bugünkü görünümün aynısıdır. BÜYÜK HARF dönüşümleri JS'te Türkçe kuralıyla
// yapılır (Typst upper() "i"yi "I" yapar, "İ" değil).
#let _poem = _cfg.chapter == "poem-left" or _cfg.chapter == "poem-center"
#let _chleft = _cfg.chapter in ("left-rule", "minimal-left", "numeral-left", "boxed", "poem-left")
#let _subal = if _cfg.sub == "center" { center } else { left }
#let _subsize = if _cfg.sub == "left-caps" { 10.5pt } else if _cfg.sub == "left" { 14.5pt } else { 16pt }
// Başlıkların yazı tipi: TEK show-set kuralı (biçim çubuğundaki blok-bazlı yazı
// tipi, başlığın yanında yerel bir "show heading" kuralıyla bunu geçer).
#show heading: set text(font: _hf)
#show heading.where(level: 1): it => {
  set par(first-line-indent: 0pt, justify: false)
  set text(hyphenate: false)
  let st = _cfg.chapter
  let k = _cfg.scale
  // Aralıklı büyük harf: görünen başlık, JS'te Türkçe kuralıyla büyük harfe
  // çevrilmiş <chup> kaydından okunur (içindekiler özgün yazımı gösterir).
  if st == "spaced-caps" { context { let ups = query(selector(<chup>).before(here())); align(center, text(size: 15pt * k, weight: 400, tracking: 0.18em, if ups.len() > 0 { ups.last().value } else { it.body })) } }
  else if st == "ornament" { align(center, text(size: 19pt * k, weight: 400, style: "italic", it.body)) }
  else if st == "left-rule" { align(left, text(size: 20pt * k, weight: 700, it.body)); v(0.5em, weak: false); line(length: 100%, stroke: 0.6pt) }
  else if st == "minimal-left" { align(left, text(size: 26pt * k, weight: 400, it.body)) }
  else if st == "numeral-left" or st == "boxed" { align(left, text(size: 21pt * k, weight: 700, it.body)) }
  else if st == "numeral-center" { align(center, text(size: 19pt * k, weight: 600, it.body)) }
  else if st == "poem-left" { align(left, text(size: 12.5pt * k, weight: 600, it.body)) }
  else if st == "poem-center" { align(center, text(size: 13pt * k, weight: 400, style: "italic", it.body)) }
  else { align(center, text(size: 20pt * k, weight: 700, it.body)) }
}
#show heading.where(level: 2): it => block(sticky: true, breakable: false, width: 100%, above: 0pt, below: _ha, { set par(first-line-indent: 0pt, justify: false); set text(hyphenate: false); align(_subal, text(size: _subsize, weight: 700, tracking: if _cfg.sub == "left-caps" { 0.1em } else { 0pt }, it.body)) })
#show heading.where(level: 3): it => block(sticky: true, breakable: false, width: 100%, above: 0pt, below: _ha, { set par(first-line-indent: 0pt, justify: false); set text(hyphenate: false); text(size: 14pt, weight: 700, it.body) })
#show heading.where(level: 4): it => block(sticky: true, breakable: false, width: 100%, above: 0pt, below: _ha, { set par(first-line-indent: 0pt, justify: false); set text(hyphenate: false); text(size: 12pt, weight: 700, it.body) })
#let _subhead(font: _hf, body) = block(sticky: true, breakable: false, width: 100%, above: 0pt, below: _ha, { set par(first-line-indent: 0pt, justify: false); set text(hyphenate: false, font: font); align(_subal, text(size: 11pt, weight: 700, tracking: if _cfg.sub == "left-caps" { 0.1em } else { 0pt }, body)) })
#let _orn = ("EB Garamond", "Cormorant Garamond", "Source Serif 4")
// SÜS (konseptte seçilir): bölüm başı süsü, başlık altı süs ve sahne ayracı
// aynı süsü kullanır. ✦ ve —◆— çizilir (yazı tipine bağlı değil).
#let _orng(sz) = {
  let k = _cfg.orn
  let ink = luma(60)
  if k == "none" { none }
  else if k == "leaf" { text(font: _orn, size: sz, fill: ink)[❧] }
  else if k == "asterism" { text(font: ("Literata", "Cormorant Garamond", "Inter", "Source Serif 4"), size: sz * 0.85, fill: ink)[⁂] }
  else if k == "star" {
    let r = sz * 0.28
    let q = r * 0.3
    box(polygon(fill: ink, (r, 0pt), (r + q, r - q), (2 * r, r), (r + q, r + q), (r, 2 * r), (r - q, r + q), (0pt, r), (r - q, r - q)))
  }
  else if k == "diamond-rule" {
    box(grid(columns: 3, column-gutter: sz * 0.22, align: horizon,
      line(length: sz * 1.6, stroke: 0.5pt + luma(90)),
      rotate(45deg, square(size: sz * 0.2, fill: ink)),
      line(length: sz * 1.6, stroke: 0.5pt + luma(90))))
  }
  else { text(font: _orn, size: sz, fill: ink)[❦] }
}
// ── Dipnotlar ──
// Sayfa altı: Typst'in kendi #footnote'u. Bölüm/kitap sonu: işaret (üst simge)
// + metadata kaydı; _endnotes() bölüm sonunda, _endnotesAll() "Notlar"da dizer.
#let _chc = counter("ks-chc")
#let _chs = state("ks-chs", none)
#let _enc = counter("ks-en")
#let _fnnum(n) = numbering(if _cfg.fnnum == "symbols" { "*" } else { "1" }, n)
#let _fn(body) = {
  if _cfg.fn == "page" { footnote(body) } else {
    _enc.step()
    context {
      let n = _enc.get().first()
      super(_fnnum(n))
      [#metadata((n: n, ch: _chc.get().first(), title: _chs.get(), body: body))<ks-en>]
    }
  }
}
#let _enentry(m) = block(above: 0.45em, below: 0.45em, {
  set par(first-line-indent: 0pt, hanging-indent: 1.6em, justify: _cfg.fnjust)
  set text(size: _cfg.fnsize, style: "normal", weight: "regular", tracking: 0pt)
  box(width: 1.6em, _fnnum(m.value.n) + if _cfg.fnnum == "symbols" { [] } else { [.] })
  m.value.body
})
#let _enhead(t) = block(above: 2em, below: 0.9em, sticky: true, width: 100%, {
  set par(first-line-indent: 0pt, justify: false)
  align(center, text(font: _hf, size: 10pt, weight: 600, tracking: 0.12em, t))
})
// Bölüm sonu notları (bu bölümün işaretleri).
#let _endnotes(title) = context {
  let ch = _chc.get().first()
  let ns = query(<ks-en>).filter(m => m.value.ch == ch)
  if ns.len() > 0 {
    block(above: 1.6em, below: 0pt, line(length: 22%, stroke: 0.4pt))
    _enhead(title)
    for m in ns { _enentry(m) }
  }
}
// Kitap sonu "Notlar": numara bölümde yeniden başlıyorsa bölüm adlarıyla gruplanır.
#let _endnotesAll() = context {
  let ns = query(<ks-en>)
  let last = -1
  for m in ns {
    if _cfg.fnreset == "chapter" and m.value.ch != last {
      last = m.value.ch
      if m.value.title != none { block(above: 1.4em, below: 0.6em, sticky: true, text(font: _hf, size: 9.5pt, weight: 700, m.value.title)) }
    }
    _enentry(m)
  }
}
// mark: tıklanabilir önizlemenin konum işareti (serialize.ts chapterOpen verir).
// Bölüm açılışının EN ÜSTÜNE konur (numara/kicker dahil tüm açılış başlığa ait
// sayılsın; aksi halde numaranın üstü önceki bölümün son paragrafına bağlanıyordu).
// DİKKAT: serialize.ts her bölümde mark: verir → bu parametre SİLİNMEMELİ.
#let _chapter(kicker: none, ornament: "none", right: true, top: 30mm, num: none, mark: none, body) = {
  let st = _cfg.chapter
  // Sağ-sayfa açılışında dolgu çift sayfa gerçek kitaptaki gibi TAM BOŞ basılır:
  // pagebreak(to: "odd") dolguya koşu başlığı + sayfa numarası basıyordu.
  // İşaret dolgudan SONRA → bölümün kendi sayfasında.
  if _cfg.newpage { pagebreak(weak: true); if right { context if calc.even(here().page()) { page(header: none, footer: none)[] } }; mark } else { v(2.2em, weak: true) }
  // Dipnot: bölüm sayacı (sonnotlar bölüme göre toplanır) + bölümde yeniden başlama.
  _chc.step()
  if _cfg.fnreset == "chapter" { counter(footnote).update(0); _enc.update(0) }
  v(top)
  let al = if _chleft { left } else { center }
  let head = {
    if not _cfg.newpage { mark }
    set par(first-line-indent: 0pt, justify: false)
    set text(hyphenate: false)
    if st == "numeral-left" and num != none { align(left, text(font: _hf, size: 60pt * _cfg.scale, weight: 400, fill: luma(115), num)); v(0.05em) }
    else if st == "numeral-center" and num != none { align(center, text(font: _hf, size: 54pt * _cfg.scale, weight: 400, num)); v(0.15em) }
    else if st == "boxed" and num != none { box(fill: black, inset: (x: 0.6em, y: 0.4em), radius: 2.5pt, text(font: _hf, size: 18pt, weight: 700, fill: white, num)); v(0.8em) }
    else if st == "ornament" { if _cfg.orn != "none" { align(center, _orng(26pt)); v(0.35em) } }
    else if kicker != none and not _poem {
      // Varsayılan (ortalı) biçim bugünkü kicker'ın aynısı; konseptler daha ince.
      if st == "centered" { align(center, text(font: _hf, size: 11pt, weight: 700, tracking: 0.12em, kicker)); v(0.5em) }
      else { align(al, text(font: _hf, size: 9.5pt, weight: if st == "spaced-caps" { 400 } else { 700 }, tracking: 0.16em, kicker)); v(0.6em) }
    }
    body
    if ornament == "rule" { v(0.4em); align(al, line(length: 14%, stroke: 0.6pt + black)) }
    if ornament == "dots" { v(0.3em); align(center, text(size: 13pt)[• • •]) }
    if ornament == "fleuron" and _cfg.orn != "none" { v(0.35em); align(center, _orng(15pt)) }
  }
  // Akış içindeki başlık (şiir) sayfa sonunda yalnız kalmasın: ilk satırlarla birlikte.
  if _cfg.newpage { head } else { block(sticky: true, breakable: false, width: 100%, head) }
  v(if _poem { 1.1em } else { 14mm })
}
// Sahne ayracı ("* * *" satırı): konseptin seçtiği işaretle ortalı.
#let _scene() = {
  let sc = _cfg.scene
  // "fleuron"/"asterism" ayracı konseptin SEÇİLEN süsünü çizer; süs yoksa boşluk.
  let orn = sc == "fleuron" or sc == "asterism"
  if sc == "space" or (orn and _cfg.orn == "none") { v(1.8em, weak: true) } else {
    block(above: 1.2em, below: 1.2em, width: 100%, align(center, {
      set par(first-line-indent: 0pt, justify: false)
      if orn { _orng(13pt) }
      else if sc == "rule" { line(length: 16%, stroke: 0.5pt) }
      else [\* #h(0.7em) \* #h(0.7em) \*]
    }))
  }
}
// Alıntı (> satırları): girintili italik (bugünkü) / gri kutu / sol çizgi.
#let _quote(indent, body) = {
  let q = _cfg.quote
  if q == "box" { block(width: 100%, fill: luma(242), inset: (x: 0.95em, y: 0.8em), radius: 2pt, { set par(first-line-indent: 0pt); body }) }
  else if q == "bar" { block(inset: (left: 0.95em, y: 0.1em), stroke: (left: 1.6pt + luma(95)), { set par(first-line-indent: 0pt); body }) }
  else { block(inset: (x: indent), emph(body)) }
}
// Bölümün ilk kelimeleri: büyük harf (JS'te), küçük punto + aralık.
#let _lead(body) = text(size: 0.82em, tracking: 0.07em, body)
#let _dropcap(cap, rest, lines: 2, gap: 0.25em) = layout(bounds => context {
  if rest.trim() == "" { text(size: 1.8em, weight: 700)[#cap] } else {
    let W = bounds.width
    let pitch = measure(box(width: 4cm)[a\ a]).height - measure(box[a]).height
    let cs = lines * pitch
    let capt = text(size: cs, weight: 700, top-edge: "cap-height", bottom-edge: "baseline")[#cap]
    let cw = measure(box(capt)).width
    let iw = cw + gap
    let fw = W - iw
    let words = rest.split(" ")
    let hgt(n) = measure(box(width: fw)[#set par(justify: false); #words.slice(0, calc.min(n, words.len())).join(" ")]).height
    let limit = lines * pitch + pitch * 0.3
    let n = 1
    while n < words.len() and hgt(n + 1) <= limit { n = n + 1 }
    let head = words.slice(0, n).join(" ")
    let tail = if n < words.len() { words.slice(n).join(" ") } else { "" }
    // Baş (harfin yanı) ile gövde AYNI paragraf → par.spacing buraya sızmasın
    // diye blok boşluğu sıfır; dikiş above: par.leading ile gövde ritminde.
    // Kuyruk BÖLÜNEBİLİR blok olmalı: box, sayfadan uzun ilk paragrafta
    // kırpılıp metin KAYBEDİYORDU (açılış 2 satırda kalıyor, devam taşıyordu).
    set block(spacing: 0pt)
    grid(columns: (iw, fw), gutter: 0pt, place(top + left, capt), box(width: fw)[#set par(justify: true, first-line-indent: 0pt); #head])
    if tail != "" { block(width: 100%, above: par.leading, breakable: true)[#set par(justify: true, first-line-indent: 0pt); #tail] }
  }
})
#set outline.entry(fill: repeat(gap: 2.5pt)[.])
// Koşu başlığı/sayfa no'yu ön sayfada VE bölüm açılış sayfasında gizle.
// (Bölümler akış içindeyse — şiir — yalnız ön sayfada gizlenir.)
#let _suppress() = {
  let p = here().page()
  let bs = query(heading.where(level: 1)).filter(h => h.location().page() <= p)
  bs.len() == 0 or (_cfg.newpage and bs.any(h => h.location().page() == p))
}
#let _runHead(bookTitle) = context if not _suppress() {
  let caps = _cfg.rh == "caps"
  set text(size: if caps { 7.5pt } else { 9pt }, style: if caps { "normal" } else { "italic" }, tracking: if caps { 0.15em } else { 0pt })
  if calc.odd(here().page()) {
    let bs = query(heading.where(level: 1)).filter(h => h.location().page() <= here().page())
    if bs.len() > 0 {
      // Dipnotsuz başlık kaydı (<chrh>): başlıktaki dipnot koşu başlığında tekrar çıkmasın.
      let rh = query(<chrh>).filter(m => m.location().page() <= here().page())
      align(right, if rh.len() > 0 { if caps { rh.last().value.up } else { rh.last().value.plain } } else { bs.last().body })
    }
  } else { align(left, bookTitle) }
}
#let _pageFoot() = context if not _suppress() or (_cfg.foliopen and query(heading.where(level: 1)).filter(h => h.location().page() <= here().page()).len() > 0) {
  set text(size: 9pt)
  let n = counter(page).display()
  if _cfg.folio == "center" { align(center, n) } else if calc.odd(here().page()) { align(right, n) } else { align(left, n) }
}
#let _titlepage(title, subtitle, author, publisher) = page(header: none, footer: none)[
  #set par(first-line-indent: 0pt, justify: false, leading: 0.4em)
  #set text(hyphenate: false)
  // fr-tabanlı dikey ritim: başlık üst-üçte bir, yazar alta yakın, bol boşluk.
  // Alt başlık (varsa) başlığın hemen altında; yayınevi sayfanın en altında.
  #v(1.4fr)
  #align(center, text(font: _hf, size: 30pt, weight: 700, title))
  #if subtitle != none [
    #v(5mm)
    #align(center, text(font: _hf, size: 15pt, weight: 400, style: "italic", subtitle))
  ]
  #v(2.4fr)
  #align(center, text(font: _hf, size: 12pt, weight: 600, tracking: 0.18em, author))
  #v(1fr)
  #if publisher != none [
    #align(center, text(font: _hf, size: 10pt, weight: 500, tracking: 0.14em, publisher))
    #v(0.3fr)
  ]
]
#let _biopage(body) = page(header: none, footer: none)[
  #set par(first-line-indent: 0pt, justify: true, leading: 0.6em)
  #set text(size: 9pt)
  #v(18%)
  #body
]
#let _toc(title) = page(header: none, footer: none)[
  #set par(first-line-indent: 0pt)
  #align(center, text(font: _hf, size: 11pt, weight: 600, title))
  #v(0.9em)
  #outline(title: none, target: heading.where(level: 1))
]
// İçindekiler (konsept düzenleri): sade / numaralı / zarif. entries =
// ((etiket, numara, başlık), …) — başlığın özgün yazımı + sayfası (etiketten).
#let _toc2(title, entries) = page(header: none, footer: none)[
  #set par(first-line-indent: 0pt, justify: false)
  #set text(hyphenate: false)
  #align(center, text(font: _hf, size: 11pt, weight: 600, tracking: 0.08em, title))
  #v(1.4em)
  #context {
    let st = _cfg.toc
    for e in entries {
      let loc = locate(label(e.at(0)))
      let pg = str(counter(page).at(loc).first())
      if st == "numbered" {
        block(above: 0.75em, below: 0.75em, link(loc, grid(columns: (2.2em, 1fr, auto), column-gutter: 0.5em,
          text(font: _hf, fill: luma(110), e.at(1)), e.at(2), pg)))
      } else if st == "elegant" {
        block(above: 1.1em, below: 1.1em, width: 100%, link(loc, align(center, [#e.at(2) \ #text(size: 0.82em, style: "italic", fill: luma(90), pg)])))
      } else if st == "classic" {
        block(above: 0.55em, below: 0.55em, link(loc, [#e.at(2) #box(width: 1fr, repeat(gap: 2.5pt)[.]) #pg]))
      } else {
        block(above: 0.8em, below: 0.8em, link(loc, [#e.at(2) #h(1fr) #pg]))
      }
    }
  }
]
// Kaynakça girişi (konsept düzeni): asılı girinti / numaralı / sade.
#let _bib(n, body) = {
  let st = _cfg.bib
  if st == "numbered" {
    block(above: 0.6em, below: 0.6em, grid(columns: (2.4em, 1fr), text(size: 0.93em)[\[#n\]], { set par(first-line-indent: 0pt, justify: false); text(size: 0.93em, body) }))
  } else if st == "plain" {
    block(above: 0.5em, below: 0.5em, { set par(first-line-indent: 0pt, justify: false); text(size: 0.9em, body) })
  } else {
    // Asılı girinti için metin AÇIKÇA paragraf olmalı (blok içi satır içi
    // içerik par kuralının hanging-indent'ini almıyor).
    block(above: 0.6em, below: 0.6em, { set par(first-line-indent: 0pt, justify: false, hanging-indent: 1.4em); par(text(size: 0.93em, body)) })
  }
}
`;

export function buildPreamble(input: TypstBookInput): string {
  const { settings: s, size, margins: m, gutter, bleedMm, markOffsetMm, cropMarks, meta } = input;
  // to = kesim çizgisinin kâğıt kenarına uzaklığı (pdf.ts:377 ile birebir).
  const to = cropMarks && bleedMm > 0 ? markOffsetMm : bleedMm;
  const pageWnum = size.width + 2 * to;
  const pageHnum = size.height + 2 * to;
  const pageW = pageWnum.toFixed(3);
  const pageH = pageHnum.toFixed(3);
  const background = cropMarks && bleedMm > 0 ? cropMarksBg(pageWnum, pageHnum, to, bleedMm) : "none";
  const mTop = (to + m.top).toFixed(3);
  const mBot = (to + m.bottom).toFixed(3);
  const mIn = (to + m.inside + gutter).toFixed(3);
  const mOut = (to + m.outside).toFixed(3);

  const fontExpr = typstFontExpr(s.bodyFontFamily);
  // Başlık yazı tipi (bölüm/ara başlık, kapak sayfası). Boşsa gövdeninki.
  const headFontExpr = typstFontExpr(s.headingFontFamily || s.bodyFontFamily);
  // Dipnot ayarları: bölüm/kitap sonu notlar varsayılan olarak bölümde yeniden başlar.
  const fnPlace = s.footnotePlacement ?? "page";
  // Simge numarası (*, †, ‡…) uzayıp gitmesin: sayfa altında HER SAYFADA, sonnotta
  // her bölümde yeniden başlar.
  const fnSym = s.footnoteNumbering === "symbols";
  const fnReset = fnSym && fnPlace !== "page" ? "chapter" : (s.footnoteRestart ?? (fnPlace === "page" ? "book" : "chapter"));
  const fnPerPage = fnSym && fnPlace === "page";
  const fnSize = (s.footnoteSizePt ?? defaultFootnoteSizePt(s.bodySizePt)).toFixed(1);
  const fnSep =
    s.footnoteSeparator === "none"
      ? "none"
      : s.footnoteSeparator === "full"
        ? "line(length: 100%, stroke: 0.4pt)"
        : "line(length: 22%, stroke: 0.4pt)";
  const cfg = `#let _hf = ${headFontExpr}
#let _cfg = (chapter: "${s.chapterStyle ?? "centered"}", scale: ${(s.chapterTitleScale ?? 1).toFixed(2)}, newpage: ${s.chapterNewPage !== false}, sub: "${s.subheadStyle ?? "center"}", quote: "${s.quoteStyle ?? "indent"}", rh: "${s.runningHeadStyle ?? "italic"}", folio: "${s.folioPosition ?? "outer"}", scene: "${s.sceneBreak ?? "stars"}", foliopen: ${!!s.keepLineBreaks}, orn: "${s.ornamentKind ?? "fleuron"}", toc: "${s.tocStyle ?? "classic"}", bib: "${s.bibStyle ?? "none"}", fn: "${fnPlace}", fnnum: "${s.footnoteNumbering ?? "arabic"}", fnreset: "${fnReset}", fnsize: ${fnSize}pt, fnjust: ${s.align === "justify"})`;
  // Koşu başlığında kitap adı: "caps" biçiminde Türkçe kuralıyla büyük harf.
  const headTitle = s.runningHeadStyle === "caps" ? upperTr(meta.title, s.lang) : meta.title;
  // Tireleme/dil işleme kitabın diline göre (EN kitap → İngilizce desenler).
  const lang = s.lang === "en" ? "en" : "tr";
  const region = s.lang === "en" ? "US" : "TR";
  const justify = s.align === "justify";
  const leading = leadingExpr(s.leadingPt, s.bodySizePt);
  const indent = s.firstLineIndentMm;
  const paraSpacing = s.paragraphSpacingMm;
  const linebreaks = s.lineBreak === "greedy" ? '"simple"' : '"optimized"';

  // ── TİPOGRAFİ KURALLARI (typographyRules.ts) — başlık boşlukları + alt bölge ──
  // pitch = taban-taban satır adımı (satır yüksekliği). Kural 1/6/9 boşlukları
  // bunun katı; kural 3 sınırı (_hlim) sayfa MUTLAK y'sinde: üst marj +
  // kullanılabilir yüksekliğin (1 - koruma bölgesi)'i.
  const pitchPt = s.leadingPt > 0 ? s.leadingPt : 1.2 * s.bodySizePt;
  const hb = (TYPOGRAPHY_RULES.headingBeforeLines * pitchPt).toFixed(2);
  const ha = (TYPOGRAPHY_RULES.headingAfterLines * pitchPt).toFixed(2);
  const ht = (TYPOGRAPHY_RULES.tightHeadingGapLines * pitchPt).toFixed(2);
  const contentHmm = size.height - m.top - m.bottom;
  const hlim = (to + m.top + (1 - TYPOGRAPHY_RULES.bottomProtectionZone) * contentHmm).toFixed(2);
  const typoRules = `#let _hb = ${hb}pt
#let _ha = ${ha}pt
#let _ht = ${ht}pt
#let _hlim = ${hlim}mm
// Başlık ÖNCESİ paket (kural 1/3/6/7): çapa + alt-bölge kararı + önce-boşluk.
// DİKKAT — yakınsama tuzakları (CLI taramasıyla test edildi, 17/17 yakınsar):
//  • Karar here() ile verilemez: guard'ın ürettiği pagebreak kendi konumunu
//    sonraki sayfaya "taşıyıp" kararı tersine çevirir → osilasyon.
//  • Çıplak metadata çapası da yetmez: Typst etiketleri sayfa kırılımında takip
//    eden içerikle GÖÇ eder → sınır bandında yine osilasyon.
//  • Çözüm: çapa, göç etmeyen sıfır-yükseklik BLOK içinde; karar "çapa + boşluk
//    > sınır" (boşluğun sayfa sonunda trimlenmesi kararı etkileyemez).
#let _hpre(tight) = {
  block(height: 0pt, above: 0pt, below: 0pt, [#metadata(none) <hg>])
  context {
    let anchors = query(selector(<hg>).before(here(), inclusive: true))
    if anchors.len() > 0 and anchors.last().location().position().y + (if tight { _ht } else { _hb }) > _hlim { pagebreak(weak: true) }
  }
  v(if tight { _ht } else { _hb }, weak: true)
}`;

  return `// otomatik üretilen — Block[] → Typst (mizanpaj motoru)
${typoRules}
${cfg}
${HELPERS}
#set document(title: ${typstStr(meta.title)}, author: ${typstStr(meta.author)})
#set page(
  width: ${pageW}mm,
  height: ${pageH}mm,
  margin: (top: ${mTop}mm, bottom: ${mBot}mm, inside: ${mIn}mm, outside: ${mOut}mm),
  binding: left,
  numbering: none,
  header: ${
    fnPerPage
      ? `[#counter(footnote).update(0)${s.showRunningHeads ? `#_runHead(${typstStr(headTitle)})` : ""}]`
      : s.showRunningHeads
        ? `_runHead(${typstStr(headTitle)})`
        : "none"
  },
  footer: ${s.showPageNumbers ? "_pageFoot()" : "none"},
  background: ${background},
)
#set text(font: ${fontExpr}, size: ${s.bodySizePt}pt, lang: "${lang}", region: "${region}", hyphenate: ${s.hyphenate}, costs: (widow: ${s.widowControl === false ? 0 : 100}%, orphan: ${s.widowControl === false ? 0 : 100}%), overhang: ${s.opticalMargins !== false}, ligatures: true, discretionary-ligatures: false)
#set par(justify: ${justify}, leading: ${leading}, first-line-indent: (amount: ${indent}mm, all: true), spacing: ${leading} + ${paraSpacing}mm, linebreaks: ${linebreaks})
#set smartquote(enabled: false)
#set footnote(numbering: ${s.footnoteNumbering === "symbols" ? '"*"' : '"1"'})
#set footnote.entry(separator: ${fnSep}, clearance: 1em, gap: 0.5em, indent: 0pt)
#show footnote.entry: it => {
  set par(first-line-indent: 0pt, hanging-indent: 0pt, justify: ${justify}, leading: 0.5em, spacing: 0.5em)
  set text(font: ${fontExpr}, size: ${fnSize}pt, style: "normal", weight: "regular", tracking: 0pt, fill: black)
  // Numara + ince boşluk + not (Typst varsayılanında numara metne yapışık).
  let loc = it.note.location()
  par[#super(numbering(it.note.numbering, ..counter(footnote).at(loc)))#h(0.3em)#it.note.body]
}
`;
}

/** Dipnot puntosu varsayılanı: gövdeden 2 küçük, 7–11 pt arası (panel de bunu gösterir). */
export function defaultFootnoteSizePt(bodySizePt: number): number {
  return Math.min(11, Math.max(7, Math.round((bodySizePt - 2) * 2) / 2));
}

/** Kitabın diline göre BÜYÜK HARF (Türkçe: i → İ, ı → I). */
export function upperTr(s: string, lang?: "tr" | "en"): string {
  return s.toLocaleUpperCase(lang === "en" ? "en" : "tr");
}

// Typst string literali (çift tırnaklı; yalnız \ ve " kaçırılır — içerik kaçışı DEĞİL).
export function typstStr(s: string): string {
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")}"`;
}

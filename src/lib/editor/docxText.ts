// Editör için .docx → düz metin. Mizanpajın parseDocx'ini yeniden kullanır;
// blokları paragraflara (boş satırla ayrılmış) düzleştirir. Word'deki BAŞLIKLAR
// ("Başlık 1/2" stilleri) "# " / "## " ile korunur → editörün gördüğü bölümler
// Mizanpaj'a da bölüm olarak geçer (eskiden düz paragrafa dönüyordu).
//
// Dipnotlar: parseDocx başvuruları "[^n]" metni, tanımları "[^n]: not" paragrafı
// olarak verir; ikisi de buradan aynen geçer. Tablolar burada düşürüldüğü için
// tablo hücresindeki başvuruların tanımları da düşürülür (yetim kalmasın).

import { parseDocx } from "@/lib/layout/docx";
import { HEADING_KEYWORDS, looksLikeHeading } from "@/lib/layout/paginate";
import { FN_DEF_RE, FN_REF_RE } from "@/lib/layout/footnotes";

export type DocxTextResult = {
  text: string;
  paragraphCount: number;
  /** Metne aktarılan dipnot sayısı (sonnotlar dahil). */
  footnoteCount: number;
};

export function docxToText(buffer: ArrayBuffer): DocxTextResult {
  // "faithful" modu paragraf yapısını en sadık biçimde korur.
  const { blocks, footnoteCount: total } = parseDocx(buffer, "faithful");

  // Düşürülen tabloların içindeki dipnot kimlikleri.
  const tableNoteIds = new Set<string>();
  if (total > 0) {
    for (const block of blocks) {
      if (block.type !== "table") continue;
      for (const row of block.rows)
        for (const cell of row)
          for (const r of cell)
            for (const m of r.text.matchAll(new RegExp(FN_REF_RE.source, "g"))) tableNoteIds.add(m[1]);
    }
  }

  const paragraphs: string[] = [];
  let defCount = 0;
  for (const block of blocks) {
    if (block.type === "blank") continue;
    if (!("runs" in block)) continue;
    const line = block.runs
      .map((r) => r.text)
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    if (!line) continue;
    if (block.type === "heading") {
      // "BÖLÜM 3" üst yazısı ayrı bir başlık satırı olarak yazılır; Mizanpaj onu
      // yine bir sonraki başlığın üst yazısına katlar (blocksToMarkdown ile aynı).
      if (block.kicker) paragraphs.push("# " + block.kicker);
      let lvl = Math.min(block.level, 4);
      // Word'de "Başlık 2" ile yazılmış "Bölüm 3 — …" / "Önsöz" de bölümdür
      // (Mizanpaj'ın Word içe aktarmasındaki kuralın aynısı).
      if (lvl >= 2 && HEADING_KEYWORDS.test(line)) lvl = 1;
      // Mizanpaj'ın kendi sezgisinin bölüm saydığı (ör. TAMAMI BÜYÜK HARF) "Başlık 2"
      // satırı işaretsiz bırakılır → eskisi gibi Mizanpaj karar verir.
      if (lvl >= 2 && looksLikeHeading(line)) {
        paragraphs.push(line);
        continue;
      }
      paragraphs.push("#".repeat(lvl) + " " + line);
      continue;
    }
    if (total > 0) {
      const def = FN_DEF_RE.exec(line);
      if (def) {
        if (tableNoteIds.has(def[1])) continue;
        defCount++;
      }
    }
    paragraphs.push(line);
  }

  return {
    text: paragraphs.join("\n\n"),
    paragraphCount: paragraphs.length - defCount,
    footnoteCount: defCount,
  };
}

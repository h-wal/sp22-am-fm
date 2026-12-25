// Small PDF helper using macOS PDFKit (no installs).
//   swift tools/pdfkit.swift merge out.pdf a.pdf b.pdf ...
//   swift tools/pdfkit.swift find file.pdf startPage "text 1" "text 2" ...   -> page numbers (1-based), -1 if missing
//   swift tools/pdfkit.swift render file.pdf outDir [scale]                   -> outDir/page-NN.png
//   swift tools/pdfkit.swift pages file.pdf
//   swift tools/pdfkit.swift sheet file.pdf out.png cols scale first last  -> grid of pages
import Foundation
import PDFKit
import AppKit

let a = CommandLine.arguments
func load(_ p: String) -> PDFDocument {
  guard let d = PDFDocument(url: URL(fileURLWithPath: p)) else { fputs("cannot open \(p)\n", stderr); exit(1) }
  return d
}
let squash: (String) -> String = { $0.components(separatedBy: .whitespacesAndNewlines).joined() }

switch a.count > 1 ? a[1] : "" {
case "merge":
  let out = PDFDocument()
  for p in a[3...] { let d = load(p); for i in 0..<d.pageCount { out.insert(d.page(at: i)!, at: out.pageCount) } }
  out.write(to: URL(fileURLWithPath: a[2]))
  print("merged \(out.pageCount) pages")
case "find":
  let d = load(a[2]); let start = Int(a[3])!
  let texts = (0..<d.pageCount).map { squash(d.page(at: $0)?.string ?? "") }
  for q in a[4...] {
    let s = squash(q)
    var hit = -1
    for i in max(0, start - 1)..<d.pageCount where texts[i].contains(s) { hit = i + 1; break }
    print(hit)
  }
case "pages":
  print(load(a[2]).pageCount)
case "render":
  let d = load(a[2]); let dir = a[3]; let scale = a.count > 4 ? CGFloat(Double(a[4])!) : 1.5
  try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
  for i in 0..<d.pageCount {
    let pg = d.page(at: i)!; let r = pg.bounds(for: .mediaBox)
    let w = Int(r.width * scale), h = Int(r.height * scale)
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    let ctx = NSGraphicsContext(bitmapImageRep: rep)!; NSGraphicsContext.current = ctx
    ctx.cgContext.setFillColor(NSColor.white.cgColor); ctx.cgContext.fill(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.cgContext.scaleBy(x: scale, y: scale)
    pg.draw(with: .mediaBox, to: ctx.cgContext)
    NSGraphicsContext.restoreGraphicsState()
    let png = rep.representation(using: .png, properties: [:])!
    try! png.write(to: URL(fileURLWithPath: String(format: "%@/page-%02d.png", dir, i + 1)))
  }
  print("rendered \(d.pageCount) pages")
case "sheet":
  let d = load(a[2]); let cols = Int(a[4])!; let scale = CGFloat(Double(a[5])!)
  let first = Int(a[6])!, last = min(Int(a[7])!, d.pageCount)
  let r0 = d.page(at: first - 1)!.bounds(for: .mediaBox)
  let pw = Int(r0.width * scale), ph = Int(r0.height * scale), gap = 8
  let n = last - first + 1, rows = (n + cols - 1) / cols
  let W = cols * pw + (cols + 1) * gap, H = rows * ph + (rows + 1) * gap
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8, samplesPerPixel: 4,
                             hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  let ctx = NSGraphicsContext(bitmapImageRep: rep)!; NSGraphicsContext.current = ctx
  let cg = ctx.cgContext
  cg.setFillColor(NSColor.gray.cgColor); cg.fill(CGRect(x: 0, y: 0, width: W, height: H))
  for k in 0..<n {
    let pg = d.page(at: first - 1 + k)!
    let col = k % cols, row = k / cols
    let x = gap + col * (pw + gap), y = H - (gap + (row + 1) * ph + row * gap)
    cg.saveGState()
    cg.setFillColor(NSColor.white.cgColor); cg.fill(CGRect(x: x, y: y, width: pw, height: ph))
    cg.translateBy(x: CGFloat(x), y: CGFloat(y)); cg.scaleBy(x: scale, y: scale)
    pg.draw(with: .mediaBox, to: cg)
    cg.restoreGState()
  }
  NSGraphicsContext.restoreGraphicsState()
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[3]))
  print("sheet \(n) pages")
default:
  fputs("usage: merge | find | render | pages\n", stderr); exit(2)
}

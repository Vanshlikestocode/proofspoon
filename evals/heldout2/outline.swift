// stdin JSON {family,size,width,leading,color,runs:[[text,bold]]} -> SVG of glyph outlines (no text)
import CoreText
import Foundation
let o = try! JSONSerialization.jsonObject(with: FileHandle.standardInput.readDataToEndOfFile()) as! [String: Any]
let size = CGFloat((o["size"] as! NSNumber).doubleValue), W = CGFloat((o["width"] as! NSNumber).doubleValue), lead = CGFloat((o["leading"] as! NSNumber).doubleValue)
let base = CTFontCreateWithName(o["family"] as! CFString, size, nil)
let bold = CTFontCreateCopyWithSymbolicTraits(base, size, nil, .traitBold, .traitBold) ?? base
let s = NSMutableAttributedString()
for r in o["runs"] as! [[Any]] { s.append(NSAttributedString(string: r[0] as! String, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): (r[1] as! NSNumber).boolValue ? bold : base])) }
let ts = CTTypesetterCreateWithAttributedString(s)
var i = 0, y = size, d = ""
func f(_ v: CGFloat) -> String { String(format: "%.3f", Double(v)) }
while i < s.length {
  let n = CTTypesetterSuggestLineBreak(ts, i, Double(W)); let line = CTTypesetterCreateLine(ts, CFRange(location: i, length: n))
  for run in CTLineGetGlyphRuns(line) as! [CTRun] {
    let c = CTRunGetGlyphCount(run); var g = [CGGlyph](repeating: 0, count: c), p = [CGPoint](repeating: .zero, count: c)
    CTRunGetGlyphs(run, CFRange(location: 0, length: 0), &g); CTRunGetPositions(run, CFRange(location: 0, length: 0), &p)
    let ft = (CTRunGetAttributes(run) as NSDictionary)[kCTFontAttributeName as String] as! CTFont
    for k in 0..<c { if let q = CTFontCreatePathForGlyph(ft, g[k], nil) { q.applyWithBlock { e in
      func P(_ j: Int) -> String { let a = e.pointee.points[j]; return f(a.x + p[k].x) + " " + f(y - a.y) + " " }
      switch e.pointee.type { case .moveToPoint: d += "M" + P(0); case .addLineToPoint: d += "L" + P(0); case .addQuadCurveToPoint: d += "Q" + P(0) + P(1)
      case .addCurveToPoint: d += "C" + P(0) + P(1) + P(2); default: d += "Z" } } } }
  }
  i += n; y += lead
}
print("<svg width='\(f(W))' height='\(f(y - lead + size * 0.4))' style='display:block'><path fill='\(o["color"] as! String)' d='\(d)'/></svg>")

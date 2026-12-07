// Dumps Helvetica Neue glyph outlines (1000-unit em, y down) to JSON for the "outlined text" labels.
import CoreText
import Foundation
var out:[String:[String:String]]=[:]
for (k,n) in [("400","HelveticaNeue"),("700","HelveticaNeue-Bold")] {
  let f=CTFontCreateWithName(n as CFString,1000,nil); var m:[String:String]=[:]
  for u in Array(33...126)+[0xe9,0xb0] { var c=[UniChar(u)]; var g=[CGGlyph(0)]
    CTFontGetGlyphsForCharacters(f,&c,&g,1)
    guard let p=CTFontCreatePathForGlyph(f,g[0],nil) else {continue}
    var d=""; func s(_ q:CGPoint)->String{"\(Int(q.x.rounded())) \(Int((-q.y).rounded())) "}
    p.applyWithBlock{e in let t=e.pointee.points
      switch e.pointee.type { case .moveToPoint: d+="M"+s(t[0]); case .addLineToPoint: d+="L"+s(t[0])
      case .addQuadCurveToPoint: d+="Q"+s(t[0])+s(t[1]); case .addCurveToPoint: d+="C"+s(t[0])+s(t[1])+s(t[2]); default: d+="Z" } }
    m[String(UnicodeScalar(u)!)]=d }
  out[k]=m }
print(String(data:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),encoding:.utf8)!)

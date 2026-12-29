import Foundation
struct FighterMotionSample {let t:Double;let vertical:Double;let lateral:Double;let rotation:Double}
enum FighterWristTrial {
    // One explicitly initiated upward wrist excursion with stationary endpoints.
    // This is only a constrained diagnostic estimate, not a barbell measurement.
    static func estimate(_ s:[FighterMotionSample], id:UUID, measuredAt:Double)->FighterWristResult {
        func reject(_ why:String)->FighterWristResult {
            .init(id:id,measuredAt:measuredAt,accepted:false,reason:why,meanMps:nil,peakMps:nil,travelM:nil,durationS:nil)
        }
        guard s.count >= 50, s.count <= 1000,
              s.allSatisfy({[$0.t,$0.vertical,$0.lateral,$0.rotation].allSatisfy(\.isFinite)}) else{return reject("Insufficient valid observations")}
        guard s.allSatisfy({abs($0.lateral)<3 && abs($0.rotation)<1.25 && abs($0.vertical)<25}) else{return reject("Rotating or lateral wrist motion")}
        let start=s[0].t,end=s.last!.t
        guard end-start>=1,end-start<=12 else{return reject("Invalid observation duration")}
        for i in 1..<s.count {let dt=s[i].t-s[i-1].t;if dt<=0||dt>0.08{return reject("Motion sample gap")}}
        let pre=s.prefix{ $0.t-start<=0.4 },post=s.reversed().prefix{end-$0.t<=0.4}
        guard pre.count>=12,post.count>=12,
              pre.allSatisfy({abs($0.vertical)<0.45}),post.allSatisfy({abs($0.vertical)<0.45}) else{return reject("Stationary start and end required")}
        let bias=pre.reduce(0){$0+$1.vertical}/Double(pre.count)
        var v=[0.0]
        for i in 1..<s.count {v.append(v[i-1]+(s[i].t-s[i-1].t)*((s[i-1].vertical+s[i].vertical)/2-bias))}
        guard abs(v.last!)<0.18 else{return reject("Velocity drift too large")}
        v=v.enumerated().map{idx,val in val-v.last!*(s[idx].t-start)/(end-start)}
        guard let first=v.firstIndex(where:{$0>0.10}),let last=v.lastIndex(where:{$0>0.10}),last>first,
              v.min()! > -0.15 else{return reject("No clear upward excursion or reversal")}
        let duration=s[last].t-s[first].t
        guard duration>0.15,duration<6 else{return reject("Ambiguous movement phase")}
        var travel=0.0
        for i in (first+1)...last {travel+=(s[i].t-s[i-1].t)*(v[i]+v[i-1])/2}
        let peak=v[first...last].max()!
        guard travel>=0.08,travel<2,peak<5,travel/duration<=peak else{return reject("Implausible wrist travel")}
        return .init(id:id,measuredAt:measuredAt,accepted:true,reason:"Unverified vertical wrist estimate",
                     meanMps:travel/duration,peakMps:peak,travelM:travel,durationS:duration)
    }
}

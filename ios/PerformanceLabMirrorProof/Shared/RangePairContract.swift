import Foundation

// Synthetic/physical diagnostic handshake, no exercise or stored sensor data.
// Messages are interactive WCSession only; the receiver must independently
// verify it is the selected active paired session.
struct RangePairMessage: Codable, Equatable {
    enum Kind: String, Codable {case probe, ready, offer, accepted, start, ack, stop, reject}
    enum Mode: String, Codable, CaseIterable {case standard, extended}
    let version: Int
    let kind: Kind
    let trialID: UUID
    let mode: Mode
    let nonce: UUID?
    let token: Data?
    init(_ kind: Kind, trialID: UUID, mode: Mode, nonce: UUID?=nil, token: Data?=nil) {
        version=1;self.kind=kind;self.trialID=trialID;self.mode=mode;self.nonce=nonce;self.token=token
    }
    var valid: Bool {
        guard version==1 else{return false}
        switch kind {
        case .probe:return nonce==nil && token==nil
        case .ready,.offer,.ack,.stop:return nonce != nil && token==nil
        case .accepted,.start:return nonce != nil && (token.map{!$0.isEmpty && $0.count<=32768} ?? false)
        case .reject:return token==nil
        }
    }
    func encoded()->Data? {guard valid else{return nil};return try? JSONEncoder().encode(self)}
    static func decode(_ data:Data)->Self? {
        guard !data.isEmpty,data.count<=60000,
            let obj=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
            Set(obj.keys).isSubset(of:Set(["version","kind","trialID","mode","nonce","token"])),
            let msg=try? JSONDecoder().decode(Self.self,from:data),msg.valid else{return nil}
        return msg
    }
    func response(_ kind:Kind,nonce:UUID?=nil,token:Data?=nil)->Self {Self(kind,trialID:trialID,mode:mode,nonce:nonce ?? self.nonce,token:token)}
}
struct PhoneRangeConsent {
    private(set) var phase = "idle"
    private(set) var trialID:UUID?
    private(set) var mode:RangePairMessage.Mode = .standard
    private(set) var nonce:UUID?
    private var deadline:Double?
    mutating func arm(mode:RangePairMessage.Mode,now:Double,id:UUID=UUID())->Bool{
        guard phase=="idle",now.isFinite,now>=0 else{return false}
        self.mode=mode;trialID=id;nonce=nil;deadline=now+60000;phase="armed";return true
    }
    func live(_ now:Double)->Bool {deadline.map{now.isFinite && now>=0 && now<$0} ?? false}
    mutating func probe(now:Double)->RangePairMessage?{
        guard phase=="armed",live(now),let id=trialID else{return nil}
        phase="probing";return .init(.probe,trialID:id,mode:mode)
    }
    func matches(_ m:RangePairMessage)->Bool{m.valid && m.trialID==trialID && m.mode==mode && m.nonce==nonce}
    mutating func ready(_ m:RangePairMessage,now:Double)->RangePairMessage?{
        guard phase=="probing",live(now),m.valid,m.kind == .ready,m.trialID==trialID,m.mode==mode,let n=m.nonce else{return nil}
        nonce=n;phase="offering";return m.response(.offer)
    }
    mutating func accept(_ m:RangePairMessage,now:Double)->Bool{
        guard phase=="offering",live(now),matches(m),m.kind == .accepted else{return false}
        phase="starting";return true
    }
    mutating func acknowledge(_ m:RangePairMessage,now:Double)->Bool{
        guard phase=="starting",live(now),matches(m),m.kind == .ack else{return false}
        deadline=now+120000;phase="running";return true
    }
    func stopMessage()->RangePairMessage?{
        guard let trialID,let nonce else{return nil}
        return .init(.stop,trialID:trialID,mode:mode,nonce:nonce)
    }
    mutating func reset(){self=Self()}
}
struct WatchRangeConsent {
    private(set) var phase="idle"
    private(set) var mode:RangePairMessage.Mode = .standard
    private(set) var trialID:UUID?
    private(set) var nonce:UUID?
    private var deadline:Double?
    mutating func arm(mode:RangePairMessage.Mode,now:Double,nonce:UUID=UUID())->Bool{
        guard phase=="idle",now.isFinite,now>=0 else{return false}
        self.mode=mode;self.nonce=nonce;deadline=now+60000;phase="armed";return true
    }
    func live(_ now:Double)->Bool{deadline.map{now.isFinite && now>=0 && now<$0} ?? false}
    func matches(_ m:RangePairMessage)->Bool{m.valid && m.trialID==trialID && m.mode==mode && m.nonce==nonce}
    mutating func probe(_ m:RangePairMessage,now:Double)->RangePairMessage?{
        guard phase=="armed",live(now),m.valid,m.kind == .probe,m.mode==mode,let nonce else{return nil}
        trialID=m.trialID;phase="offered"
        return m.response(.ready,nonce:nonce)
    }
    mutating func offer(_ m:RangePairMessage,now:Double)->Bool{
        guard phase=="offered",live(now),matches(m),m.kind == .offer else{return false}
        phase="waiting-start";return true
    }
    mutating func start(_ m:RangePairMessage,now:Double)->Bool{
        guard phase=="waiting-start",live(now),matches(m),m.kind == .start else{return false}
        deadline=now+120000;phase="running";return true
    }
    func stopMessage()->RangePairMessage?{
        guard let trialID,let nonce else{return nil}
        return .init(.stop,trialID:trialID,mode:mode,nonce:nonce)
    }
    mutating func reset(){self=Self()}
}

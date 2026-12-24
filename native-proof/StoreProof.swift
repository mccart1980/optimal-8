import Foundation

@main struct StoreProof {
    static func main() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }
        let file = root.appendingPathComponent("records.json")
        let initial = ["o8s-settings":"{\"colours\":\"fighter\"}", "o8s-log":"{\"synthetic\":{\"sets\":[]}}", "o8s-notes":"{\"memo\":\"test\"}", "o8s-photos":"{}"]
        let store = FighterRecordStore(url:file)
        guard try store.readAll().isEmpty else { fatalError("fresh store is not empty") }
        try store.write(values:initial,remove:[])
        guard try FighterRecordStore(url:file).readAll() == initial else { fatalError("reopened data differs") }
        let interrupted = FighterRecordStore(url:file, writer:{ _,_ in throw CocoaError(.fileWriteOutOfSpace) })
        do { try interrupted.write(values:["o8s-log":"{}", "o8s-notes":"{}"],remove:["o8s-photos"]); fatalError("expected failure") }
        catch let error as CocoaError where error.code == .fileWriteOutOfSpace {}
        guard try store.readAll() == initial else { fatalError("original data changed") }
        try store.write(values:["o8s-notes":"{}"],remove:[])
        guard try store.readAll()["o8s-log"] == initial["o8s-log"] else { fatalError("unrelated logs changed") }
        try Data("invalid".utf8).write(to:file)
        do { _ = try store.readAll(); fatalError("corruption accepted") } catch {}
        print("PASS: fresh, atomic restore, cold reopen, forced write failure, later write, corrupt file")
    }
}

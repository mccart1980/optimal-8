import Foundation

// One versioned, app-container record snapshot. There is no network, iCloud
// or account integration here. A write either replaces the entire file or
// throws; corrupted files must not be treated as an empty new profile.
final class FighterRecordStore {
    struct Snapshot: Codable {
        var version = 1
        var values: [String: String]
    }
    enum Failure: Error { case unsupportedVersion, invalidKey }
    private let url: URL
    private let writer: (Data, URL) throws -> Void

    init(url: URL, writer: @escaping (Data, URL) throws -> Void = FighterRecordStore.atomicWrite) {
        self.url = url
        self.writer = writer
    }
    static func atomicWrite(_ data: Data, _ url: URL) throws {
        #if os(iOS)
        try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        #else
        try data.write(to: url, options: .atomic)
        #endif
    }
    func readAll() throws -> [String: String] {
        let bytes: Data
        do { bytes = try Data(contentsOf: url) }
        catch let error as CocoaError where error.code == .fileReadNoSuchFile {
            return [:]
        }
        let snapshot = try JSONDecoder().decode(Snapshot.self, from: bytes)
        guard snapshot.version == 1 else { throw Failure.unsupportedVersion }
        return snapshot.values
    }
    func write(values: [String: String], remove: [String]) throws {
        // Restrict the bridge to recognised application record keys, not paths.
        let valid: (String) -> Bool = { $0.range(of: "^o[5-8]s?-[a-zA-Z0-9-]+$", options: .regularExpression) != nil }
        guard values.keys.allSatisfy(valid), remove.allSatisfy(valid) else { throw Failure.invalidKey }
        var next = try readAll()
        for (key, value) in values { next[key] = value }
        for key in remove { next.removeValue(forKey: key) }
        let bytes = try JSONEncoder().encode(Snapshot(values: next))
        try writer(bytes, url)
    }
}

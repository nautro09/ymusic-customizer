import Foundation

// Preview adapters based on F_ckCensor (S4YN3X) and Mornye (BartolomeoRusso9). See Notices.txt.
typealias Object = [String: Any]
private func string(_ v: Any?) -> String {
    (v as? String) ?? (v as? NSNumber)?.stringValue ?? ""
}
private final class RedirectPolicy: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
enum Remote {
    static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 15
        c.timeoutIntervalForResource = 35
        c.httpShouldSetCookies = false
        return URLSession(configuration: c, delegate: RedirectPolicy(), delegateQueue: nil)
    }()
    static func fetch(_ url: URL, max: Int = 2_500_000) async throws -> Data {
        guard url.scheme == "https", url.user == nil, url.port == nil,
              ["raw.githubusercontent.com","lrclib.net","lrc.red","unison.boidu.dev","lyrics-api.binimum.org","binimum.org"].contains(url.host ?? "")
        else { throw URLError(.badURL) }
        var request = URLRequest(url: url)
        request.setValue("YMusicCustomizer-iPhonePreview/0.1", forHTTPHeaderField: "User-Agent")
        let (file,response) = try await session.download(for: request)
        defer { try? FileManager.default.removeItem(at: file) }
        guard (response as? HTTPURLResponse)?.statusCode == 200,
              let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize,
              size > 0, size <= max else { throw URLError(.badServerResponse) }
        return try Data(contentsOf: file)
    }
}

struct Recording: Identifiable {
    let id: String
    let title: String
    let artist: String
    let album: String
    let audio: URL
    let lyrics: URL?
}
enum Library {
    static let address = URL(string:"https://raw.githubusercontent.com/fcensor-data/FkCensorData/refs/heads/main/list_v2.json")!
    static let cache = FileManager.default.urls(for:.cachesDirectory,in:.userDomainMask)[0].appendingPathComponent("ymc-v2.json")
    static func load(refresh: Bool) async throws -> [Recording] {
        let data: Data
        let saved = refresh ? nil : try? Data(contentsOf:cache)
        if let saved { data = saved }
        else { data = try await Remote.fetch(address,max:8_000_000) }
        let result = try parse(data)
        try Task.checkCancellation()
        if saved == nil { try data.write(to:cache,options:.atomic) }
        return result
    }
    static func parse(_ data: Data) throws -> [Recording] {
        let db = try JSONSerialization.jsonObject(with:data) as? Object
        let sources = db?["sources"] as? [Object] ?? []
        var meta = [String:Object](), albums = [String:Object](), urls = [String:URL]()
        func secure(_ address: String, _ folder: String) -> URL? {
            let path = address.hasPrefix("https://") ? address : "https://"+address
            let regex = "^https://raw[.]githubusercontent[.]com/fcensor-data/FkCensorData(_[0-9]+)?/(refs/heads/)?main/"+folder+"/[a-zA-Z0-9_.-]+([?]v=[a-zA-Z0-9_-]+)?$"
            guard !path.contains(".."),path.range(of:regex,options:.regularExpression) != nil else { return nil }
            return URL(string:path)
        }
        for source in sources {
            meta.merge(source["tracks"] as? [String:Object] ?? [:]) { first,_ in first }
            for (_,album) in source["albums"] as? [String:Object] ?? [:] {
                for volume in album["volumes"] as? [[Any]] ?? [] {
                    for entry in volume {
                        let id = string((entry as? Object)?["id"] ?? entry)
                        albums[id] = album
                    }
                }
            }
        }
        for source in sources.reversed() {
            for store in source["tracksStorages"] as? [Object] ?? [] {
                let template = string(store["urlTemplate"])
                func append(_ id: String, _ raw: String, _ version: String) {
                    guard urls[id] == nil, !id.isEmpty, id.allSatisfy({$0.isNumber}) else {return}
                    var link = raw.contains("://") ? raw : template.replacingOccurrences(of:"%%",with:raw)
                    if !version.isEmpty { link += "?v="+version }
                    urls[id] = secure(link,"tracks")
                }
                for (id,value) in store["tracks"] as? Object ?? [:] {
                    let info = value as? Object
                    append(id,string(info?["url"] ?? value),string(info?["v"]))
                }
                for value in store["trackIds"] as? [Any] ?? [] {
                    let info = value as? Object
                    let id = string(info?["id"] ?? value)
                    append(id,id,string(info?["v"]))
                }
            }
        }
        guard !urls.isEmpty else { throw URLError(.cannotParseResponse) }
        return urls.map { id, url in
            let t = meta[id] ?? [:], album = albums[id] ?? [:]
            var artists=t["artists"] as? [Object] ?? []
            if artists.isEmpty {artists=(t["__fckCensor"] as? Object)?["trackArtists"] as? [Object] ?? []}
            if artists.isEmpty {artists=album["artists"] as? [Object] ?? []}
            let drip=id=="43528294" && string(t["title"]).isEmpty
            let words = string((t["__fckCensor"] as? Object)?["lyrics"])
            return Recording(id:id,title:drip ? "ДРИПСЭТ" : string(t["title"]),artist:drip ? "GONE.Fludd" : artists.map{string($0["name"])}.joined(separator:", "),
                             album:string(album["title"]),audio:url,lyrics:words.isEmpty ? nil : secure(words,"lyrics"))
        }.sorted { $0.id < $1.id }
    }
}

struct Words: Identifiable {
    let id = UUID()
    let title, text, provider: String
    let duration: Double
    var format: String {
        if text.contains("<tt") && text.contains("begin=") { return "ttml" }
        return text.range(of:#"(?m)^\s*\[\d+:\d+"#,options:.regularExpression) != nil ? "lrc" : "plain"
    }
    var score: Int {
        if text.isEmpty {return 0}
        if format == "plain" {return 1}
        return text.range(of:#"<(?:\w+:)?span[^>]*begin=|<\d+:\d+"#, options:.regularExpression) == nil ? 2 : 3
    }
}
enum Mornye {
    static func search(title: String,artist: String,seconds: Int) async -> Words? {
        await withTaskGroup(of:Words?.self) { group in
            let providers = seconds > 0 ? ["LRCLIB","Unison","BiniLyrics"] : ["LRCLIB"]
            for name in providers {
                group.addTask { try? await lookup(name,title,artist,seconds) }
            }
            var best: Words?
            for await item in group {
                if let item, item.score > (best?.score ?? 0) { best = item }
                if best?.score == 3 { group.cancelAll();break }
            }
            return best
        }
    }
    static func lookup(_ name:String,_ title:String,_ artist:String,_ seconds:Int) async throws -> Words? {
        func lead(_ artist:String)->String{
            artist.lowercased().replacingOccurrences(of:#"(, | & | feat\.? | ft\.? ).*$"#,with:"",options:.regularExpression).trimmingCharacters(in:.whitespaces)
        }
        let lr = name == "LRCLIB", unison = name == "Unison"
        var parts = URLComponents(string:lr ? "https://lrclib.net/api/search" : unison ? "https://unison.boidu.dev/lyrics" : "https://lrc.red/api/v1")!
        parts.queryItems = [URLQueryItem(name:lr ? "track_name" : unison ? "song" : "track",value:title),
                            URLQueryItem(name:lr ? "artist_name" : "artist",value:lr ? lead(artist) : artist)]
        if !lr { parts.queryItems?.append(URLQueryItem(name:"duration",value:String(seconds))) }
        guard let url = parts.url else {return nil}
        let data = try await Remote.fetch(url)
        let raw = try JSONSerialization.jsonObject(with:data)
        func matches(_ row:Object) -> Bool {
            let d = (row["duration"] as? NSNumber)?.doubleValue ?? 0
            return seconds == 0 || (d > 0 && abs(d-Double(seconds)) <= 4)
        }
        func words(_ text:String,_ row:Object) -> Words {
            Words(title:title,text:text,provider:name,duration:(row["duration"] as? NSNumber)?.doubleValue ?? Double(seconds))
        }
        if lr {
            let rows = raw as? [Object] ?? []
            return rows.filter { matches($0) && (string($0["artistName"]).lowercased() == artist.lowercased() || (seconds>0 && lead(string($0["artistName"]))==lead(artist))) &&
                string($0["trackName"]).lowercased() == title.lowercased() }
                .map { row in
                    let s = string(row["syncedLyrics"])
                    return words(s.isEmpty ? string(row["plainLyrics"]) : s,row)
                }.max { $0.score < $1.score }
        }
        let payload = raw as? Object
        if unison {
            guard let entry = payload?["data"] as? Object, matches(entry) else {return nil}
            return words(string(entry["lyrics"]),entry)
        }
        let rows = (payload?["results"] as? [Object] ?? []).filter(matches)
        guard let entry = rows.first(where:{string($0["timing_type"]) == "word"}) ?? rows.first,
              let file = URL(string:string(entry["lyricsUrl"])), ["lrc.red","binimum.org"].contains(file.host ?? "") else {return nil}
        return words(String(decoding:try await Remote.fetch(file),as:UTF8.self),entry)
    }
}

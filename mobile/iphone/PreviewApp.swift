import Combine
import SwiftUI

@main
struct PreviewApp: App {
    var body: some Scene {
        WindowGroup {
            BrowserScreen().preferredColorScheme(.dark).tint(.yellow)
        }
    }
}

private let releaseNotes="Поиск и страницы исполнителей F_ckCensor теперь работают в самой Музыке. Треки играют в общей очереди. Записи с локальными ID можно добавлять в свои плейлисты на этом устройстве.\n\nНа главной две компоновки и отдельный ряд кнопок. Свайп по полосе перематывает, по обложке или мини-плееру переключает трек. Подложка мини-плеера отключается в настройках."
struct Preferences: View {
    @State private var showNotes=false
    let query: String
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
                List {
                    Section {
                        NavigationLink { Editor().navigationTitle("Customizer") } label: {
                            Label("Оформление",systemImage:"slider.horizontal.3")
                        }
                    } footer: {
                        Text("Настройки применяются к веб-плееру, когда вы закрываете эту панель.")
                    }
                    Section("Плагины") {
                        MornyeToggle()
                        NavigationLink { Tracks(query:query) } label: { Label("F_ckCensor",systemImage:"waveform") }
                        NavigationLink { LyricsLookup() } label: { Label("Mornye",systemImage:"text.quote") }
                    }
                    Section {
                        UpdateStatus()
                        Button("Что нового"){showNotes=true}
                            .alert("Что нового · 0.3.7",isPresented:$showNotes){Button("Понятно"){}}
                                message:{Text(releaseNotes)}
                        NavigationLink("Лицензии") {
                            ScrollView {
                                if let file = Bundle.main.url(forResource:"Notices",withExtension:"txt"),
                                   let text = try? String(contentsOf:file,encoding:.utf8) {
                                    Text(text).font(.footnote).padding()
                                }
                            }.navigationTitle("Лицензии")
                        }
                    }
                }.navigationTitle("Customizer")
                .toolbar { Button("Готово") { dismiss() } }
        }.preferredColorScheme(.dark).tint(.yellow)
    }
}

#if os(iOS)
struct Editor: UIViewRepresentable {
    func makeUIView(context:Context) -> CustomizerView { CustomizerView(mode:.settings) }
    func updateUIView(_ uiView:CustomizerView,context:Context) {}
}
struct WordsView: UIViewRepresentable {
    let words: Words
    let time: Double
    let playing: Bool
    let seek: (Double)->Void
    @MainActor final class Coordinator: CustomizerHost {
        var jump: (Double)->Void
        init(_ jump:@escaping (Double)->Void){ self.jump = jump }
        func seek(trackID: String, seconds: Double) { jump(seconds) }
        func applyCustomizer(_ resolved: [String : Any]) {}
    }
    func makeCoordinator() -> Coordinator { Coordinator(seek) }
    func makeUIView(context:Context) -> CustomizerView {
        let v = CustomizerView(mode:.lyrics,host:context.coordinator)
        v.setTrack(["id":words.id.uuidString,"title":words.title,"format":words.format,"lyrics":words.text,"source":words.provider])
        return v
    }
    func updateUIView(_ uiView:CustomizerView,context:Context) {
        context.coordinator.jump = seek
        uiView.position(id:words.id.uuidString,seconds:time,playing:playing)
    }
}
#endif

struct Tracks: View {
    @State private var songs:[Recording] = []
    @State var query: String
    init(query:String) { _query = State(initialValue:query) }
    @State private var status = ""
    @State private var busy = false
    @AppStorage("webOriginals") private var webOriginals = false
    @AppStorage("preferOriginal") private var prefer = true
    @AppStorage("excludedTracks") private var excluded = ""
    private var results:[Recording] {
        let key = query.trimmingCharacters(in:.whitespacesAndNewlines)
        if let one = songs.first(where:{$0.id == key}) {return [one]}
        guard key.count >= 2 else {return []}
        return Array(songs.lazy.filter { ($0.title+" "+$0.artist+" "+$0.album).localizedStandardContains(key) }.prefix(40))
    }
    private func load(_ refresh:Bool) async {
        busy = true; defer {busy=false}
        do { songs = try await Library.load(refresh:refresh);status = "Записей в базе • "+String(songs.count) }
        catch {status="Не удалось загрузить базу. Проверьте подключение."}
    }
    var body: some View {
        List {
            Section {
                Toggle("F_ckCensor в плейлистах",isOn:$webOriginals)
                Toggle("Предпочитать оригинал",isOn:$prefer)
                Button("Обновить базу замен"){Task {await load(true)}}.disabled(busy)
                if busy { ProgressView() } else {Text(status).foregroundStyle(.secondary)}
                if !excluded.isEmpty {Button("Сбросить исключения"){excluded=""}}
            } footer: { Text("База загружается с GitHub. Для некоторых записей доступен только числовой ID. Треки со звёздочкой воспроизводятся в обычной очереди Музыки.") }
            Section {
                TextField("Исполнитель, трек или ID",text:$query)
                if query.count>=2 && results.isEmpty && !busy {Text("Нет совпадений")}
                ForEach(results) { song in
                    let skip = excluded.split(separator:",").contains(Substring(song.id))
                    VStack(alignment:.leading,spacing:9) {
                        Text(song.title.isEmpty ? song.id : song.title).font(.headline)
                        Text([song.artist,song.album,song.id].filter{!$0.isEmpty}.joined(separator:" · ")).font(.caption).foregroundStyle(.secondary)
                        Button(skip ? "Вернуть автоматический выбор" : "Исключить из замен"){
                            var ids=Set(excluded.split(separator:",").map(String.init))
                            if skip {ids.remove(song.id)} else {ids.insert(song.id)}
                            excluded=ids.sorted().joined(separator:",")
                        }.font(.footnote).buttonStyle(.borderless)
                    }
                }
            }
        }.navigationTitle("F_ckCensor").task{if songs.isEmpty { await load(false) }}
    }
}

struct LyricsLookup: View {
    @State private var title=""
    @State private var artist=""
    @State private var length=""
    @State private var status=""
    @State private var result:Words?
    @State private var busy=false
    var body: some View {
        Form {
            Section {
                TextField("Название трека",text:$title)
                TextField("Исполнитель",text:$artist)
                TextField("Длительность, с",text:$length)
            } footer: {
                Text("Название и исполнитель отправляются в LRCLIB. Укажите длительность в секундах, чтобы задействовать также BiniLyrics и Unison. Текст воспроизводится без звука.")
            }.disabled(busy)
            Button("Найти текст"){
                let duration = Int(length) ?? 0
                guard length.isEmpty || (1...86400).contains(duration) else {status="Проверьте длительность";return}
                busy=true;status="";result=nil
                Task {
                    result = await Mornye.search(title:title.trimmingCharacters(in:.whitespacesAndNewlines),artist:artist.trimmingCharacters(in:.whitespacesAndNewlines),seconds:duration)
                    if result == nil {status="Не найдено подходящей разметки или источник недоступен"}
                    busy=false
                }
            }.disabled(busy || title.isEmpty || artist.isEmpty)
            if busy { ProgressView() }
            if !status.isEmpty { Text(status) }
            if let words = result {
                NavigationLink("Открыть текст · "+words.provider) { Playback(initial:words) }
            }
        }.navigationTitle("Mornye")
    }
}

struct Playback: View {
    let initial:Words
    @State private var time=0.0
    @State private var playing=false
    @State private var stamp=Date()
    @Environment(\.scenePhase) private var phase
    private var duration:Double {initial.duration>0 ? initial.duration : 300}
    private let tick=Timer.publish(every:0.2,on:.main,in:.common).autoconnect()
    private func jump(_ seconds:Double){time=min(duration,max(0,seconds));stamp=Date()}
    var body: some View {
        VStack(spacing:18) {
            #if os(iOS)
            WordsView(words:initial,time:time,playing:playing,seek:jump).id(initial.id)
            #endif
            Slider(value:Binding(get:{time},set:jump),in:0...duration)
            Button(playing ? "Пауза" : "Запустить"){
                if time>=duration {jump(0)}
                stamp=Date()
                playing.toggle()
            }.buttonStyle(.borderedProminent).foregroundColor(.black)
        }.padding().navigationTitle(initial.title)
        .onReceive(tick){now in
            guard playing else {return}
            time=min(duration,time+max(0,now.timeIntervalSince(stamp)));stamp=now
            if time>=duration {playing=false;jump(0)}
        }
        .onChange(of:phase){if $0 != .active {playing=false}}
        .onDisappear{playing=false}
    }
}

import WebKit

struct MornyeToggle: View {
    @AppStorage("webMornye") var enabled=false
    var body: some View { Toggle("Mornye в плеере",isOn:$enabled) }
}

struct UpdateStatus: View {
    @AppStorage("webUpdates") var automatic=true
    @AppStorage("webUpdateStatus") var status="Проверка обновлений"
    static func check() async {
        let defaults=UserDefaults.standard
        do {
            let url=URL(string:"https://api.github.com/repos/nautro09/ymusic-customizer/releases?per_page=50")!
            let (bytes,response)=try await Remote.session.data(from:url)
            guard (response as? HTTPURLResponse)?.statusCode==200,
                  let list=try JSONSerialization.jsonObject(with:bytes) as? [Object] else {throw URLError(.badServerResponse)}
            let versions=list.compactMap { item -> Int? in
                guard item["draft"] as? Bool == false, let tag=item["tag_name"] as? String,
                      tag.hasPrefix("ios-preview-") else {return nil}
                return Int(tag.dropFirst("ios-preview-".count))
            }
            let current=Int(Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "") ?? 3
            defaults.set((versions.max() ?? 0)>current ? "Доступно обновление" : "Новых сборок нет",forKey:"webUpdateStatus")
        } catch {defaults.set("GitHub недоступен",forKey:"webUpdateStatus")}
    }
    var body: some View {
        Toggle("Проверять GitHub при запуске",isOn:$automatic)
        Button("Проверить обновления") {Task {await Self.check()}}
        Link(status+" · Релизы",destination:URL(string:"https://github.com/nautro09/ymusic-customizer/releases")!)
        Text("Для установки на iPhone нужна подпись в Xcode.").font(.footnote)
    }
}

@MainActor final class MusicBrowser:NSObject,ObservableObject,WKNavigationDelegate {
    let view: WKWebView
    let start=URL(string:"https://music.yandex.ru/")!
    private let guardJS = #"window===top&&/^https:\/\/music\.yandex\.(ru|by|kz|uz|com)$/.test(location.origin)&&window.__ymcMobile?."#
    private var generation=0
    @Published var note=""
    @Published var busy=false
    @Published var isMusic=false
    @Published var command:String?
    private var followTask:Task<Void,Never>?
    private var catalogTask:Task<Void,Never>?
    override init(){
        let config=WKWebViewConfiguration()
        if let file=Bundle.main.url(forResource:"Music",withExtension:"js"),
           let source=try? String(contentsOf:file,encoding:.utf8),let end=source.range(of:"/*BODY*/"){
            config.userContentController.addUserScript(WKUserScript(source:String(source[..<end.lowerBound])+"})();",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        config.allowsInlineMediaPlayback=true
        config.mediaTypesRequiringUserActionForPlayback=[]
        config.defaultWebpagePreferences.preferredContentMode = .desktop
        view=WKWebView(frame:.zero,configuration:config)
        super.init()
        view.isOpaque=false
        view.backgroundColor = .black
        view.scrollView.backgroundColor = .black
        view.navigationDelegate=self
        view.allowsBackForwardNavigationGestures=true
        view.load(URLRequest(url:start))
    }
    func allowed(_ url: URL?,login:Bool=false)->Bool{
        guard let url, url.scheme=="https", url.user==nil, url.password==nil, (url.port ?? 443)==443,let host=url.host else {return false}
        let domain = #"\.yandex\.(ru|by|kz|uz|com)$"#
        return host.range(of:"^music"+domain,options:.regularExpression) != nil ||
            login && (host=="sso.ya.ru" || host.range(of:#"^((sso\.)?passport|id|oauth|pass)"#+domain,options:.regularExpression) != nil)
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        if let url=action.request.url,url.scheme=="ymc-mobile" {
            decisionHandler(.cancel)
            guard action.navigationType == .linkActivated,action.sourceFrame.isMainFrame,
                  action.targetFrame?.isMainFrame == true,allowed(view.url),allowed(action.sourceFrame.request.url) else {return}
            guard ["ymc-mobile://settings","ymc-mobile://lyrics"].contains(url.absoluteString) else {return}
            command=url.host
            return
        }
        if action.targetFrame?.isMainFrame == false {decisionHandler(.allow);return}
        guard allowed(action.request.url,login:true) else {decisionHandler(.cancel);return}
        if action.targetFrame == nil {decisionHandler(.cancel);view.load(action.request);return}
        decisionHandler(.allow)
    }
    func webView(_ webView:WKWebView,didStartProvisionalNavigation navigation:WKNavigation!){
        generation+=1;isMusic=false;busy=false;note="";catalogTask?.cancel();followTask?.cancel()
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        guard allowed(view.url),let path=Bundle.main.url(forResource:"Music",withExtension:"js"),
              let script=try? String(contentsOf:path,encoding:.utf8) else {return}
        let version=generation
        view.evaluateJavaScript(script){ [weak self] _,err in
            guard let self,version==self.generation else {return}
            if err != nil { self.note="Не удалось загрузить оформление";return }
            self.isMusic=true;self.apply()
        }
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){
        if (error as NSError).code != NSURLErrorCancelled { note="Страница недоступна. Повторите загрузку." }
    }
    func call(_ name:String,_ args:[Any]=[],_ done:@escaping(Any?)->Void={_ in}){
        guard isMusic,allowed(view.url),let data=try? JSONSerialization.data(withJSONObject:args) else {done(nil);return}
        let version=generation
        view.evaluateJavaScript(guardJS+name+"(..."+String(decoding:data,as:UTF8.self)+")"){[weak self] value,_ in
            done(version==self?.generation ? value : nil)
        }
    }
    func apply(){
        call("settings",[UserDefaults.standard.dictionary(forKey:"ymc.local.settings.v1") ?? [:]])
        if !UserDefaults.standard.bool(forKey:"webMornye"){call("closeWords")}
        catalogTask?.cancel()
        let defaults=UserDefaults.standard
        guard defaults.bool(forKey:"webOriginals"), (defaults.object(forKey:"preferOriginal") as? Bool ?? true) else {
            call("setOriginals",[[String]()]);return
        }
        let excluded=Set((defaults.string(forKey:"excludedTracks") ?? "").split(separator:",").map(String.init))
        catalogTask=Task { [weak self] in
            let songs=try? await Library.load(refresh:false)
            guard !Task.isCancelled,let self else{return}
            if songs==nil {self.note="F_ckCensor · обновите базу замен в плагинах"}
            let available=(songs ?? []).filter{!excluded.contains($0.id)}
            let raw=try? String(contentsOf:Library.cache,encoding:.utf8)
            let entries:[[Any]]=available.map{[$0.id,$0.audio.absoluteString,0,$0.title,$0.artist,$0.album]}
            self.call("setOriginals",[entries,raw ?? ""])
        }
    }
    func back(){
        call("closeWords"){[weak self] value in
            if value as? Bool != true,let self,self.view.canGoBack {self.view.goBack()}
        }
    }
    private func follow(){
        followTask?.cancel()
        followTask=Task { [weak self] in
            try? await Task.sleep(nanoseconds:550_000_000)
            guard !Task.isCancelled,let self,self.isMusic,!self.busy else{return}
            self.call("followingWords"){[weak self] value in
                if value as? String=="next" {self?.lookup()}
                else if value as? Bool==true {self?.follow()}
            }
        }
    }
    func lookup(){
        let version=generation
        call("metadata"){[weak self] value in
            guard let self,version==self.generation else{return}
            guard let data=value as? Object,let title=data["title"] as? String,let artist=data["artist"] as? String,let id=data["id"] as? String,
                !title.isEmpty,!artist.isEmpty,title.count<=250,artist.count<=250,id.count<=1500 else {self.note="Сначала включите трек";return}
            self.busy=true
            self.call("loadingWords",[id])
            Task {
                let result=await Mornye.search(title:title,artist:artist,seconds:data["duration"] as? Int ?? 0)
                guard version==self.generation else{return}
                self.busy=false
                guard UserDefaults.standard.bool(forKey:"webMornye") else{return}
                let words=["lyrics":result?.text ?? "","source":result?.provider ?? "","format":result?.format ?? "plain"]
                self.call("finishWords",[id,words]){[weak self] _ in self?.follow()}
            }
        }
    }
}

struct BrowserView:UIViewRepresentable {
    let browser:MusicBrowser
    func makeUIView(context:Context)->WKWebView {browser.view}
    func updateUIView(_ uiView:WKWebView,context:Context){}
}
struct BrowserScreen:View {
    @StateObject private var browser=MusicBrowser()
    @State private var settings=false
    @State private var query=""
    @AppStorage("releaseSeen") private var releaseSeen=0
    @State private var showNotes=false
    @State private var consent=false
    @AppStorage("webMornye") private var enabled=false
    @AppStorage("webUpdates") private var automatic=true
    var body:some View {
        VStack(spacing:0){
            BrowserView(browser:browser)
            if !browser.note.isEmpty {Button(browser.note+"  ×"){browser.note=""}.font(.footnote).padding(6)}

        }.sheet(isPresented:$settings,onDismiss:{browser.apply()}){Preferences(query:query)}
        .onAppear{if releaseSeen<10 {showNotes=true}}
        .alert("Что нового · 0.3.7",isPresented:$showNotes){
            Button("Понятно"){releaseSeen=10}
        } message:{Text(releaseNotes)}
        .onChange(of:browser.command){command in
            guard let command else{return}
            browser.command=nil
            if command=="settings"{
                browser.call("metadata"){value in
                    let data=value as? Object,id=data?["trackId"] as? String ?? ""
                    query=String((id.isEmpty ? data?["title"] as? String ?? "" : id).prefix(250))
                    settings=true
                }
            }else if command=="lyrics" && !browser.busy{
                browser.note=""
                if enabled {browser.lookup()} else {consent=true}
            }
        }
        .alert("Включить Mornye?",isPresented:$consent){
            Button("Включить"){enabled=true;browser.lookup()}
            Button("Отмена",role:.cancel){}
        } message:{Text("Для поиска текста название, исполнитель и длительность отправляются в сервисы текстов LRCLIB, Unison и BiniLyrics.")}
        .task{if automatic {await UpdateStatus.check()}}
    }
}

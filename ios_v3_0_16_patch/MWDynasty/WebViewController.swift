import UIKit
import WebKit
import CoreLocation
import Speech
import AVFoundation
import UserNotifications
import StoreKit
import ARKit
import simd

final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, CLLocationManagerDelegate, ARSessionDelegate {
    private var webView: WKWebView!
    private let launchIcon = UIImageView()
    private let locationManager = CLLocationManager()
    private var permissionType: String?
    private var transactionUpdatesTask: Task<Void, Never>?
    private let motion3DSession = ARSession()
    private var motion3DActive = false
    private var motion3DPreview: ARSCNView?
    private var pushTokenObserver: NSObjectProtocol?
    private var appActiveObserver: NSObjectProtocol?
    private var appInactiveObserver: NSObjectProtocol?
    private var lastResignDate: Date?

    private let voiceEngine = AVAudioEngine()
    private var voiceRequest: SFSpeechAudioBufferRecognitionRequest?
    private var voiceTask: SFSpeechRecognitionTask?
    private var voiceID: String?
    private var voiceText = ""
    private var voiceTap = false
    private var voiceSessionActive = false

    private func finishSmartLogVoice(error: String? = nil, deliver: Bool = true) {
        guard let id = voiceID else { return }
        voiceID = nil
        voiceEngine.stop()
        if voiceTap { voiceEngine.inputNode.removeTap(onBus: 0); voiceTap = false }
        voiceRequest?.endAudio()
        voiceTask?.cancel()
        voiceTask = nil
        voiceRequest = nil
        if voiceSessionActive {
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            voiceSessionActive = false
        }
        let text = voiceText
        voiceText = ""
        guard deliver, webView.url?.path == "/athlete/companion" else { return }
        let payload = ["id": id, "text": text, "error": error ?? (text.isEmpty ? "No speech captured. Try again or type your workout." : "")]
        webView.callAsyncJavaScript("window.mwSmartLogTranscript?.(payload)", arguments: ["payload": payload], in: nil, in: .page) { _ in }
    }

    private func smartLogVoice(_ body: [String: Any]) {
        guard let id = body["id"] as? String, UUID(uuidString: id) != nil else { return }
        if body["action"] as? String != "start" {
            if id == voiceID { finishSmartLogVoice(deliver: body["action"] as? String == "finish") }
            return
        }
        finishSmartLogVoice(deliver: false)
        voiceID = id
        AVAudioSession.sharedInstance().requestRecordPermission { [weak self] mic in
            SFSpeechRecognizer.requestAuthorization { permission in
                DispatchQueue.main.async {
                    guard let self, self.voiceID == id else { return }
                    guard mic, permission == .authorized, let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
                          recognizer.isAvailable, recognizer.supportsOnDeviceRecognition else {
                        self.finishSmartLogVoice(error: "On-device dictation is unavailable. Type your workout or use keyboard dictation.")
                        return
                    }
                    do {
                        let session = AVAudioSession.sharedInstance()
                        try session.setCategory(.record, mode: .measurement)
                        try session.setActive(true)
                        self.voiceSessionActive = true
                        let request = SFSpeechAudioBufferRecognitionRequest()
                        request.requiresOnDeviceRecognition = true
                        request.shouldReportPartialResults = true
                        self.voiceRequest = request
                        let input = self.voiceEngine.inputNode
                        let format = input.outputFormat(forBus: 0)
                        guard format.sampleRate > 0, format.channelCount > 0 else {
                            self.finishSmartLogVoice(error: "Microphone unavailable.")
                            return
                        }
                        input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in request.append(buffer) }
                        self.voiceTap = true
                        self.voiceTask = recognizer.recognitionTask(with: request) { [weak self] result, error in
                            DispatchQueue.main.async {
                                guard let self, self.voiceID == id else { return }
                                if let result { self.voiceText = String(result.bestTranscription.formattedString.prefix(2000)) }
                                if result?.isFinal == true || error != nil { self.finishSmartLogVoice() }
                            }
                        }
                        self.voiceEngine.prepare()
                        try self.voiceEngine.start()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 55) { [weak self] in
                            if self?.voiceID == id { self?.finishSmartLogVoice() }
                        }
                    } catch { self.finishSmartLogVoice(error: "Recording could not start. Try again or type your workout.") }
                }
            }
        }
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        finishSmartLogVoice(deliver: false)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 5/255, green: 9/255, blue: 13/255, alpha: 1)
        locationManager.delegate = self
        motion3DSession.delegate = self

        let content = WKUserContentController()
        content.add(self, name: "mwSmartLogVoice")
        content.add(self, name: "mwPermissions")
        content.add(self, name: "mwPurchase")
        content.add(self, name: "mwRestorePurchase")
        content.add(self, name: "mwManageSubscriptions")
        content.add(self, name: "mwMotion3D")
        pushTokenObserver = NotificationCenter.default.addObserver(forName: .mwAPNsDeviceToken, object: nil, queue: .main) { [weak self] note in
            guard let token = note.object as? String, !token.isEmpty else { return }
            self?.sendPushTokenToWeb(token)
        }
        appInactiveObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.willResignActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.lastResignDate = Date()
        }
        appActiveObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            let inactiveFor = self.lastResignDate.map { Date().timeIntervalSince($0) } ?? 0
            self.lastResignDate = nil
            // Ignore brief interruptions such as screenshots, Control Center,
            // or the keyboard. Recover only after a real background pause.
            guard inactiveFor >= 8 else { return }
            self.recoverWebViewAfterActivation()
        }

        let config = WKWebViewConfiguration()
        config.userContentController = content
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()

        webView = WKWebView(frame: .zero, configuration: config)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.customUserAgent = "MWDynasty-iOS/3.0.17"
        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])

        launchIcon.image = UIImage(named: "MWLaunch")
        launchIcon.contentMode = .scaleAspectFit
        launchIcon.translatesAutoresizingMaskIntoConstraints = false
        launchIcon.isAccessibilityElement = true
        launchIcon.accessibilityLabel = "MW Dynasty loading"
        view.addSubview(launchIcon)
        NSLayoutConstraint.activate([
            launchIcon.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            launchIcon.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            launchIcon.widthAnchor.constraint(equalToConstant: 96),
            launchIcon.heightAnchor.constraint(equalToConstant: 96)
        ])
        if !UIAccessibility.isReduceMotionEnabled {
            let pulse = CABasicAnimation(keyPath: "opacity")
            pulse.fromValue = 1
            pulse.toValue = 0.35
            pulse.duration = 0.8
            pulse.autoreverses = true
            pulse.repeatCount = .infinity
            launchIcon.layer.add(pulse, forKey: "mwPulse")
        }
        transactionUpdatesTask = Task { @MainActor [weak self] in
            for await result in Transaction.updates {
                guard !Task.isCancelled else { break }
                guard case .verified(let transaction) = result else { continue }
                await self?.deliverPendingTransaction(transaction)
            }
        }
        loadMWDynasty()
    }

    // Simulator and explicitly configured internal TestFlight builds can select
    // the staging branch without granting that origin access to purchases,
    // notifications or other privileged native bridges. Public builds omit the
    // plist key and can only load the production origin below.
    private var companionPreviewHost: String? {
        if let configured = Bundle.main.object(forInfoDictionaryKey: "MWCompanionPreviewHost") as? String,
           configured == "mwdynastyunifiedappv31tiered13plusdeploy-git-f-3df147-mw-sprint.vercel.app" {
            return configured
        }
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.environment["MW_COMPANION_PREVIEW"] == "1" {
            return "mwdynastyunifiedappv31tiered13plusdeploy-git-f-3df147-mw-sprint.vercel.app"
        }
        #endif
        return nil
    }

    @objc private func reloadMWDynasty() {
        guard webView?.url != nil else {
            loadMWDynasty()
            return
        }
        webView.reloadFromOrigin()
    }

    private func recoverWebViewAfterActivation() {
        guard isViewLoaded, webView?.url != nil else { return }
        // A WKWebView can remain visually rendered while its JavaScript page is
        // unresponsive. Re-entering the app is a safe recovery point because
        // cookies and the MW session remain in the persistent website store.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in
            guard let self, self.viewIfLoaded?.window != nil else { return }
            self.webView.reloadFromOrigin()
        }
    }

    private func loadMWDynasty() {
        if let host = companionPreviewHost, let url = URL(string: "https://" + host + "/athlete/") {
            webView.load(URLRequest(url: url))
            return
        }
        guard let raw = Bundle.main.object(forInfoDictionaryKey: "MWProductionURL") as? String,
              !raw.contains("REPLACE-WITH"),
              let url = URL(string: raw),
              url.scheme == "https", url.host == "app.mwdynasty.com" else {
            showConfigurationMessage()
            return
        }
        var request = URLRequest(url: url)
        request.cachePolicy = .reloadRevalidatingCacheData
        webView.load(request)
    }

    private func showConfigurationMessage() {
        let html = """
        <!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#05090d;color:#fff;font-family:-apple-system;padding:48px 24px"><h1 style="color:#e9b949">MW DYNASTY</h1><h2>iPhone build is ready for your production URL.</h2><p>Set <b>MWProductionURL</b> in Info.plist to your final HTTPS Vercel/domain URL, then archive the app in Xcode.</p><p style="color:#9fb0bb">App 3.0.17 · Build 20</p></body></html>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              let origin = message.frameInfo.request.url,
              origin.scheme == "https", origin.host == (companionPreviewHost ?? "app.mwdynasty.com"),
              let body = message.body as? [String: Any] else { return }
        if message.name == "mwSmartLogVoice" {
            guard origin.path == "/athlete/companion", webView.url?.path == origin.path else { return }
            smartLogVoice(body)
            return
        }
        guard companionPreviewHost == nil else { return }
        if message.name == "mwManageSubscriptions" {
            Task { @MainActor [weak self] in
                await self?.openAppStoreSubscriptionManagement()
            }
            return
        }

        if message.name == "mwRestorePurchase" {
            guard let accessToken = body["accessToken"] as? String,
                  !accessToken.isEmpty else {
                sendPurchaseResult(["ok": false, "error": "Your MW session expired. Sign in again."])
                return
            }
            let planCode = (body["planCode"] as? String) ?? "auto"
            Task { @MainActor [weak self] in
                await self?.restoreMWPurchase(planCode: planCode, accessToken: accessToken)
            }
            return
        }

        if message.name == "mwPurchase" {
            guard let planCode = body["planCode"] as? String,
                  let accessToken = body["accessToken"] as? String,
                  !planCode.isEmpty, !accessToken.isEmpty else {
                sendPurchaseResult(["ok": false, "error": "Your MW session expired. Sign in again."])
                return
            }
            let sponsorQuantity = body["sponsorQuantity"] as? Int ?? 0
            if sponsorQuantity > 0 {
                sendPurchaseResult(["ok": false, "error": "Sponsored-athlete seats are managed separately from the App Store subscription. Choose the Coach membership first, then add sponsored seats from Coach billing."])
                return
            }
            Task { @MainActor [weak self] in
                await self?.beginMWPurchase(planCode: planCode, accessToken: accessToken)
            }
            return
        }

        if message.name == "mwMotion3D" {
            let action = (body["action"] as? String) ?? ""
            if action == "start" { startMotion3D() }
            else if action == "stop" { stopMotion3D() }
            return
        }

        guard message.name == "mwPermissions", let type = body["type"] as? String else { return }
        permissionType = type
        switch type {
        case "location":
            requestLocationPermission()
        case "voice":
            requestVoicePermission()
        case "notifications":
            requestNotificationPermission()
        default:
            sendPermissionResult(["native": true, "granted": false, "type": type])
        }
    }

    private func requestLocationPermission() {
        switch locationManager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse:
            sendPermissionResult(["native": true, "granted": true, "type": "location"])
        case .denied, .restricted:
            sendPermissionResult(["native": true, "granted": false, "type": "location"])
        case .notDetermined:
            locationManager.requestWhenInUseAuthorization()
        @unknown default:
            sendPermissionResult(["native": true, "granted": false, "type": "location"])
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard permissionType == "location" else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse:
            sendPermissionResult(["native": true, "granted": true, "type": "location"])
        case .denied, .restricted:
            sendPermissionResult(["native": true, "granted": false, "type": "location"])
        case .notDetermined:
            break
        @unknown default:
            sendPermissionResult(["native": true, "granted": false, "type": "location"])
        }
    }

    private func requestVoicePermission() {
        let finish: (Bool) -> Void = { [weak self] micGranted in
            SFSpeechRecognizer.requestAuthorization { speechStatus in
                DispatchQueue.main.async {
                    let speechGranted = speechStatus == .authorized
                    self?.sendPermissionResult(["native": true, "granted": micGranted && speechGranted, "microphone": micGranted, "speech": speechGranted, "type": "voice"])
                }
            }
        }

        AVAudioSession.sharedInstance().requestRecordPermission { granted in finish(granted) }
    }

    private func requestNotificationPermission() {
        UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                    self?.sendPermissionResult(["native": true, "granted": true, "type": "notifications"])
                }
            case .denied:
                DispatchQueue.main.async {
                    self?.sendPermissionResult(["native": true, "granted": false, "type": "notifications"])
                }
            case .notDetermined:
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
                    DispatchQueue.main.async {
                        if granted { UIApplication.shared.registerForRemoteNotifications() }
                        self?.sendPermissionResult(["native": true, "granted": granted, "type": "notifications"])
                    }
                }
            @unknown default:
                DispatchQueue.main.async {
                    self?.sendPermissionResult(["native": true, "granted": false, "type": "notifications"])
                }
            }
        }
    }

    private func sendPushTokenToWeb(_ token: String) {
        webView.evaluateJavaScript("window.mwNativePushToken && window.mwNativePushToken('\(token)');")
    }

    private func sendPermissionResult(_ result: [String: Any]) {
        permissionType = nil
        guard JSONSerialization.isValidJSONObject(result),
              let data = try? JSONSerialization.data(withJSONObject: result),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.mwNativePermissionResult && window.mwNativePermissionResult(\(json));")
    }

    private func startMotion3D() {
        guard ARBodyTrackingConfiguration.isSupported else {
            sendMotion3DResult(["ok": false, "supported": false, "error": "3-D body tracking is not supported on this iPhone."])
            return
        }
        if motion3DPreview == nil {
            let preview = ARSCNView(frame: view.bounds)
            preview.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            preview.backgroundColor = .black
            preview.session = motion3DSession
            view.addSubview(preview)
            view.bringSubviewToFront(preview)
            motion3DPreview = preview
        } else if let preview = motion3DPreview {
            view.bringSubviewToFront(preview)
        }
        let configuration = ARBodyTrackingConfiguration()
        configuration.isAutoFocusEnabled = true
        motion3DActive = true
        motion3DSession.run(configuration, options: [.resetTracking, .removeExistingAnchors])
        sendMotion3DResult(["ok": true, "supported": true, "state": "started"])
    }

    private func stopMotion3D() {
        motion3DActive = false
        motion3DSession.pause()
        motion3DPreview?.removeFromSuperview()
        motion3DPreview = nil
        sendMotion3DResult(["ok": true, "state": "stopped"])
    }

    func session(_ session: ARSession, didUpdate anchors: [ARAnchor]) {
        guard motion3DActive, let body = anchors.compactMap({ $0 as? ARBodyAnchor }).first else { return }
        let names = ["left_shoulder", "right_shoulder", "left_hip", "right_hip", "left_knee", "right_knee", "left_ankle", "right_ankle", "left_elbow", "right_elbow", "left_wrist", "right_wrist"]
        var joints: [String: [String: Float]] = [:]
        for name in names {
            guard let transform = body.skeleton.modelTransform(for: ARSkeleton.JointName(rawValue: name)) else { continue }
            let t = transform.columns.3
            joints[name] = ["x": t.x, "y": t.y, "z": t.z]
        }
        sendMotion3DResult(["ok": true, "state": "tracking", "timestamp": Date().timeIntervalSince1970, "joints": joints])
    }

    private func sendMotion3DResult(_ result: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(result), let data = try? JSONSerialization.data(withJSONObject: result), let json = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView.evaluateJavaScript("window.mwNativeMotion3DResult && window.mwNativeMotion3DResult(\(json));")
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        launchIcon.isHidden = true
        launchIcon.layer.removeAnimation(forKey: "mwPulse")
        webView.evaluateJavaScript("window.mwNativeMotion3D={start:()=>window.webkit.messageHandlers.mwMotion3D.postMessage({action:'start'}),stop:()=>window.webkit.messageHandlers.mwMotion3D.postMessage({action:'stop'})};")
        Task { @MainActor [weak self] in
            for await result in Transaction.unfinished {
                guard case .verified(let transaction) = result else { continue }
                await self?.deliverPendingTransaction(transaction)
            }
        }
    }

    // Pending approvals and interrupted purchases must reach the same server
    // verification as direct purchases. Never finish another MW account's purchase.
    @MainActor
    private func deliverPendingTransaction(_ transaction: Transaction) async {
        let plans = [
            "com.mwdynasty.app.athlete.monthly": "mw_athlete",
            "com.mwdynasty.app.coach.core.monthly": "coach_core",
            "com.mwdynasty.app.coach.intelligence.monthly": "coach_intelligence",
            "com.mwdynasty.app.coach.sprintperformance.monthly": "mw_sprint_performance"
        ]
        guard let planCode = plans[transaction.productID],
              let url = webView.url,
              url.scheme == "https", url.host == "app.mwdynasty.com" else { return }
        let sessionScript = """
        (() => {
          const current = window.mwGetSessionToken?.();
          if (current) return current;
          try { return JSON.parse(localStorage.getItem('mwSupabaseSession') || sessionStorage.getItem('mwSupabaseSession') || 'null')?.access_token || ''; }
          catch { return ''; }
        })()
        """
        guard let token = try? await webView.evaluateJavaScript(sessionScript) as? String,
              !token.isEmpty,
              let accountToken = userIDFromJWT(token),
              transaction.appAccountToken == accountToken else { return }
        let verified = await verifyPurchaseWithMWServer(transactionID: String(transaction.id), planCode: planCode, accessToken: token, reportFailure: false)
        guard verified else { return }
        await transaction.finish()
        sendPurchaseResult(["ok": true, "restored": true, "planCode": planCode, "transactionId": String(transaction.id)])
    }

    private func requestPreviewLink(host: String) {
        guard presentedViewController == nil else { return }
        let prompt = UIAlertController(title: "Open MW Evolve",
            message: "Paste your private MW Dynasty preview link to open Athlete Home in TestFlight.",
            preferredStyle: .alert)
        prompt.addTextField { field in
            field.placeholder = "Private preview link"
            field.keyboardType = .URL
            field.autocapitalizationType = .none
            field.autocorrectionType = .no
        }
        prompt.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        prompt.addAction(UIAlertAction(title: "Open", style: .default) { [weak self, weak prompt] _ in
            let value = prompt?.textFields?.first?.text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            guard let self, let parts = URLComponents(string: value),
                  parts.scheme == "https", parts.host == host, parts.port == nil,
                  parts.user == nil, parts.password == nil,
                  let token = parts.queryItems?.first(where: { $0.name == "_vercel_share" })?.value,
                  !token.isEmpty else { return }
            var destination = URLComponents()
            destination.scheme = "https"
            destination.host = host
            destination.path = "/athlete/"
            destination.queryItems = [URLQueryItem(name: "_vercel_share", value: token)]
            if let url = destination.url { self.webView.load(URLRequest(url: url)) }
        })
        present(prompt, animated: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if let host = companionPreviewHost, navigationAction.targetFrame?.isMainFrame == true,
           url.scheme == "https", url.host == "vercel.com",
           ["/login", "/sso-api"].contains(url.path) {
            decisionHandler(.cancel)
            showConnectionError("A private preview link is required. Tap Try Again to reopen the preview.")
            requestPreviewLink(host: host)
            return
        }
        if url.scheme == "about" || (url.scheme == "https" && url.host == (companionPreviewHost ?? "app.mwdynasty.com")) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if url.scheme == "https" || url.scheme == "mailto" { UIApplication.shared.open(url) }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        showConnectionError(error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        showConnectionError(error.localizedDescription)
    }

    private func showConnectionError(_ detail: String) {
        launchIcon.isHidden = true
        launchIcon.layer.removeAnimation(forKey: "mwPulse")
        let escaped = detail.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;")
        let rawURL = companionPreviewHost.map { "https://" + $0 + "/athlete/" } ?? (Bundle.main.object(forInfoDictionaryKey: "MWProductionURL") as? String) ?? "https://app.mwdynasty.com/"
        let retryURL = rawURL
            .replacingOccurrences(of: "&", with: "&amp;")
            .replacingOccurrences(of: "'", with: "&#39;")
            .replacingOccurrences(of: "<", with: "&lt;")
            .replacingOccurrences(of: ">", with: "&gt;")
        let html = """
        <!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#05090d;color:#fff;font-family:-apple-system;padding:48px 24px"><h1 style="color:#e9b949">MW DYNASTY</h1><h2>Connection needed</h2><p>MW Dynasty needs an internet connection to sync training, Coach MW, and your account.</p><p style="color:#9fb0bb">\(escaped)</p><button onclick="location.href='\(retryURL)'" style="padding:14px 18px;border:0;border-radius:10px;background:#e9b949;font-weight:800">TRY AGAIN</button></body></html>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }

    @MainActor
    private func openAppStoreSubscriptionManagement() async {
        guard let scene = view.window?.windowScene else {
            sendPurchaseResult(["ok": false, "error": "App Store subscription management is unavailable right now."])
            return
        }
        do {
            try await AppStore.showManageSubscriptions(in: scene)
        } catch {
            sendPurchaseResult(["ok": false, "error": "App Store subscription management could not be opened."])
        }
    }

    @MainActor
    private func restoreMWPurchase(planCode: String, accessToken: String) async {
        let products: [String: String] = [
            "mw_athlete": "com.mwdynasty.app.athlete.monthly",
            "coach_core": "com.mwdynasty.app.coach.core.monthly",
            "coach_intelligence": "com.mwdynasty.app.coach.intelligence.monthly",
            "mw_sprint_performance": "com.mwdynasty.app.coach.sprintperformance.monthly"
        ]
        guard let accountToken = userIDFromJWT(accessToken) else {
            sendPurchaseResult(["ok": false, "error": "Your MW account could not be matched to an App Store membership."])
            return
        }
        let requestedProductID = planCode == "auto" ? nil : products[planCode]
        if planCode != "auto" && requestedProductID == nil {
            sendPurchaseResult(["ok": false, "error": "This MW membership is not available for App Store restore."])
            return
        }
        do {
            try await AppStore.sync()
            for await entitlement in Transaction.currentEntitlements {
                guard case .verified(let transaction) = entitlement,
                      transaction.appAccountToken == accountToken else { continue }
                if let requestedProductID, transaction.productID != requestedProductID { continue }
                guard let restoredPlan = products.first(where: { $0.value == transaction.productID })?.key else { continue }
                let verified = await verifyPurchaseWithMWServer(
                    transactionID: String(transaction.id),
                    planCode: restoredPlan,
                    accessToken: accessToken
                )
                if verified {
                    await transaction.finish()
                    sendPurchaseResult([
                        "ok": true,
                        "restored": true,
                        "planCode": restoredPlan,
                        "transactionId": String(transaction.id)
                    ])
                    return
                }
            }
            sendPurchaseResult(["ok": false, "error": "No active MW Dynasty App Store membership for this account was found."])
        } catch {
            sendPurchaseResult(["ok": false, "error": "App Store restore could not finish: \(error.localizedDescription)"])
        }
    }

    @MainActor
    private func beginMWPurchase(planCode: String, accessToken: String) async {
        let products: [String: String] = [
            "mw_athlete": "com.mwdynasty.app.athlete.monthly",
            "coach_core": "com.mwdynasty.app.coach.core.monthly",
            "coach_intelligence": "com.mwdynasty.app.coach.intelligence.monthly",
            "mw_sprint_performance": "com.mwdynasty.app.coach.sprintperformance.monthly"
        ]
        guard let productID = products[planCode] else {
            sendPurchaseResult(["ok": false, "error": "This MW membership is not available for App Store purchase."])
            return
        }
        guard let accountToken = userIDFromJWT(accessToken) else {
            sendPurchaseResult(["ok": false, "error": "Your MW account could not be attached to the App Store purchase. Sign in again."])
            return
        }

        do {
            guard let product = try await Product.products(for: [productID]).first else {
                sendPurchaseResult(["ok": false, "error": "This MW App Store product is not available yet."])
                return
            }
            let result = try await product.purchase(options: [.appAccountToken(accountToken)])
            switch result {
            case .success(let verification):
                switch verification {
                case .verified(let transaction):
                    let verified = await verifyPurchaseWithMWServer(
                        transactionID: String(transaction.id),
                        planCode: planCode,
                        accessToken: accessToken
                    )
                    if verified {
                        await transaction.finish()
                        sendPurchaseResult(["ok": true, "planCode": planCode, "transactionId": String(transaction.id)])
                    }
                case .unverified(_, _):
                    sendPurchaseResult(["ok": false, "error": "The App Store could not verify this purchase on this device."])
                }
            case .pending:
                sendPurchaseResult(["ok": false, "pending": true, "error": "Your App Store purchase is pending approval. MW access will stay locked until Apple confirms it."])
            case .userCancelled:
                sendPurchaseResult(["ok": false, "cancelled": true, "error": "Purchase cancelled. Your MW membership choice is saved."])
            @unknown default:
                sendPurchaseResult(["ok": false, "error": "The App Store returned an unknown purchase state."])
            }
        } catch {
            sendPurchaseResult(["ok": false, "error": error.localizedDescription])
        }
    }

    private func userIDFromJWT(_ token: String) -> UUID? {
        let parts = token.split(separator: ".")
        guard parts.count > 1 else { return nil }
        var payload = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while payload.count % 4 != 0 { payload += "=" }
        guard let data = Data(base64Encoded: payload),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let sub = json["sub"] as? String else { return nil }
        return UUID(uuidString: sub)
    }

    private func verifyPurchaseWithMWServer(transactionID: String, planCode: String, accessToken: String, reportFailure: Bool = true) async -> Bool {
        guard let url = URL(string: "https://keqgunlfwhjgcsurynef.supabase.co/functions/v1/mw-apple-purchase-verify") else {
            if reportFailure { sendPurchaseResult(["ok": false, "error": "MW purchase verification URL is unavailable."]) }
            return false
        }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("sb_publishable_JWCLQzrdWA_ZmvbpV5urVg_rcT6NECm", forHTTPHeaderField: "apikey")
        request.httpBody = try? JSONSerialization.data(withJSONObject: [
            "transactionId": transactionID,
            "planCode": planCode
        ])

        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 500
            let payload = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
            if (200..<300).contains(status), payload["ok"] as? Bool == true, payload["accessActive"] as? Bool == true {
                return true
            }
            let message = payload["error"] as? String ?? "MW could not confirm the App Store subscription."
            if reportFailure { sendPurchaseResult(["ok": false, "error": message]) }
            return false
        } catch {
            if reportFailure { sendPurchaseResult(["ok": false, "error": "The purchase completed, but MW could not confirm access yet. Reopen the app and restore your purchase."]) }
            return false
        }
    }

    private func sendPurchaseResult(_ result: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(result),
              let data = try? JSONSerialization.data(withJSONObject: result),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.mwNativePurchaseResult && window.mwNativePurchaseResult(\(json));")
    }

    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.prompt)
    }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "mwSmartLogVoice")
        transactionUpdatesTask?.cancel()
        if let observer = pushTokenObserver { NotificationCenter.default.removeObserver(observer) }
        if let observer = appActiveObserver { NotificationCenter.default.removeObserver(observer) }
        if let observer = appInactiveObserver { NotificationCenter.default.removeObserver(observer) }
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "mwPermissions")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "mwPurchase")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "mwRestorePurchase")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "mwManageSubscriptions")
    }
}


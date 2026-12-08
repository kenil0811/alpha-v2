// Alpha's listener on the Mac (the 8 Dec plan, step 2): speech turned into words on the Mac itself,
// by Apple's own on-device recognition, never sent anywhere. The Mac app runs it from inside
// Alpha.app, so macOS asks for the microphone on Alpha's behalf. Audio stays in memory and is
// dropped once the words are back; nothing is written to disk.
//
//   alpha-listen mic          listens; says {"listening":true} once it is; "stop" on stdin ends it
//                             and the words come back; "cancel" or stdin closing drops what it heard
//   alpha-listen file <path>  the words in an audio file (pnpm voice-check)
//
// Every answer is one JSON line: {"ok":true,"text":…} or {"ok":false,"problem":…,"why":…}, where
// why is microphone (not allowed), language (no on-device model for the Mac's language) or failed.
// macOS 26 uses SpeechAnalyzer; macOS 14 and 15 the older recogniser, on the device only, which
// macOS lets only an app with its words for it use (Alpha.app), never a command in a terminal.
import AVFoundation
import Foundation
import Speech

func answer(_ value: [String: Any]) {
  let data = try! JSONSerialization.data(withJSONObject: value, options: [.sortedKeys])
  FileHandle.standardOutput.write(data)
  FileHandle.standardOutput.write("\n".data(using: .utf8)!)
}
func fail(_ problem: String, _ why: String = "failed") -> Never {
  answer(["ok": false, "problem": problem, "why": why])
  exit(1)
}

// What is heard, as the recogniser settles each part of it.
final class Heard: @unchecked Sendable {
  private var parts: [String] = []
  private let lock = NSLock()
  func add(_ words: String) {
    let w = words.trimmingCharacters(in: .whitespacesAndNewlines)
    if w.isEmpty { return }
    lock.lock(); parts.append(w); lock.unlock()
  }
  var text: String { lock.lock(); defer { lock.unlock() }; return parts.joined(separator: " ") }
}

// The person's word on stdin, read off the main thread: "stop", or anything else to drop it.
func nextWord() async -> String {
  await withCheckedContinuation { done in
    Thread.detachNewThread { done.resume(returning: readLine()?.trimmingCharacters(in: .whitespaces) ?? "") }
  }
}

func microphoneAllowed() async -> Bool {
  switch AVCaptureDevice.authorizationStatus(for: .audio) {
  case .authorized: return true
  case .notDetermined: return await AVCaptureDevice.requestAccess(for: .audio)
  default: return false
  }
}

let notAllowed =
  "Alpha was not given the microphone. Allow it in System Settings › Privacy & Security › Microphone."
let noLanguage = { (l: Locale) in
  "This Mac cannot turn \(l.identifier) speech into words on the device."
}

// macOS 26: SpeechAnalyzer, with the newer transcriber where the Mac's language has it, else the
// one dictation uses. Its model comes once from Apple the first time; audio never does.
@available(macOS 26, *)
struct Listening {
  let module: any SpeechModule
  let read: @Sendable (Heard) async throws -> Void

  static func make() async throws -> Listening {
    let here = Locale.current
    if SpeechTranscriber.isAvailable,
      let locale = await SpeechTranscriber.supportedLocale(equivalentTo: here)
    {
      let t = SpeechTranscriber(locale: locale, preset: .transcription)
      return try await ready(t) { heard in
        for try await r in t.results where r.isFinal { heard.add(String(r.text.characters)) }
      }
    }
    if let locale = await DictationTranscriber.supportedLocale(equivalentTo: here) {
      let t = DictationTranscriber(locale: locale, preset: .shortDictation)
      return try await ready(t) { heard in
        for try await r in t.results where r.isFinal { heard.add(String(r.text.characters)) }
      }
    }
    fail(noLanguage(here), "language")
  }

  private static func ready(
    _ module: any SpeechModule, _ read: @escaping @Sendable (Heard) async throws -> Void
  ) async throws -> Listening {
    if await AssetInventory.status(forModules: [module]) != .installed,
      let request = try await AssetInventory.assetInstallationRequest(supporting: [module])
    {
      answer(["preparing": true])
      try await request.downloadAndInstall()
    }
    return Listening(module: module, read: read)
  }
}

@available(macOS 26, *)
func fileNow(_ url: URL) async throws -> String {
  let l = try await Listening.make()
  let heard = Heard()
  let analyzer = SpeechAnalyzer(modules: [l.module])
  async let reading: Void = l.read(heard)
  if let end = try await analyzer.analyzeSequence(from: try AVAudioFile(forReading: url)) {
    try await analyzer.finalizeAndFinish(through: end)
  } else {
    await analyzer.cancelAndFinishNow()
  }
  try await reading
  return heard.text
}

@available(macOS 26, *)
func micNow() async throws -> String? {
  let l = try await Listening.make()
  let engine = AVAudioEngine()
  let input = engine.inputNode
  let natural = input.outputFormat(forBus: 0)
  guard
    let format = await SpeechAnalyzer.bestAvailableAudioFormat(
      compatibleWith: [l.module], considering: natural),
    let converter = AVAudioConverter(from: natural, to: format)
  else { fail("The microphone's sound could not be read.") }
  let (stream, feed) = AsyncStream<AnalyzerInput>.makeStream()
  let analyzer = SpeechAnalyzer(modules: [l.module])
  let heard = Heard()
  try await analyzer.start(inputSequence: stream)
  let reading = Task { try await l.read(heard) }
  input.installTap(onBus: 0, bufferSize: 4096, format: natural) { buffer, _ in
    let frames = AVAudioFrameCount(
      (Double(buffer.frameLength) * format.sampleRate / natural.sampleRate).rounded(.up))
    guard let out = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: max(frames, 1)) else { return }
    var given = false
    var error: NSError?
    converter.convert(to: out, error: &error) { _, status in
      if given { status.pointee = .noDataNow; return nil }
      given = true
      status.pointee = .haveData
      return buffer
    }
    if error == nil, out.frameLength > 0 { feed.yield(AnalyzerInput(buffer: out)) }
  }
  engine.prepare()
  try engine.start()
  answer(["listening": true])
  let word = await nextWord()
  engine.stop()
  input.removeTap(onBus: 0)
  feed.finish()
  if word != "stop" {
    await analyzer.cancelAndFinishNow()
    reading.cancel()
    return nil
  }
  try await analyzer.finalizeAndFinishThroughEndOfInput()
  try await reading.value
  return heard.text
}

// macOS 14 and 15: the older recogniser, held to the device, with its punctuation.
func olderRecogniser() async -> SFSpeechRecognizer {
  let allowed = await withCheckedContinuation { done in
    SFSpeechRecognizer.requestAuthorization { done.resume(returning: $0 == .authorized) }
  }
  if !allowed {
    fail(
      "Alpha was not given speech recognition. Allow it in System Settings › Privacy & Security › Speech Recognition.",
      "microphone")
  }
  guard let r = SFSpeechRecognizer(locale: Locale.current), r.supportsOnDeviceRecognition else {
    fail(noLanguage(Locale.current), "language")
  }
  return r
}

func olderTask(_ r: SFSpeechRecognizer, _ request: SFSpeechRecognitionRequest) async throws -> String {
  request.requiresOnDeviceRecognition = true
  request.addsPunctuation = true
  request.shouldReportPartialResults = false
  return try await withCheckedThrowingContinuation { done in
    var ended = false
    r.recognitionTask(with: request) { result, error in
      if ended { return }
      if let result, result.isFinal {
        ended = true
        done.resume(returning: result.bestTranscription.formattedString)
      } else if let error {
        ended = true
        // nothing said is no words, not a failure
        if (error as NSError).code == 1110 { done.resume(returning: "") } else { done.resume(throwing: error) }
      }
    }
  }
}

func olderFile(_ url: URL) async throws -> String {
  try await olderTask(await olderRecogniser(), SFSpeechURLRecognitionRequest(url: url))
}

func olderMic() async throws -> String? {
  let r = await olderRecogniser()
  let request = SFSpeechAudioBufferRecognitionRequest()
  let engine = AVAudioEngine()
  let input = engine.inputNode
  input.installTap(onBus: 0, bufferSize: 4096, format: input.outputFormat(forBus: 0)) { buffer, _ in
    request.append(buffer)
  }
  engine.prepare()
  try engine.start()
  answer(["listening": true])
  let word = await nextWord()
  engine.stop()
  input.removeTap(onBus: 0)
  if word != "stop" { return nil }
  request.endAudio()
  return try await olderTask(r, request)
}

let args = Array(CommandLine.arguments.dropFirst())
Task {
  do {
    switch args.first {
    case "file":
      guard args.count == 2 else { fail("alpha-listen file <path>") }
      let url = URL(fileURLWithPath: args[1])
      let text: String
      if #available(macOS 26, *) { text = try await fileNow(url) } else { text = try await olderFile(url) }
      answer(["ok": true, "text": text])
    case "mic":
      if !(await microphoneAllowed()) { fail(notAllowed, "microphone") }
      let text: String?
      if #available(macOS 26, *) { text = try await micNow() } else { text = try await olderMic() }
      if let text { answer(["ok": true, "text": text]) } else { answer(["ok": false, "cancelled": true]) }
    default:
      fail("alpha-listen mic | file <path>")
    }
    exit(0)
  } catch {
    fail("The words could not be made out: \(error.localizedDescription)")
  }
}
dispatchMain()

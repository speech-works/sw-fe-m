# Shared helpers for scripts/release/*.rb.
#
# Safety rules that every script here keeps:
#   * App Store Connect: this file has a GET helper only. No script can change
#     a version, attach a build, submit for review or release.
#   * Google Play: reads go through a temporary edit that is always DELETED,
#     never committed. Only play-upload.rb commits, and only after the person
#     at the keyboard types the confirmation phrase.
#   * A write needs a real terminal. With no TTY (CI, an agent's shell) the
#     confirmation fails and nothing is sent.
#   * Key files live outside the repo. Paths come from env vars, with defaults
#     outside the repo; a key path inside this repo is refused.
#
# Gems: googleauth and jwt. Both come with fastlane (`gem install fastlane`).

require "json"
require "net/http"
require "openssl"
require "uri"

module Release
  ROOT = File.expand_path("../..", __dir__)

  ASC_APP_ID = "6797639049"
  PLAY_PACKAGE = "com.speechworks.app"

  module_function

  def env(name, default)
    v = ENV[name]
    v.nil? || v.strip.empty? ? default : v.strip
  end

  def asc_key_id = env("SW_ASC_KEY_ID", "7HNLZ9YZRG")
  def asc_issuer_id = env("SW_ASC_ISSUER_ID", "26357d65-f630-417a-895c-d7cdff654e9f")

  def asc_key_path
    key_file(env("SW_ASC_KEY_PATH", File.expand_path("~/.appstoreconnect/private_keys/AuthKey_#{asc_key_id}.p8")))
  end

  def play_key_path
    key_file(env("SW_PLAY_JSON_KEY", File.expand_path("~/.config/speechworks/play-service-account.json")))
  end

  # Refuses a key that is missing, inside this repo, or readable by others.
  def key_file(path)
    path = File.expand_path(path)
    fail!("key file not found: #{path}") unless File.file?(path)
    real = File.realpath(path)
    fail!("key file is inside the repo, move it out: #{real}") if real.start_with?(File.realpath(ROOT) + "/")
    mode = File.stat(real).mode & 0o077
    fail!("key file can be read by other users, run: chmod 600 #{real}") unless mode.zero?
    real
  end

  def fail!(msg)
    warn "release: #{msg}"
    exit 1
  end

  # The only way a script gets permission to write. The person must type the
  # exact phrase in a real terminal. Returns only on a match.
  def confirm!(summary_lines, phrase)
    puts
    puts "This WILL change store state:"
    summary_lines.each { |l| puts "  #{l}" }
    puts
    tty = begin
      File.open("/dev/tty", "r+")
    rescue StandardError
      nil
    end
    fail!("no terminal to confirm in. Nothing was sent. Run this yourself in a terminal.") unless tty && tty.tty?
    tty.print "To go ahead, type exactly:  #{phrase}\n> "
    tty.flush
    answer = tty.gets.to_s.strip
    tty.close
    fail!("not confirmed. Nothing was sent.") unless answer == phrase
  end

  def http(method, url, token:, body: nil, content_type: "application/json", headers: {})
    uri = URI(url)
    klass = { get: Net::HTTP::Get, post: Net::HTTP::Post, put: Net::HTTP::Put, delete: Net::HTTP::Delete }.fetch(method)
    req = klass.new(uri)
    req["Authorization"] = "Bearer #{token}"
    headers.each { |k, v| req[k] = v }
    if body
      req["Content-Type"] = content_type
      req.body = body
    end
    Net::HTTP.start(uri.host, uri.port, use_ssl: true, read_timeout: 600) { |h| h.request(req) }
  end

  def api_error(res)
    JSON.parse(res.body).dig("error", "message") || res.body
  rescue StandardError
    res.body.to_s[0, 500]
  end

  # ---------- App Store Connect (read-only) ----------

  def asc_token
    require "jwt"
    key = OpenSSL::PKey.read(File.read(asc_key_path))
    now = Time.now.to_i
    JWT.encode({ iss: asc_issuer_id, iat: now, exp: now + 15 * 60, aud: "appstoreconnect-v1" },
               key, "ES256", { kid: asc_key_id, typ: "JWT" })
  end

  # GET only, on purpose. There is no write helper for App Store Connect.
  def asc_get(path, params = {})
    @asc_token ||= asc_token
    uri = URI("https://api.appstoreconnect.apple.com#{path}")
    uri.query = URI.encode_www_form(params) unless params.empty?
    res = http(:get, uri.to_s, token: @asc_token)
    fail!("App Store Connect GET #{path}: HTTP #{res.code}: #{res.body[0, 400]}") unless res.code == "200"
    JSON.parse(res.body)
  end

  # ---------- Google Play ----------

  PLAY_BASE = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/#{PLAY_PACKAGE}".freeze
  PLAY_UPLOAD_BASE = "https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/#{PLAY_PACKAGE}".freeze

  def play_token
    require "googleauth"
    @play_token ||= begin
      creds = Google::Auth::ServiceAccountCredentials.make_creds(
        json_key_io: File.open(play_key_path),
        scope: "https://www.googleapis.com/auth/androidpublisher"
      )
      creds.fetch_access_token!["access_token"]
    end
  end

  def play_open_edit
    res = http(:post, "#{PLAY_BASE}/edits", token: play_token, body: "{}")
    fail!("Play edits.insert: HTTP #{res.code}: #{api_error(res)}") unless res.code == "200"
    JSON.parse(res.body)["id"]
  end

  def play_delete_edit(edit)
    http(:delete, "#{PLAY_BASE}/edits/#{edit}", token: play_token)
  end

  # Runs the block inside a temporary edit, then DELETES the edit. Nothing in
  # it is ever saved, so this is safe for reads.
  def with_temp_edit
    edit = play_open_edit
    begin
      yield edit
    ensure
      play_delete_edit(edit)
    end
  end

  def play_tracks(edit)
    res = http(:get, "#{PLAY_BASE}/edits/#{edit}/tracks", token: play_token)
    fail!("Play tracks.list: HTTP #{res.code}: #{api_error(res)}") unless res.code == "200"
    JSON.parse(res.body)["tracks"] || []
  end

  def describe_release(r)
    codes = (r["versionCodes"] || []).join(",")
    frac = r["userFraction"] ? " #{(r['userFraction'] * 100).round(1)}%" : ""
    "#{r['name'] || '(no name)'} codes=#{codes.empty? ? '-' : codes} [#{r['status']}#{frac}]"
  end
end

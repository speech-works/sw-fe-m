#!/usr/bin/env ruby
# Upload an .ipa to App Store Connect with the API key (no Apple ID password).
#
#   ruby scripts/release/ios-upload.rb [path/to/app.ipa]
#
# With no path it takes the latest dist/Speechworks-*.ipa.
#
# What an upload does: the build appears in App Store Connect and TestFlight
# after Apple processes it. What it does NOT do: attach the build to an App
# Store version, submit anything for review, or release anything. Those stay
# manual in App Store Connect.
#
# Before it uploads, it prints the version and build number and asks you to
# type a confirmation phrase in the terminal. No terminal, no upload.

require_relative "lib"
require "open3"
require "tmpdir"

ipa = ARGV[0]
if ipa.nil?
  out, st = Open3.capture2("node", File.join(Release::ROOT, "scripts/dist-builds.mjs"), "latest", "Speechworks", "ipa")
  Release.fail!("no .ipa given and none in dist/. Pass a path.") unless st.success?
  ipa = out.strip
end
ipa = File.expand_path(ipa)
Release.fail!("not an .ipa file: #{ipa}") unless File.file?(ipa) && ipa.end_with?(".ipa")

def plist_value(plist, key)
  out, st = Open3.capture2("plutil", "-extract", key, "raw", "-o", "-", plist)
  st.success? ? out.strip : nil
end

bundle_id = version = build = nil
Dir.mktmpdir do |dir|
  _o, e, st = Open3.capture3("unzip", "-o", "-q", ipa, "Payload/*.app/Info.plist", "-d", dir)
  Release.fail!("could not read Info.plist from the .ipa: #{e}") unless st.success?
  plist = Dir.glob(File.join(dir, "Payload/*.app/Info.plist")).first
  bundle_id = plist_value(plist, "CFBundleIdentifier")
  version = plist_value(plist, "CFBundleShortVersionString")
  build = plist_value(plist, "CFBundleVersion")
end
Release.fail!("bundle id is #{bundle_id.inspect}, expected com.speechworks.app") unless bundle_id == "com.speechworks.app"

# Apple refuses a build number it already has; say so before uploading.
existing = Release.asc_get("/v1/builds", "filter[app]" => Release::ASC_APP_ID, "filter[version]" => build, "limit" => "1")
Release.fail!("build #{build} is already in App Store Connect. Bump the build number.") unless existing["data"].empty?

puts "File:     #{ipa} (#{(File.size(ipa) / 1_048_576.0).round(1)} MB)"
puts "App:      #{bundle_id}, version #{version}, build #{build}"
puts "Key:      App Store Connect API key #{Release.asc_key_id}"

Release.confirm!(
  ["Upload Speechworks #{version} (#{build}) to App Store Connect / TestFlight.",
   "It will NOT be attached to a version, submitted for review, or released."],
  "upload ios #{version} (#{build})"
)

key = Release.asc_key_path
unless File.basename(key) == "AuthKey_#{Release.asc_key_id}.p8"
  Release.fail!("altool needs the key file named AuthKey_#{Release.asc_key_id}.p8, got #{File.basename(key)}")
end
env = { "API_PRIVATE_KEYS_DIR" => File.dirname(key) }
ok = system(env, "xcrun", "altool", "--upload-app", "-f", ipa, "-t", "ios",
            "--apiKey", Release.asc_key_id, "--apiIssuer", Release.asc_issuer_id)
Release.fail!("altool upload failed (see output above)") unless ok
puts
puts "Uploaded. Apple processes the build in about 5 to 30 minutes."
puts "Check with: ruby scripts/release/status.rb ios"

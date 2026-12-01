#!/usr/bin/env ruby
# Upload an .aab to Google Play as a DRAFT release on one track.
#
#   ruby scripts/release/play-upload.rb [path/to/app.aab] [--track internal|alpha|beta|production]
#
# With no path it takes the latest dist/sw-fe-m-*.aab. The default track is
# internal.
#
# How it keeps the release safe:
#   1. Uploads the bundle into a TEMPORARY edit. Until the edit is committed,
#      Google saves nothing: no new bundle, no track change.
#   2. Adds a release with status "draft". A draft is not rolled out to anyone
#      and is not reviewed. Every release already on the track is kept as it
#      was. If the track already has a draft, it stops.
#   3. Asks Google to validate the edit.
#   4. Shows the version code and asks you to type a confirmation phrase in the
#      terminal. Anything else, or no terminal, deletes the edit.
#   5. Commits with changesNotSentForReview=true, so nothing goes to review.
#      If Google refuses that flag, it deletes the edit and stops instead of
#      sending anything for review.
#
# To roll the draft out or send it for review, use Play Console.

require_relative "lib"
require "open3"

TRACKS = %w[internal alpha beta production].freeze

args = ARGV.dup
track = "internal"
if (i = args.index("--track"))
  track = args[i + 1].to_s
  args.slice!(i, 2)
end
Release.fail!("--track must be one of: #{TRACKS.join(', ')}") unless TRACKS.include?(track)
Release.fail!("usage: play-upload.rb [file.aab] [--track #{TRACKS.join('|')}]") if args.size > 1

aab = args[0]
if aab.nil?
  out, st = Open3.capture2("node", File.join(Release::ROOT, "scripts/dist-builds.mjs"), "latest", "sw-fe-m", "aab")
  Release.fail!("no .aab given and none in dist/. Pass a path.") unless st.success?
  aab = out.strip
end
aab = File.expand_path(aab)
Release.fail!("not an .aab file: #{aab}") unless File.file?(aab) && aab.end_with?(".aab")

base = Release::PLAY_BASE
token = Release.play_token

puts "File:  #{aab} (#{(File.size(aab) / 1_048_576.0).round(1)} MB)"
puts "App:   #{Release::PLAY_PACKAGE}, track #{track}"
puts "Uploading into a temporary edit. Nothing is saved unless you confirm."

edit = Release.play_open_edit
committed = false
begin
  res = Release.http(:post, "#{Release::PLAY_UPLOAD_BASE}/edits/#{edit}/bundles?uploadType=media",
                     token: token, body: File.binread(aab), content_type: "application/octet-stream")
  Release.fail!("bundle upload refused: HTTP #{res.code}: #{Release.api_error(res)}") unless res.code == "200"
  code = JSON.parse(res.body)["versionCode"]
  puts "Google read version code #{code} from the bundle."

  res = Release.http(:get, "#{base}/edits/#{edit}/tracks/#{track}", token: token)
  # Read the track exactly; on any error stop, so existing releases are never dropped.
  current =
    case res.code
    when "200" then JSON.parse(res.body)["releases"] || []
    when "404" then []
    else Release.fail!("could not read track #{track}: HTTP #{res.code}: #{Release.api_error(res)}")
    end
  if current.any? { |r| r["status"] == "draft" }
    Release.fail!("track #{track} already has a draft release. Finish or delete it in Play Console first.")
  end

  releases = current + [{ "versionCodes" => [code.to_s], "status" => "draft" }]
  res = Release.http(:put, "#{base}/edits/#{edit}/tracks/#{track}", token: token,
                     body: JSON.generate({ "track" => track, "releases" => releases }))
  Release.fail!("track update refused: HTTP #{res.code}: #{Release.api_error(res)}") unless res.code == "200"

  res = Release.http(:post, "#{base}/edits/#{edit}:validate", token: token)
  Release.fail!("Google did not validate the edit: HTTP #{res.code}: #{Release.api_error(res)}") unless res.code == "200"

  kept = current.empty? ? ["(none)"] : current.map { |r| Release.describe_release(r) }
  Release.confirm!(
    ["Add version code #{code} to the #{track} track as a DRAFT release (not rolled out, not reviewed).",
     "Releases already on #{track}, kept as they are: #{kept.join(' | ')}",
     "Commit uses changesNotSentForReview=true, so nothing is sent for review."],
    "draft android #{code} to #{track}"
  )

  res = Release.http(:post, "#{base}/edits/#{edit}:commit?changesNotSentForReview=true", token: token)
  unless res.code == "200"
    Release.fail!("commit refused, nothing was saved: HTTP #{res.code}: #{Release.api_error(res)}\n" \
                  "If Google says the flag must not be set, finish this release in Play Console instead.")
  end
  committed = true
  puts
  puts "Saved: version code #{code} is a DRAFT on #{track}. Nothing was rolled out or sent for review."
  puts "Check with: ruby scripts/release/status.rb android"
ensure
  Release.play_delete_edit(edit) unless committed
end

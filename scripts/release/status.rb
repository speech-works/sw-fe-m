#!/usr/bin/env ruby
# Read-only status of both stores. Changes nothing.
#
#   ruby scripts/release/status.rb            # both stores
#   ruby scripts/release/status.rb ios        # App Store Connect only
#   ruby scripts/release/status.rb android    # Google Play only
#
# iOS: App Store versions and their state, review submissions, latest builds.
# Android: every track and its releases. Google's API does not show review
# status; check Publishing overview in Play Console for that.

require_relative "lib"

which = (ARGV[0] || "all").downcase
Release.fail!("usage: status.rb [all|ios|android]") unless %w[all ios android].include?(which)

def ios_status
  app = Release::ASC_APP_ID
  puts "== App Store Connect (app #{app})"

  versions = Release.asc_get("/v1/apps/#{app}/appStoreVersions", "limit" => "3", "include" => "build")
  builds_by_id = (versions["included"] || []).select { |i| i["type"] == "builds" }.to_h { |b| [b["id"], b] }
  puts "-- Versions (newest first)"
  versions["data"].each do |v|
    a = v["attributes"]
    build_id = v.dig("relationships", "build", "data", "id")
    build = build_id && builds_by_id[build_id] ? "build #{builds_by_id[build_id]['attributes']['version']}" : "no build attached"
    state = a["appVersionState"] || a["appStoreState"]
    puts "   #{a['versionString']}  #{state}  release=#{a['releaseType']}  #{build}"
  end

  subs = Release.asc_get("/v1/reviewSubmissions", "filter[app]" => app, "limit" => "10")
  puts "-- Review submissions (newest first)"
  list = subs["data"].sort_by { |s| s.dig("attributes", "submittedDate").to_s }.reverse.first(3)
  puts "   (none)" if list.empty?
  list.each do |s|
    a = s["attributes"]
    puts "   #{a['submittedDate'] || 'not submitted'}  #{a['state']}  #{a['platform']}"
  end

  builds = Release.asc_get("/v1/builds", "filter[app]" => app, "sort" => "-uploadedDate", "limit" => "5",
                                         "include" => "preReleaseVersion")
  pre = (builds["included"] || []).select { |i| i["type"] == "preReleaseVersions" }.to_h { |p| [p["id"], p] }
  puts "-- Latest uploaded builds"
  builds["data"].each do |b|
    a = b["attributes"]
    pid = b.dig("relationships", "preReleaseVersion", "data", "id")
    ver = pid && pre[pid] ? pre[pid]["attributes"]["version"] : "?"
    expired = a["expired"] ? "  EXPIRED" : ""
    puts "   #{ver} (#{a['version']})  #{a['processingState']}  uploaded #{a['uploadedDate']}#{expired}"
  end
end

def android_status
  puts "== Google Play (#{Release::PLAY_PACKAGE})"
  Release.with_temp_edit do |edit|
    Release.play_tracks(edit).each do |t|
      rel = t["releases"] || []
      puts "   #{t['track']}: #{rel.empty? ? '(no releases)' : rel.map { |r| Release.describe_release(r) }.join(' | ')}"
    end
  end
  puts "   (read through a temporary edit that was deleted, not committed)"
end

ios_status if %w[all ios].include?(which)
puts if which == "all"
android_status if %w[all android].include?(which)

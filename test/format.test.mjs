import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  capTotalTracks,
  encodeTrack,
  formatBytes,
  formatDuration,
  resolveFilenameTemplate,
  sanitizeFilename
} from '../dist/utils/format.js'

describe('utils/format', () => {
  it('sanitizes illegal filename characters and leading/trailing dots', () => {
    assert.equal(sanitizeFilename('..My: Video / "Test"?*..'), 'My_ Video _ _Test___')
    assert.equal(sanitizeFilename('   '), 'video')
    assert.equal(sanitizeFilename('', 'fallback'), 'fallback')
    assert.equal(sanitizeFilename('a'.repeat(250)).length, 180)
  })

  it('resolves filename templates with extension deduplication', () => {
    const out = resolveFilenameTemplate('{author} - {title} [{id}]', {
      title: 'Hello: World',
      id: 'abc123',
      author: 'Ytora',
      quality: '1080p',
      ext: '.mp4'
    })
    assert.equal(out, 'Ytora - Hello_ World [abc123].mp4')

    const withExt = resolveFilenameTemplate('{title}.{ext}', {
      title: 'Clip',
      id: 'xyz',
      author: 'Me',
      ext: 'webm'
    })
    assert.equal(withExt, 'Clip.webm')

    const defaulted = resolveFilenameTemplate(undefined, {
      title: 'Demo',
      id: 'jNQXAC9IVRw',
      author: 'jawed',
      ext: 'mp4'
    })
    assert.equal(defaulted, 'Demo [jNQXAC9IVRw].mp4')
  })

  it('formats byte sizes across units', () => {
    assert.equal(formatBytes(null), '?')
    assert.equal(formatBytes(undefined), '?')
    assert.equal(formatBytes(512), '512 B')
    assert.equal(formatBytes(1024), '1.00 KiB')
    assert.equal(formatBytes(1024 * 1024 * 12.5), '12.5 MiB')
    assert.equal(formatBytes(1024 * 1024 * 250), '250 MiB')
  })

  it('formats durations as m:ss or h:mm:ss', () => {
    assert.equal(formatDuration(0), '0:00')
    assert.equal(formatDuration(-5000), '0:00')
    assert.equal(formatDuration(65_000), '1:05')
    assert.equal(formatDuration(3_725_000), '1:02:05')
  })

  it('caps total tracks only when max is a positive finite number', () => {
    assert.equal(capTotalTracks(10, 4), 4)
    assert.equal(capTotalTracks(10, 20), 10)
    assert.equal(capTotalTracks(10, 0), 10)
    assert.equal(capTotalTracks(10, null), 10)
    assert.equal(capTotalTracks(10, Number.POSITIVE_INFINITY), 10)
  })

  it('encodes a track to a non-empty base64 Lavalink payload', () => {
    const encoded = encodeTrack({
      title: 'Me at the zoo',
      author: 'jawed',
      length: 19_000,
      identifier: 'jNQXAC9IVRw',
      isStream: false,
      uri: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
      sourceName: 'youtube',
      position: 0
    })
    assert.equal(typeof encoded, 'string')
    assert.ok(encoded.length > 20)
    const buf = Buffer.from(encoded, 'base64')
    assert.ok(buf.length > 4)
    const messageLen = buf.readInt32BE(0) & 0x3fffffff
    assert.equal(messageLen, buf.length - 4)
  })
})

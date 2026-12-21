import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  extractCodecsFromMime,
  extractContainerFromMime,
  matchesCodecPref,
  parseContentLengthValue,
  parseQualityHeight,
  summarizeFormat
} from '../dist/clients/formatSelector.js'

describe('clients/formatSelector', () => {
  it('parses video quality height labels', () => {
    assert.equal(parseQualityHeight('best'), null)
    assert.equal(parseQualityHeight(undefined), null)
    assert.equal(parseQualityHeight('1080p'), 1080)
    assert.equal(parseQualityHeight('720'), 720)
    assert.equal(parseQualityHeight('2160P'), 2160)
    assert.equal(parseQualityHeight('invalid'), null)
  })

  it('extracts container and codecs from MIME strings', () => {
    const mime = 'video/webm; codecs="vp09.00.40.08"'
    assert.equal(extractContainerFromMime(mime), 'webm')
    assert.equal(extractCodecsFromMime(mime), 'vp09.00.40.08')
    assert.equal(extractContainerFromMime(undefined), 'unknown')
    assert.equal(extractCodecsFromMime('video/mp4'), '')
  })

  it('matches codec preferences accurately', () => {
    const h264 = 'video/mp4; codecs="avc1.640028"'
    const vp9 = 'video/webm; codecs="vp09.00.40.08"'
    const av1 = 'video/mp4; codecs="av01.0.08M.08"'

    assert.equal(matchesCodecPref(h264, 'any'), true)
    assert.equal(matchesCodecPref(h264, 'h264'), true)
    assert.equal(matchesCodecPref(h264, 'vp9'), false)
    assert.equal(matchesCodecPref(vp9, 'vp9'), true)
    assert.equal(matchesCodecPref(av1, 'av1'), true)
    assert.equal(matchesCodecPref(av1, 'h264'), false)
  })

  it('parses content length values safely', () => {
    assert.equal(parseContentLengthValue(12345), 12345)
    assert.equal(parseContentLengthValue('987654'), 987654)
    assert.equal(parseContentLengthValue('0'), null)
    assert.equal(parseContentLengthValue('abc'), null)
    assert.equal(parseContentLengthValue(null), null)
  })

  it('summarizes audio, progressive, and adaptive video formats', () => {
    const audio = summarizeFormat({
      itag: 251,
      mimeType: 'audio/webm; codecs="opus"',
      bitrate: 160_000,
      contentLength: '42000',
      url: 'https://example.com/audio'
    })
    assert.equal(audio.kind, 'audio-only')
    assert.equal(audio.container, 'webm')
    assert.equal(audio.codecs, 'opus')
    assert.equal(audio.contentLength, 42000)
    assert.equal(audio.hasDirectUrl, true)
    assert.equal(audio.isCiphered, false)

    const prog = summarizeFormat({
      itag: 18,
      mimeType: 'video/mp4; codecs="avc1.42001E, mp4a.40.2"',
      isAdaptive: false,
      signatureCipher: 's=abc'
    })
    assert.equal(prog.kind, 'progressive')
    assert.equal(prog.isCiphered, true)
    assert.equal(prog.hasDirectUrl, false)
  })
})

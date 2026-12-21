import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  parseAttributes,
  parseByteRange,
  parsePlaylist
} from '../dist/hls/playlistParser.js'

describe('hls/playlistParser', () => {
  it('throws on invalid playlist content', () => {
    assert.throws(() => parsePlaylist('not a playlist', 'https://example.com/'))
  })

  it('parses a master playlist sorted by bandwidth descending', () => {
    const content = [
      '#EXTM3U',
      '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio-high",URI="audio.m3u8"',
      '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2",AUDIO="audio-high"',
      'low/index.m3u8',
      '#EXT-X-STREAM-INF:BANDWIDTH=4500000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2",AUDIO="audio-high"',
      'high/index.m3u8'
    ].join('\n')

    const parsed = parsePlaylist(content, 'https://cdn.example.com/master.m3u8')
    assert.equal(parsed.isMaster, true)
    assert.equal(parsed.variants.length, 2)
    assert.equal(parsed.variants[0].bandwidth, 4500000)
    assert.equal(parsed.variants[0].width, 1920)
    assert.equal(parsed.variants[0].height, 1080)
    assert.equal(parsed.variants[0].url, 'https://cdn.example.com/high/index.m3u8')
    assert.equal(parsed.variants[1].url, 'https://cdn.example.com/low/index.m3u8')
    assert.equal(parsed.audioGroups['audio-high'].length, 1)
    assert.equal(
      parsed.audioGroups['audio-high'][0].uri,
      'https://cdn.example.com/audio.m3u8'
    )
  })

  it('parses a VOD media playlist with map, key, discontinuity, and byte ranges', () => {
    const content = [
      '#EXTM3U',
      '#EXT-X-TARGETDURATION:6',
      '#EXT-X-MEDIA-SEQUENCE:10',
      '#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x00000000000000000000000000000001',
      '#EXT-X-MAP:URI="init.mp4",BYTERANGE="512@0"',
      '#EXTINF:6.000,',
      '#EXT-X-BYTERANGE:1024@512',
      'seg1.mp4',
      '#EXT-X-DISCONTINUITY',
      '#EXTINF:4.500,',
      'seg2.mp4',
      '#EXT-X-ENDLIST'
    ].join('\n')

    const parsed = parsePlaylist(content, 'https://cdn.example.com/live/media.m3u8')
    assert.equal(parsed.isMaster, false)
    assert.equal(parsed.isLive, false)
    assert.equal(parsed.mediaSequence, 10)
    assert.equal(parsed.targetDuration, 6)
    assert.equal(parsed.segments.length, 2)

    const [s1, s2] = parsed.segments
    assert.equal(s1.url, 'https://cdn.example.com/live/seg1.mp4')
    assert.equal(s1.sequence, 10)
    assert.equal(s1.duration, 6)
    assert.deepEqual(s1.byteRange, { length: 1024, offset: 512 })
    assert.equal(s1.discontinuity, false)
    assert.equal(s1.map?.uri, 'https://cdn.example.com/live/init.mp4')
    assert.deepEqual(s1.map?.byteRange, { length: 512, offset: 0 })
    assert.equal(s1.key?.uri, 'https://cdn.example.com/live/key.bin')
    assert.equal(Buffer.isBuffer(s1.key?.iv), true)

    assert.equal(s2.url, 'https://cdn.example.com/live/seg2.mp4')
    assert.equal(s2.sequence, 11)
    assert.equal(s2.duration, 4.5)
    assert.equal(s2.discontinuity, true)
  })

  it('computes sequential byte ranges when offset is omitted', () => {
    const first = parseByteRange('#EXT-X-BYTERANGE:500@100', null)
    const second = parseByteRange('#EXT-X-BYTERANGE:250', first)
    assert.deepEqual(first, { length: 500, offset: 100 })
    assert.deepEqual(second, { length: 250, offset: 600 })
  })

  it('parses attributes with absolute URI resolution', () => {
    const attrs = parseAttributes(
      '#EXT-X-KEY:METHOD=AES-128,URI="../keys/k1.bin"',
      'https://cdn.example.com/sub/index.m3u8'
    )
    assert.equal(attrs.method, 'AES-128')
    assert.equal(attrs.uri, 'https://cdn.example.com/keys/k1.bin')
  })
})

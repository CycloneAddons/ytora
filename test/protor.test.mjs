import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  FormatId,
  MediaHeader,
  ProtoReader,
  ProtoWriter,
  SabrError,
  SabrRedirect,
  StreamProtectionStatus,
  TimeRange,
  base64ToU8,
  concatenateChunks
} from '../dist/sabr/protor.js'

describe('sabr/protor', () => {
  it('round-trips FormatId messages', () => {
    const w = FormatId.encode(
      { itag: 251, lastModified: '1700000000000000', xtags: 'acont=original' },
      new ProtoWriter()
    )
    const bytes = w.finish()
    const decoded = FormatId.decode(new ProtoReader(bytes), bytes.length)
    assert.deepEqual(decoded, {
      itag: 251,
      lastModified: '1700000000000000',
      xtags: 'acont=original'
    })
  })

  it('round-trips TimeRange messages', () => {
    const w = TimeRange.encode(
      { startTicks: '1000', durationTicks: '5000', timescale: 1000 },
      new ProtoWriter()
    )
    const bytes = w.finish()
    const decoded = TimeRange.decode(new ProtoReader(bytes), bytes.length)
    assert.deepEqual(decoded, {
      startTicks: '1000',
      durationTicks: '5000',
      timescale: 1000
    })
  })

  it('decodes MediaHeader with nested FormatId and TimeRange', () => {
    const w = new ProtoWriter()
    w.writeInt32(1, 7)
    w.writeBool(8, true)
    w.writeInt32(9, 3)
    w.writeInt64(11, 2000)
    w.writeInt64(12, 5000)
    w.writeMessage(13, FormatId.encode({ itag: 137 }, new ProtoWriter()))
    w.writeInt64(14, 65536)
    w.writeMessage(
      15,
      TimeRange.encode(
        { startTicks: '2000', durationTicks: '5000', timescale: 1000 },
        new ProtoWriter()
      )
    )
    const bytes = w.finish()
    const header = MediaHeader.decode(new ProtoReader(bytes), bytes.length)
    assert.equal(header.headerId, 7)
    assert.equal(header.itag, 137)
    assert.equal(header.isInitSeg, true)
    assert.equal(header.sequenceNumber, 3)
    assert.equal(header.startMs, '2000')
    assert.equal(header.durationMs, '5000')
    assert.equal(header.contentLength, '65536')
    assert.deepEqual(header.timeRange, {
      startTicks: '2000',
      durationTicks: '5000',
      timescale: 1000
    })
  })

  it('decodes SabrRedirect, SabrError, and StreamProtectionStatus', () => {
    const rWriter = new ProtoWriter()
    rWriter.writeString(1, 'https://rr1.example.com/videoplayback')
    const rBytes = rWriter.finish()
    assert.equal(
      SabrRedirect.decode(new ProtoReader(rBytes), rBytes.length).url,
      'https://rr1.example.com/videoplayback'
    )

    const eWriter = new ProtoWriter()
    eWriter.writeString(1, 'INVALID_REQUEST')
    eWriter.writeInt32(2, 400)
    const eBytes = eWriter.finish()
    assert.deepEqual(SabrError.decode(new ProtoReader(eBytes), eBytes.length), {
      type: 'INVALID_REQUEST',
      code: 400
    })

    const sWriter = new ProtoWriter()
    sWriter.writeInt32(1, 2)
    const sBytes = sWriter.finish()
    assert.equal(
      StreamProtectionStatus.decode(new ProtoReader(sBytes), sBytes.length)
        .status,
      2
    )
  })

  it('decodes URL-safe unpadded base64 and concatenates Uint8Array chunks', () => {
    const u8 = base64ToU8('aGVsbG8td29ybGQ')
    assert.equal(u8 instanceof Uint8Array, true)
    const merged = concatenateChunks([
      new Uint8Array([1, 2]),
      new Uint8Array([]),
      new Uint8Array([3, 4, 5])
    ])
    assert.deepEqual([...merged], [1, 2, 3, 4, 5])
  })
})

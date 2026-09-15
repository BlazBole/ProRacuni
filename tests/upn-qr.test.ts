import assert from "node:assert/strict";
import test from "node:test";
import { BitMatrix, Decoder } from "@nuintun/qrcode";
import { encodeUpnQrPayload } from "../src/domain/payments/upn-qr";

test("encodes and decodes Slovenian UPN characters with ISO-8859-2 ECI", () => {
  const payload = "UPNQR\nČŠŽ\nPlačilo računa\n";
  const encoded = encodeUpnQrPayload(payload);
  const matrix = new BitMatrix(encoded.size);
  for (let y = 0; y < encoded.size; y += 1) {
    for (let x = 0; x < encoded.size; x += 1) {
      if (encoded.get(x, y)) matrix.set(x, y);
    }
  }
  assert.equal(new Decoder().decode(matrix).content, payload);
});

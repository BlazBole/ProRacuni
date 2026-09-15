import iconv from "iconv-lite";
import { Byte, Charset, Encoder, type Encoded } from "@nuintun/qrcode";

export function encodeUpnQrPayload(payload: string): Encoded {
  const encoder = new Encoder({
    level: "M",
    encode: (content, charset) => new Uint8Array(iconv.encode(content, charset.label)),
  });
  return encoder.encode(new Byte(payload, Charset.ISO_8859_2));
}

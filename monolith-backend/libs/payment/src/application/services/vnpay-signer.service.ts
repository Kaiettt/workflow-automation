import * as crypto from 'crypto';

export class VNPaySigner {
  static sign(
    params: Record<string, string | number>,
    hashSecret: string,
  ): string {
    const canonical = this.buildCanonicalQuery(params);
    return crypto
      .createHmac('sha512', hashSecret)
      .update(Buffer.from(canonical, 'utf-8'))
      .digest('hex');
  }

  static verify(
    params: Record<string, string | number>,
    receivedHash: string,
    hashSecret: string,
  ): boolean {
    const filtered = this.filterSignatureParams(params);
    const calculatedHash = this.sign(filtered, hashSecret);
    return calculatedHash.toLowerCase() === (receivedHash || '').toLowerCase();
  }

  private static filterSignatureParams(
    params: Record<string, string | number>,
  ): Record<string, string | number> {
    return Object.fromEntries(
      Object.entries(params).filter(
        ([key, value]) =>
          key !== 'vnp_SecureHash' &&
          key !== 'vnp_SecureHashType' &&
          value !== null &&
          value !== undefined &&
          value !== '',
      ),
    );
  }

  static buildCanonicalQuery(params: Record<string, string | number>): string {
    const sortedKeys = this.getCanonicalKeys(params);
    const parts = sortedKeys.map((key) =>
      this.encodeQueryParameter(key, params[key]),
    );
    return parts.join('&');
  }

  private static getCanonicalKeys(
    params: Record<string, string | number>,
  ): string[] {
    return Object.keys(params)
      .filter(
        (key) =>
          params[key] !== null &&
          params[key] !== undefined &&
          params[key] !== '',
      )
      .sort();
  }

  private static encodeQueryParameter(
    key: string,
    value: string | number,
  ): string {
    return `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`;
  }
}

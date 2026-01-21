/**
 * Encryption Service
 * Handles hybrid encryption (AES-256 + RSA) for emails
 * 
 * Strategy: Hybrid Encryption (Option A)
 * 1. Generate random AES-256 key for each email
 * 2. Encrypt email body with AES key
 * 3. Encrypt AES key with recipient's RSA public key
 * 4. Store both encrypted body + encrypted key
 */

import crypto from "crypto";

const AES_ALGORITHM = "aes-256-gcm";
const AES_KEY_SIZE = 32; // 256 bits
const IV_SIZE = 16; // 128 bits
const AUTH_TAG_SIZE = 16; // 128 bits

/**
 * Generate a random AES-256 key
 */
export const generateAESKey = (): Buffer => {
  return crypto.randomBytes(AES_KEY_SIZE);
};

/**
 * Encrypt data with AES-256-GCM
 * @param data Plaintext data to encrypt
 * @param key AES key (32 bytes)
 * @returns Object with encrypted data, IV, and auth tag
 */
export const encryptWithAES = (
  data: string,
  key: Buffer
): { encrypted: string; iv: string; authTag: string } => {
  const iv = crypto.randomBytes(IV_SIZE);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv);

  let encrypted = cipher.update(data, "utf8", "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag().toString("hex");

  return {
    encrypted,
    iv: iv.toString("hex"),
    authTag,
  };
};

/**
 * Decrypt data with AES-256-GCM
 * @param encrypted Encrypted hex string
 * @param key AES key (32 bytes)
 * @param iv Initialization vector (hex string)
 * @param authTag Authentication tag (hex string)
 * @returns Decrypted plaintext
 */
export const decryptWithAES = (
  encrypted: string,
  key: Buffer,
  iv: string,
  authTag: string
): string => {
  const decipher = crypto.createDecipheriv(
    AES_ALGORITHM,
    key,
    Buffer.from(iv, "hex")
  );

  decipher.setAuthTag(Buffer.from(authTag, "hex"));

  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
};

/**
 * Encrypt AES key with RSA public key
 * @param aesKey AES key to encrypt
 * @param publicKey RSA public key (PEM format)
 * @returns Encrypted key (base64)
 */
export const encryptAESKeyWithRSA = (
  aesKey: Buffer,
  publicKey: string
): string => {
  const encrypted = crypto.publicEncrypt(
    {
      key: publicKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: "sha256",
    },
    aesKey
  );

  return encrypted.toString("base64");
};

/**
 * Decrypt AES key with RSA private key
 * @param encryptedKey Encrypted AES key (base64)
 * @param privateKey RSA private key (PEM format)
 * @returns Decrypted AES key
 */
export const decryptAESKeyWithRSA = (
  encryptedKey: string,
  privateKey: string
): Buffer => {
  const decrypted = crypto.privateDecrypt(
    {
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: "sha256",
    },
    Buffer.from(encryptedKey, "base64")
  );

  return decrypted;
};

/**
 * Validate RSA public key format
 */
export const validatePublicKey = (publicKey: string): boolean => {
  try {
    // Check if it's a valid PEM format
    if (
      !publicKey.includes("-----BEGIN") ||
      !publicKey.includes("-----END")
    ) {
      return false;
    }

    // Try to create a key object
    crypto.createPublicKey(publicKey);
    return true;
  } catch {
    return false;
  }
};

/**
 * Extract key ID from public key (for tracking)
 */
export const getKeyId = (publicKey: string): string => {
  try {
    const key = crypto.createPublicKey(publicKey);
    // Use a hash of the key as ID
    return crypto
      .createHash("sha256")
      .update(key.export({ type: "spki", format: "pem" }))
      .digest("hex")
      .substring(0, 16);
  } catch {
    return crypto.randomBytes(8).toString("hex");
  }
};

/**
 * Makes the app's signing key from the SIGNING_PASSWORD secret, so there is no key file to lose or leak.
 * The same password always gives the same key, and Android only installs an update signed with the key of
 * the version already on the phone.
 *
 * node key.mjs <folder>   writes key.pem to the folder. If certificate.crt is there too, checks they match.
 */
import { createECDH, createPrivateKey, scryptSync, X509Certificate } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const fail = (title, text) => {
  console.log(`::error title=${title}::${text}`)
  process.exit(1)
}

const folder = process.argv[2]
const password = (process.env.SIGNING_PASSWORD ?? '').replace(/\s/g, '')
if (password.length < 20 || /[^!-~]/.test(password)) {
  fail(
    'Password not usable',
    'Add a repository secret called SIGNING_PASSWORD with at least 20 English letters, numbers or symbols.',
  )
}

// Never change anything below: it would make a different key.
const P256_ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n
const seed = scryptSync(password, 'carousel-studio android signing key 1', 48, {
  N: 2 ** 17,
  r: 8,
  p: 1,
  maxmem: 2 ** 28,
})
const secret = (BigInt(`0x${seed.toString('hex')}`) % (P256_ORDER - 1n)) + 1n
const d = Buffer.from(secret.toString(16).padStart(64, '0'), 'hex')
const curve = createECDH('prime256v1')
curve.setPrivateKey(d)
const point = curve.getPublicKey()
const key = createPrivateKey({
  format: 'jwk',
  key: {
    kty: 'EC',
    crv: 'P-256',
    d: d.toString('base64url'),
    x: point.subarray(1, 33).toString('base64url'),
    y: point.subarray(33).toString('base64url'),
  },
})

const certificate = join(folder, 'certificate.crt')
if (
  existsSync(certificate) &&
  !new X509Certificate(readFileSync(certificate)).checkPrivateKey(key)
) {
  fail(
    'Different password',
    'SIGNING_PASSWORD has changed, so phones would refuse this version. Set it back to the first one.',
  )
}
writeFileSync(join(folder, 'key.pem'), key.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })

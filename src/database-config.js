'use strict';

// Supabase signs its database certificates with its own authority, which
// Node.js does not know. Including the public root certificate lets the app
// check it is really talking to Supabase. "Supabase Root 2021 CA", valid to
// April 2031; also under Database Settings > SSL Configuration in Supabase.
const SUPABASE_CA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;

function parse(connectionString) {
  try {
    const url = new URL(connectionString);
    return /^postgres(ql)?:$/.test(url.protocol) && url.hostname ? url : null;
  } catch {
    return null;
  }
}

// Returns a description of what is wrong with DATABASE_URL, or null.
// Never includes the value itself, because it contains the password.
function databaseUrlProblem(connectionString) {
  if (!connectionString) return 'DATABASE_URL is not set.';
  if (/\[[^\]]*PASSWORD[^\]]*\]/i.test(connectionString)) {
    return 'DATABASE_URL still contains the [YOUR-PASSWORD] placeholder. Replace it, including the brackets.';
  }
  const url = parse(connectionString);
  if (!url) {
    return 'DATABASE_URL is not a valid postgresql:// address. If the password has symbols, use one with only letters and numbers.';
  }
  if (/^db\..+\.supabase\.co$/.test(url.hostname)) {
    return 'DATABASE_URL is the Supabase "Direct connection", which Vercel cannot reach. Use the "Transaction pooler" one.';
  }
  return null;
}

function poolConfig(connectionString) {
  const url = parse(connectionString);
  if (!url || !url.hostname.endsWith('.supabase.com')) return { connectionString };
  // Settings in the address, such as sslmode, would override the ssl option.
  url.search = '';
  return { connectionString: url.href, ssl: { ca: SUPABASE_CA, rejectUnauthorized: true } };
}

module.exports = { databaseUrlProblem, poolConfig };

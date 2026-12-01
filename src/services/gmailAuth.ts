import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Least-privilege scope: only send email via Gmail API
provider.addScope('https://www.googleapis.com/auth/gmail.send');
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Strictly in-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initGmailAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthNeedsSignIn?: (user: User | null) => void,
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onAuthNeedsSignIn?.(user);
    }
  });
};

export const signInWithGoogleForGmail = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('No se obtuvo token de acceso de Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getCachedGmailAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logoutGmailAuth = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

function encodeSubjectUtf8(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function wrapBase64(b64: string, lineLen = 76): string {
  const chunks: string[] = [];
  for (let i = 0; i < b64.length; i += lineLen) {
    chunks.push(b64.slice(i, i + lineLen));
  }
  return chunks.join('\r\n');
}

export interface SendEmailParams {
  toEmail: string;
  ccEmail: string;
  subject: string;
  htmlBody: string;
  pdfFileName: string;
  pdfBase64: string;
}

export async function sendReportEmailViaGmailApi(
  params: SendEmailParams,
): Promise<{ id: string }> {
  const accessToken = getCachedGmailAccessToken();
  if (!accessToken) {
    throw new Error('AUTH_REQUIRED');
  }

  const boundary = `cvsigns_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const mimeLines = [
    `To: ${params.toEmail}`,
    `Cc: ${params.ccEmail}`,
    `Subject: ${encodeSubjectUtf8(params.subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.htmlBody,
    '',
    `--${boundary}`,
    `Content-Type: application/pdf; name="${params.pdfFileName}"`,
    `Content-Disposition: attachment; filename="${params.pdfFileName}"`,
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(params.pdfBase64),
    '',
    `--${boundary}--`,
  ];

  const rawMessage = toBase64Url(mimeLines.join('\r\n'));

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawMessage }),
    },
  );

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Error Gmail API (${response.status}): ${errBody.slice(0, 200)}`);
  }

  return (await response.json()) as { id: string };
}

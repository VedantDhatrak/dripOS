import type { OtpPurpose } from '@dripos/shared';

interface OtpEmailParams {
  recipientName?: string;
  otp: string;
  purpose: OtpPurpose;
  copyUrl?: string;
  expiresMinutes?: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildOtpEmailContent({
  recipientName,
  otp,
  purpose,
  copyUrl,
  expiresMinutes = 10,
}: OtpEmailParams): { subject: string; html: string; text: string } {
  const isSignup = purpose === 'signup';
  const subject = isSignup
    ? `${otp} is your DripOS verification code`
    : `${otp} is your DripOS password reset code`;

  const eyebrow = isSignup ? 'VERIFY YOUR ACCOUNT' : 'PASSWORD RESET';
  const headline = isSignup
    ? 'Welcome to DripOS.'
    : 'Reset your DripOS password.';
  const greeting = recipientName ? `Hey ${escapeHtml(recipientName)},` : 'Hey there,';
  const bodyCopy = isSignup
    ? 'Use the 6-digit verification code below to activate your personal AI wardrobe.'
    : 'Use the 6-digit code below to set a new password for your DripOS account. If you did not request this, you can safely ignore this email.';

  const digitsHtml = otp
    .split('')
    .map(
      (digit) =>
        `<span style="display:inline-block;width:42px;height:52px;line-height:52px;margin:0 4px;border-radius:12px;background:#0B1020;border:1px solid #2A3B6E;color:#F8FAFC;font-size:24px;font-weight:800;letter-spacing:0;text-align:center;font-family:'Space Grotesk',Arial,sans-serif;">${escapeHtml(digit)}</span>`
    )
    .join('');

  const copyButtonHtml = copyUrl
    ? `
      <tr>
        <td align="center" style="padding:18px 0 8px 0;">
          <a href="${escapeHtml(copyUrl)}" target="_blank" style="display:inline-block;background:#173FAD;border:1px solid #4E73E3;color:#F8FAFC;text-decoration:none;font-size:14px;font-weight:700;padding:13px 28px;border-radius:999px;font-family:'Plus Jakarta Sans',Arial,sans-serif;">
            Copy OTP Code
          </a>
        </td>
      </tr>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#050505;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#0E1322;border:1px solid #1E2947;border-radius:24px;overflow:hidden;">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#173FAD,#4E73E3,#173FAD);"></td>
          </tr>
          <tr>
            <td style="padding:32px 28px 28px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;background:#13214A;border:1px solid #2A479C;color:#89A6FF;font-size:11px;font-weight:700;letter-spacing:1.4px;padding:6px 12px;border-radius:999px;">
                      ${eyebrow}
                    </span>
                  </td>
                  <td align="right" style="color:#F8FAFC;font-size:16px;font-weight:800;letter-spacing:0.4px;">
                    DripOS
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding-top:22px;color:#F8FAFC;font-size:26px;font-weight:800;line-height:1.25;">
                    ${headline}
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding-top:12px;color:#A1A7B5;font-size:14px;line-height:1.6;">
                    ${greeting}<br /><br />${bodyCopy}
                  </td>
                </tr>
                <tr>
                  <td colspan="2" align="center" style="padding:26px 12px 10px 12px;">
                    <div style="display:inline-block;padding:16px 14px;border-radius:18px;background:#070A14;border:1px solid #24345E;user-select:all;-webkit-user-select:all;">
                      ${digitsHtml}
                    </div>
                  </td>
                </tr>
                ${copyButtonHtml}
                <tr>
                  <td colspan="2" align="center" style="padding-top:16px;color:#6B7280;font-size:12px;line-height:1.5;">
                    This code expires in <strong style="color:#A1A7B5;">${expiresMinutes} minutes</strong>.<br />
                    Tap the code or press <strong style="color:#A1A7B5;">Copy OTP Code</strong> to copy it instantly.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#080B14;border-top:1px solid #182036;color:#6B7280;font-size:11px;text-align:center;">
              DripOS • Personal AI Wardrobe Operating System
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${headline}\n\n${bodyCopy}\n\nYour DripOS OTP code: ${otp}\n\nThis code expires in ${expiresMinutes} minutes.`;

  return { subject, html, text };
}

export function buildOtpCopyPageHtml(code: string): string {
  const safeCode = escapeHtml(code);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Copy DripOS OTP</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#050505;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:20px;}
    .card{max-width:360px;width:100%;background:#0E1322;border:1px solid #1E2947;border-radius:20px;padding:28px;text-align:center;}
    .code{font-size:32px;font-weight:800;letter-spacing:8px;background:#070A14;border:1px solid #2A3B6E;border-radius:14px;padding:16px;margin:18px 0;user-select:all;}
    button{width:100%;background:#173FAD;color:#F8FAFC;border:1px solid #4E73E3;border-radius:999px;padding:13px 20px;font-size:15px;font-weight:700;cursor:pointer;}
    .status{margin-top:12px;font-size:13px;color:#89A6FF;min-height:18px;}
  </style>
</head>
<body>
  <div class="card">
    <div style="font-size:12px;letter-spacing:1.2px;color:#89A6FF;font-weight:700;">DRIPOS VERIFICATION</div>
    <div class="code" id="otp">${safeCode}</div>
    <button onclick="copyCode()">Copy OTP Code</button>
    <div class="status" id="status"></div>
  </div>
  <script>
    function copyCode(){
      var text = document.getElementById('otp').innerText.trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function(){
          document.getElementById('status').innerText = 'Copied ' + text + ' to clipboard!';
        }).catch(function(){
          document.getElementById('status').innerText = 'Tap & hold the code above to copy.';
        });
      }
    }
    copyCode();
  </script>
</body>
</html>`;
}


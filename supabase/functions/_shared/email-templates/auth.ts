import { brand } from './brand.ts';

export interface AuthCodeEmailInput {
  heading: string;
  intro: string;
  code: string;
  expiresMinutes: number;
  footerNote?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders the branded one-time-code email used by the signup verification and
 * password reset flows. Table-based layout so it survives Outlook and Gmail.
 */
export function renderAuthCodeEmail(input: AuthCodeEmailInput): { html: string; text: string } {
  const heading = escapeHtml(input.heading);
  const intro = escapeHtml(input.intro);
  const code = escapeHtml(input.code);
  const footerNote = escapeHtml(
    input.footerNote ?? 'If you did not request this, you can safely ignore this email.',
  );
  const { colors, fonts } = brand;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<title>${heading}</title>
</head>
<body style="margin:0;padding:0;background:${colors.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${colors.page};padding:32px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:${colors.card};border:1px solid ${colors.border};border-radius:12px;">
        <tr>
          <td style="padding:32px 32px 0 32px;font-family:${fonts.heading};">
            <img src="${brand.logoUrl}" width="40" height="40" alt="${brand.name}" style="display:block;width:40px;height:40px;border:0;outline:none;text-decoration:none;" />
            <div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>
            <span style="font-size:15px;font-weight:700;letter-spacing:-0.01em;color:${colors.primary};">${brand.name}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:22px 32px 0 32px;font-family:${fonts.heading};">
            <h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:${colors.text};">${heading}</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:12px 32px 0 32px;font-family:${fonts.body};">
            <p style="margin:0;font-size:15px;line-height:1.65;color:${colors.muted};">${intro}</p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 0 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${colors.tint};border:1px solid ${colors.border};border-radius:10px;">
              <tr>
                <td align="center" style="padding:22px 16px;font-family:${fonts.body};font-size:32px;line-height:1.2;font-weight:600;letter-spacing:8px;color:${colors.text};">${code}</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 32px 0 32px;font-family:${fonts.body};">
            <p style="margin:0;font-size:12px;line-height:1.6;color:${colors.muted};">This code expires in ${input.expiresMinutes} minutes and can be used once.</p>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 32px 0 32px;">
            <div style="height:1px;background:${colors.border};line-height:1px;font-size:0;">&nbsp;</div>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 32px 32px;font-family:${fonts.body};">
            <img src="${brand.companyLogoUrl}" width="132" height="50" alt="Mesta" style="display:block;width:132px;height:50px;border:0;outline:none;text-decoration:none;" />
            <div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>
            <p style="margin:0 0 4px 0;font-size:13px;line-height:1.5;font-weight:600;color:${colors.text};">${brand.companyName}</p>
            <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:${colors.muted};">&copy; ${new Date().getFullYear()} ${brand.name}. All rights reserved.</p>
            <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:${colors.muted};">${brand.address}</p>
            <p style="margin:0;font-size:12px;line-height:1.6;color:${colors.muted};">${footerNote}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    brand.name,
    '',
    input.heading,
    '',
    input.intro,
    '',
    input.code,
    '',
    `This code expires in ${input.expiresMinutes} minutes and can be used once.`,
    '',
    input.footerNote ?? 'If you did not request this, you can safely ignore this email.',
    '',
    brand.companyName,
    `\u00a9 ${new Date().getFullYear()} ${brand.name}. All rights reserved.`,
    brand.address,
    brand.url,
  ].join('\n');

  return { html, text };
}
